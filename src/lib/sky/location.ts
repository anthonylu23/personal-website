// Roughly where the visitor is, from their browser's time zone, without asking:
// the zone's main city (e.g. America/New_York means New York). Good enough for
// sunrise and sunset within minutes for most visitors.

import { TIMEZONES } from '../../data/timezones'
import type { Location } from './sun'

/** Used when the zone is unknown (e.g. "UTC"); a populated mid-latitude. */
export const FALLBACK_LATITUDE = 35

/** localStorage key for the cached location, read by theme-boot.js. */
export const LOCATION_KEY = 'sky-location'

/**
 * Coordinates for an IANA time zone. Unknown zones get the longitude implied by
 * the UTC offset (15° per hour) and `FALLBACK_LATITUDE`.
 *
 * @param offsetMinutes As from `Date#getTimezoneOffset` (UTC minus local, so
 *   New York in winter is 300).
 */
export function locationFor(timeZone: string | undefined, offsetMinutes: number): Location {
  const known = timeZone ? TIMEZONES[timeZone] : undefined
  if (known) return { latitude: known[0], longitude: known[1] }
  return { latitude: FALLBACK_LATITUDE, longitude: -offsetMinutes / 4 }
}
