// Theme modes: Realtime (the default) follows the sun through three themes:
// Day, Dusk/Dawn (golden) and Night. The other modes fix one of them. The sky
// always matches the theme: a day sky in Day, golden hour in Dusk/Dawn, night
// in Night. See docs/sky.md.
//
// src/scripts/theme-boot.js repeats `parseMode` and `themeForElevation` (and
// solarElevation from ./sky/sun) before first paint;
// src/scripts/theme-boot.test.ts keeps them in step.

import type { SkySun } from './sky/look'

export type Theme = 'day' | 'golden' | 'night'
export type ThemeMode = 'auto' | Theme

/** localStorage key for the chosen mode. Absent or unknown means Realtime. */
export const THEME_KEY = 'theme'

/** In Realtime: Day while the sun is above this (golden hour starts below it). */
export const DAY_ABOVE = 6
/** In Realtime: Night once the sun is this far below the horizon (end of civil twilight). */
export const NIGHT_BELOW = -6

export const MODES: readonly ThemeMode[] = ['auto', 'day', 'golden', 'night']

export const MODE_LABELS: Readonly<Record<ThemeMode, string>> = {
  auto: 'Realtime',
  day: 'Day',
  golden: 'Dusk/Dawn',
  night: 'Night',
}

/** The browser's `color-scheme` for each theme. */
export const COLOR_SCHEME: Readonly<Record<Theme, 'light' | 'dark'>> = {
  day: 'light',
  golden: 'light',
  night: 'dark',
}

/**
 * Reads a stored mode. Choices from the old two-way toggle carry over: light
 * becomes Day and dark becomes Night. Anything else means Realtime.
 */
export function parseMode(value: unknown): ThemeMode {
  if (value === 'day' || value === 'light') return 'day'
  if (value === 'golden') return 'golden'
  if (value === 'night' || value === 'dark') return 'night'
  return 'auto'
}

/** The theme for a sun elevation in Realtime: Day, then Dusk/Dawn either side of the horizon, then Night. */
export function themeForElevation(elevation: number): Theme {
  if (elevation > DAY_ABOVE) return 'day'
  if (elevation > NIGHT_BELOW) return 'golden'
  return 'night'
}

export function resolveTheme(mode: ThemeMode, sunElevation: number): Theme {
  return mode === 'auto' ? themeForElevation(sunElevation) : mode
}

/** Stand-in suns for a fixed mode when the real sky doesn't match it. */
export const STAND_INS: Readonly<Record<Theme, SkySun>> = {
  day: { elevation: 35, morning: false, dayProgress: 0.6, nightProgress: -1 },
  golden: { elevation: 3, morning: false, dayProgress: 0.95, nightProgress: -1 },
  night: { elevation: -35, morning: false, dayProgress: -1, nightProgress: 0.45 },
}

/**
 * The sun the sky should show for a mode. Realtime shows the real sun. A fixed
 * mode shows the real sky when Realtime would pick that same theme right now,
 * and otherwise a stand-in (an afternoon, a sunset, or the middle of the night).
 */
export function sunForMode(mode: ThemeMode, sun: SkySun): SkySun {
  if (mode === 'auto' || themeForElevation(sun.elevation) === mode) return sun
  return STAND_INS[mode]
}
