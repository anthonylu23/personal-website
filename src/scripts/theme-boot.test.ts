// theme-boot.js runs inline before first paint, so it can't import the TS
// modules. These tests run it against fake globals and check it agrees with
// solarElevation (sun.ts) and resolveTheme (theme.ts).

import { afterEach, describe, expect, it, vi } from 'vitest'
import { FALLBACK_LATITUDE, LOCATION_KEY, locationFor } from '../lib/sky/location'
import { solarElevation } from '../lib/sky/sun'
import { COLOR_SCHEME, resolveTheme, THEME_KEY } from '../lib/theme'
import source from './theme-boot.js?raw'

type Root = { dataset: Record<string, string>; style: Record<string, string> }

/** Runs the boot script with the given storage (or throwing storage) at `now`. */
function boot(now: Date, storage: Record<string, string> | 'throws'): Root {
  vi.useFakeTimers()
  vi.setSystemTime(now)
  const root: Root = { dataset: {}, style: {} }
  const localStorage = {
    getItem: (key: string) => {
      if (storage === 'throws') throw new Error('blocked')
      return storage[key] ?? null
    },
  }
  new Function('document', 'localStorage', source)({ documentElement: root }, localStorage)
  return root
}

afterEach(() => {
  vi.useRealTimers()
})

const NYC: [number, number] = [40.71, -74.01]
const cached = { [LOCATION_KEY]: JSON.stringify(NYC) }

describe('theme-boot.js', () => {
  it('uses a stored fixed mode as-is, and carries over old light/dark choices', () => {
    const noon = new Date(Date.UTC(2024, 5, 21, 16, 52))
    for (const mode of ['day', 'golden', 'night'] as const) {
      const root = boot(noon, { [THEME_KEY]: mode })
      expect(root.dataset).toEqual({ theme: mode, themeMode: mode })
      expect(root.style.colorScheme).toBe(COLOR_SCHEME[mode])
    }
    expect(boot(noon, { [THEME_KEY]: 'light' }).dataset).toEqual({ theme: 'day', themeMode: 'day' })
    expect(boot(noon, { [THEME_KEY]: 'dark' }).dataset).toEqual({ theme: 'night', themeMode: 'night' })
  })

  it('defaults to Realtime, following the sun at the cached location', () => {
    const times = [
      new Date(Date.UTC(2024, 5, 21, 16, 52)), // NYC midday: day
      new Date(Date.UTC(2024, 5, 22, 0, 0)), // golden hour
      new Date(Date.UTC(2024, 5, 22, 0, 45)), // just after sunset: still dusk
      new Date(Date.UTC(2024, 5, 22, 1, 30)), // after civil twilight: night
      new Date(Date.UTC(2024, 11, 21, 22, 30)), // a winter evening: night early
      new Date(Date.UTC(2024, 11, 21, 12, 0)), // winter dawn twilight
    ]
    for (const now of times) {
      const expected = resolveTheme('auto', solarElevation(now, { latitude: NYC[0], longitude: NYC[1] }))
      const root = boot(now, { ...cached, [THEME_KEY]: 'auto' })
      expect(root.dataset).toEqual({ theme: expected, themeMode: 'auto' })
      expect(root.style.colorScheme).toBe(COLOR_SCHEME[expected])
    }
    expect(boot(times[0], cached).dataset.theme).toBe('day')
    expect(boot(times[1], cached).dataset.theme).toBe('golden')
    expect(boot(times[2], cached).dataset.theme).toBe('golden')
    expect(boot(times[3], cached).dataset.theme).toBe('night')
  })

  it('agrees with solarElevation across the year and the globe', () => {
    const places: [number, number][] = [NYC, [-33.87, 151.21], [51.5, -0.13], [64.15, -21.94], [1.29, 103.85]]
    for (const [latitude, longitude] of places) {
      for (let month = 0; month < 12; month += 1) {
        for (const hour of [0, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23]) {
          const now = new Date(Date.UTC(2025, month, 15, hour, 20))
          const expected = resolveTheme('auto', solarElevation(now, { latitude, longitude }))
          const storage = { [LOCATION_KEY]: JSON.stringify([latitude, longitude]) }
          expect(boot(now, storage).dataset.theme, `${latitude},${longitude} ${now.toISOString()}`).toBe(expected)
        }
      }
    }
  })

  it('falls back to the UTC offset without a cached location, or with a bad one', () => {
    const now = new Date(Date.UTC(2024, 2, 20, 23, 0))
    const fallback = locationFor(undefined, now.getTimezoneOffset())
    expect(fallback.latitude).toBe(FALLBACK_LATITUDE)
    const expected = resolveTheme('auto', solarElevation(now, fallback))
    expect(boot(now, {}).dataset.theme).toBe(expected)
    expect(boot(now, { [LOCATION_KEY]: 'not json' }).dataset.theme).toBe(expected)
    expect(boot(now, { [LOCATION_KEY]: '["a", 3]' }).dataset.theme).toBe(expected)
  })

  it('survives blocked storage', () => {
    const root = boot(new Date(), 'throws')
    expect(root.dataset.themeMode).toBe('auto')
    expect(['day', 'golden', 'night']).toContain(root.dataset.theme)
  })
})
