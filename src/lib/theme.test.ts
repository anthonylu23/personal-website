import { describe, expect, it } from 'vitest'
import { PRESETS } from './sky/clock'
import {
  COLOR_SCHEME,
  DAY_ABOVE,
  MODE_LABELS,
  MODES,
  NIGHT_BELOW,
  parseMode,
  resolveTheme,
  STAND_INS,
  sunForMode,
  themeForElevation,
} from './theme'

describe('theme modes', () => {
  it('reads stored modes, carrying over the old light/dark choices', () => {
    expect(parseMode('day')).toBe('day')
    expect(parseMode('golden')).toBe('golden')
    expect(parseMode('night')).toBe('night')
    expect(parseMode('light')).toBe('day')
    expect(parseMode('dark')).toBe('night')
    for (const value of ['auto', null, undefined, '', 'Day', 'dusk', 42]) expect(parseMode(value)).toBe('auto')
  })

  it('lists Realtime first, with a label for every mode', () => {
    expect(MODES[0]).toBe('auto')
    expect(new Set(MODES).size).toBe(4)
    expect(MODES.every((mode) => MODE_LABELS[mode])).toBe(true)
    expect(COLOR_SCHEME).toEqual({ day: 'light', golden: 'light', night: 'dark' })
  })

  it('Realtime goes Day → Dusk/Dawn → Night as the sun goes down', () => {
    expect(themeForElevation(60)).toBe('day')
    expect(themeForElevation(DAY_ABOVE + 0.1)).toBe('day')
    expect(themeForElevation(DAY_ABOVE)).toBe('golden')
    expect(themeForElevation(0)).toBe('golden')
    expect(themeForElevation(NIGHT_BELOW + 0.1)).toBe('golden')
    expect(themeForElevation(NIGHT_BELOW)).toBe('night')
    expect(themeForElevation(-40)).toBe('night')
    expect(resolveTheme('auto', 2)).toBe('golden')
  })

  it('fixed modes ignore the sun', () => {
    for (const elevation of [-50, 0, 50]) {
      expect(resolveTheme('day', elevation)).toBe('day')
      expect(resolveTheme('golden', elevation)).toBe('golden')
      expect(resolveTheme('night', elevation)).toBe('night')
    }
  })
})

describe('sky for a mode', () => {
  it('Realtime shows the real sun', () => {
    for (const sun of Object.values(PRESETS)) expect(sunForMode('auto', sun)).toBe(sun)
  })

  it('a fixed mode shows the real sky when it matches, a stand-in otherwise', () => {
    expect(sunForMode('day', PRESETS.afternoon)).toBe(PRESETS.afternoon)
    expect(sunForMode('day', PRESETS.night)).toBe(STAND_INS.day)
    expect(sunForMode('day', PRESETS.sunset)).toBe(STAND_INS.day)

    expect(sunForMode('golden', PRESETS.golden)).toBe(PRESETS.golden)
    expect(sunForMode('golden', PRESETS.dawn)).toBe(PRESETS.dawn)
    expect(sunForMode('golden', PRESETS.day)).toBe(STAND_INS.golden)
    expect(sunForMode('golden', PRESETS.night)).toBe(STAND_INS.golden)

    expect(sunForMode('night', PRESETS.night)).toBe(PRESETS.night)
    expect(sunForMode('night', PRESETS.day)).toBe(STAND_INS.night)
    expect(sunForMode('night', PRESETS.dusk)).toBe(STAND_INS.night)
  })

  it('each stand-in is a sky Realtime would give that theme', () => {
    for (const theme of ['day', 'golden', 'night'] as const) {
      expect(themeForElevation(STAND_INS[theme].elevation)).toBe(theme)
    }
  })
})
