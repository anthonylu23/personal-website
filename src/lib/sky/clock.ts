// Where the sky's sun comes from: the real clock (the default), or a `?sky=`
// preview: a named moment, a time of day, or a fast loop through a whole day.

import type { SkySun } from './look'
import { sunPosition, type Location } from './sun'

export type SkyClock =
  | { kind: 'live' }
  | { kind: 'preset'; sun: SkySun }
  | { kind: 'time'; hours: number; minutes: number }
  | { kind: 'cycle'; secondsPerDay: number }

/** Named moments for `?sky=`, independent of date and place. */
export const PRESETS: Readonly<Record<string, SkySun>> = {
  night: { elevation: -40, morning: false, dayProgress: -1, nightProgress: 0.45 },
  dawn: { elevation: -5, morning: true, dayProgress: -0.02, nightProgress: 0.97 },
  sunrise: { elevation: 1, morning: true, dayProgress: 0.02, nightProgress: 1.02 },
  morning: { elevation: 18, morning: true, dayProgress: 0.25, nightProgress: -1 },
  day: { elevation: 55, morning: false, dayProgress: 0.5, nightProgress: -1 },
  noon: { elevation: 55, morning: false, dayProgress: 0.5, nightProgress: -1 },
  afternoon: { elevation: 25, morning: false, dayProgress: 0.72, nightProgress: -1 },
  golden: { elevation: 5, morning: false, dayProgress: 0.93, nightProgress: -1 },
  sunset: { elevation: 0.3, morning: false, dayProgress: 0.985, nightProgress: -0.01 },
  dusk: { elevation: -5, morning: false, dayProgress: 1.02, nightProgress: 0.03 },
}

const CYCLE_SECONDS = 48

/**
 * Parses the `?sky=` preview parameter: a preset name, a time (`19:30`), an
 * hour (`19` or `19.5`), or `cycle` for a whole day in 48 seconds. Anything
 * else, including no value, means the live clock.
 */
export function parseSkyParam(value: string | null): SkyClock {
  if (!value) return { kind: 'live' }
  const v = value.trim().toLowerCase()
  if (v === 'cycle') return { kind: 'cycle', secondsPerDay: CYCLE_SECONDS }
  if (Object.hasOwn(PRESETS, v)) return { kind: 'preset', sun: PRESETS[v] }
  const time = v.match(/^(\d{1,2}):(\d{2})$/)
  if (time) {
    const hours = Number(time[1])
    const minutes = Number(time[2])
    return hours < 24 && minutes < 60 ? { kind: 'time', hours, minutes } : { kind: 'live' }
  }
  if (/^\d+(\.\d+)?$/.test(v)) {
    const hour = Number(v)
    if (hour >= 0 && hour < 24) {
      const hours = Math.floor(hour)
      return { kind: 'time', hours, minutes: Math.round((hour - hours) * 60) % 60 }
    }
  }
  return { kind: 'live' }
}

/** The moment a clock shows: now, today at a set time, or a sped-up day. */
export function clockDate(clock: SkyClock, now: Date, elapsedSeconds: number): Date {
  switch (clock.kind) {
    case 'time': {
      const date = new Date(now)
      date.setHours(clock.hours, clock.minutes, 0, 0)
      return date
    }
    case 'cycle':
      return new Date(now.getTime() + (elapsedSeconds / clock.secondsPerDay) * 86_400_000)
    case 'live':
    case 'preset':
      return now
  }
}

/** The sun a clock shows for a place. */
export function clockSun(clock: SkyClock, now: Date, elapsedSeconds: number, location: Location): SkySun {
  if (clock.kind === 'preset') return clock.sun
  return sunPosition(clockDate(clock, now, elapsedSeconds), location)
}
