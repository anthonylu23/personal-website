// Where the sun is for a place and moment, using NOAA's general solar position
// equations (accurate to a minute or two). From that: its elevation above the
// horizon, whether it's morning or evening, and how far through the day (or
// night) we are, which places the sun and moon on the sky's arc.
//
// src/scripts/theme-boot.js repeats `solarElevation` so it can pick the theme
// before first paint; a test keeps the two in step.

export type Location = { latitude: number; longitude: number }

const RAD = Math.PI / 180
const MS_PER_DAY = 86_400_000
/** The sun's centre at sunrise/sunset: 90° plus refraction and its radius. */
const HORIZON_ZENITH = 90.833

type Ephemeris = {
  /** Solar declination, radians. */
  declination: number
  /** Equation of time, minutes. */
  eqTime: number
}

function dayOfYear(date: Date): number {
  return Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / MS_PER_DAY) + 1
}

function ephemeris(date: Date): Ephemeris {
  const hour = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear(date) - 1 + (hour - 12) / 24)
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma))
  const declination =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma)
  return { declination, eqTime }
}

/** Hour angle in degrees, -180..180, 0 at solar noon (negative in the morning). */
function hourAngle(date: Date, longitude: number, eqTime: number): number {
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60
  const solarTime = minutes + eqTime + 4 * longitude
  const angle = solarTime / 4 - 180
  return ((((angle + 180) % 360) + 360) % 360) - 180
}

function elevationOf(latitude: number, declination: number, angle: number): number {
  const phi = latitude * RAD
  const cosZenith =
    Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(angle * RAD)
  return 90 - Math.acos(Math.min(1, Math.max(-1, cosZenith))) / RAD
}

/** The sun's elevation above the horizon, in degrees. */
export function solarElevation(date: Date, location: Location): number {
  const { declination, eqTime } = ephemeris(date)
  return elevationOf(location.latitude, declination, hourAngle(date, location.longitude, eqTime))
}

/**
 * Half the day's length as an hour angle, in degrees: 0 in polar night, 180 in
 * polar day.
 */
function halfDay(latitude: number, declination: number): number {
  const phi = latitude * RAD
  const cosH =
    Math.cos(HORIZON_ZENITH * RAD) / (Math.cos(phi) * Math.cos(declination)) - Math.tan(phi) * Math.tan(declination)
  if (cosH >= 1) return 0
  if (cosH <= -1) return 180
  return Math.acos(cosH) / RAD
}

export type SunPosition = {
  /** Degrees above the horizon (negative below). */
  elevation: number
  /** Before solar noon. */
  morning: boolean
  /** 0 at sunrise to 1 at sunset (outside that range while the sun is down). */
  dayProgress: number
  /** 0 at sunset to 1 at the next sunrise (outside that range by day). */
  nightProgress: number
}

export function sunPosition(date: Date, location: Location): SunPosition {
  const { declination, eqTime } = ephemeris(date)
  const angle = hourAngle(date, location.longitude, eqTime)
  const half = halfDay(location.latitude, declination)
  const nightHalf = 180 - half
  // Hour angle since sunset: negative by day, and after midnight (angle below
  // -half) it carries on from the evening rather than wrapping to zero.
  const sinceSunset = angle <= -half ? angle + 360 - half : angle - half
  return {
    elevation: elevationOf(location.latitude, declination, angle),
    morning: angle < 0,
    dayProgress: half > 0 ? (angle + half) / (2 * half) : -1,
    nightProgress: nightHalf > 0 ? sinceSunset / (2 * nightHalf) : -1,
  }
}

export type SunTimes = { sunrise: Date | null; sunset: Date | null }

/** Sunrise and sunset (UTC instants) on the UTC day of `date`; null in polar day or night. */
export function sunTimes(date: Date, location: Location): SunTimes {
  const noon = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12))
  const { declination, eqTime } = ephemeris(noon)
  const half = halfDay(location.latitude, declination)
  if (half === 0 || half === 180) return { sunrise: null, sunset: null }
  const midnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  const at = (minutes: number) => new Date(midnight + minutes * 60_000)
  return {
    sunrise: at(720 - 4 * (location.longitude + half) - eqTime),
    sunset: at(720 - 4 * (location.longitude - half) - eqTime),
  }
}
