// The sun the site is showing right now, shared by the sky (src/scripts/sky.ts)
// and the theme (src/scripts/theme.ts) so they always agree. It reads `?sky=`
// once, works out the visitor's rough location from their time zone, and caches
// that location for theme-boot.js to use before first paint next time.

import { clockDate, clockSun, parseSkyParam } from '../lib/sky/clock'
import { LOCATION_KEY, locationFor } from '../lib/sky/location'
import type { SkySun } from '../lib/sky/look'
import type { Location } from '../lib/sky/sun'

const clock = parseSkyParam(new URLSearchParams(location.search).get('sky'))
const startedAt = performance.now()

/** True while previewing a whole day sped up, so the theme should check often. */
export const isCycling = clock.kind === 'cycle'

export const skyLocation: Location = (() => {
  let timeZone: string | undefined
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    timeZone = undefined
  }
  const found = locationFor(timeZone, new Date().getTimezoneOffset())
  try {
    localStorage.setItem(LOCATION_KEY, JSON.stringify([found.latitude, found.longitude]))
  } catch {
    // Storage unavailable (private mode etc.); the boot script falls back.
  }
  return found
})()

/** The sun to show now, and the date it's for (which sets the moon's phase). */
export function currentSun(): { sun: SkySun; date: Date } {
  const now = new Date()
  const elapsed = (performance.now() - startedAt) / 1000
  return { sun: clockSun(clock, now, elapsed, skyLocation), date: clockDate(clock, now, elapsed) }
}
