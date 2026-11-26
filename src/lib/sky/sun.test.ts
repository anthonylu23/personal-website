import { describe, expect, it } from 'vitest'
import { FALLBACK_LATITUDE, locationFor } from './location'
import { solarElevation, sunPosition, sunTimes } from './sun'

const NYC = { latitude: 40.71, longitude: -74.01 }
const TROMSO = { latitude: 69.65, longitude: 18.96 }
const SYDNEY = { latitude: -33.87, longitude: 151.21 }

/** Minutes between two instants. */
const minutesApart = (a: Date | null, b: Date) => Math.abs((a?.getTime() ?? Number.NaN) - b.getTime()) / 60_000

describe('sun times', () => {
  // Published NOAA times for New York City (UTC).
  it('matches New York at the June solstice', () => {
    const { sunrise, sunset } = sunTimes(new Date(Date.UTC(2024, 5, 21, 12)), NYC)
    expect(minutesApart(sunrise, new Date(Date.UTC(2024, 5, 21, 9, 25)))).toBeLessThan(4)
    expect(minutesApart(sunset, new Date(Date.UTC(2024, 5, 22, 0, 31)))).toBeLessThan(4)
  })

  it('matches New York at the December solstice', () => {
    const { sunrise, sunset } = sunTimes(new Date(Date.UTC(2024, 11, 21, 12)), NYC)
    expect(minutesApart(sunrise, new Date(Date.UTC(2024, 11, 21, 12, 17)))).toBeLessThan(4)
    expect(minutesApart(sunset, new Date(Date.UTC(2024, 11, 21, 21, 32)))).toBeLessThan(4)
  })

  it('has no sunrise or sunset in polar night or polar day', () => {
    expect(sunTimes(new Date(Date.UTC(2024, 11, 21, 12)), TROMSO)).toEqual({ sunrise: null, sunset: null })
    expect(sunTimes(new Date(Date.UTC(2024, 5, 21, 12)), TROMSO)).toEqual({ sunrise: null, sunset: null })
  })
})

describe('sun position', () => {
  it('peaks at the expected noon elevation through the seasons', () => {
    // Solar noon in New York is about 16:52 UTC in June and 16:54 UTC in December.
    expect(solarElevation(new Date(Date.UTC(2024, 5, 21, 16, 52)), NYC)).toBeCloseTo(72.7, 0)
    expect(solarElevation(new Date(Date.UTC(2024, 11, 21, 16, 54)), NYC)).toBeCloseTo(25.9, 0)
  })

  it('is about zero at sunrise and sunset', () => {
    const { sunrise, sunset } = sunTimes(new Date(Date.UTC(2024, 2, 20, 12)), NYC)
    // Sunrise is when the disc's top edge (with refraction) clears: about -0.83°.
    expect(solarElevation(sunrise as Date, NYC)).toBeCloseTo(-0.83, 0)
    expect(solarElevation(sunset as Date, NYC)).toBeCloseTo(-0.83, 0)
  })

  it('tracks morning/evening and progress through the day and night', () => {
    const { sunrise, sunset } = sunTimes(new Date(Date.UTC(2024, 2, 20, 12)), NYC)
    const rise = sunPosition(sunrise as Date, NYC)
    const set = sunPosition(sunset as Date, NYC)
    const noon = sunPosition(new Date(((sunrise as Date).getTime() + (sunset as Date).getTime()) / 2), NYC)
    expect(rise.morning).toBe(true)
    expect(set.morning).toBe(false)
    expect(rise.dayProgress).toBeCloseTo(0, 1)
    expect(set.dayProgress).toBeCloseTo(1, 1)
    expect(noon.dayProgress).toBeCloseTo(0.5, 1)
    expect(set.nightProgress).toBeCloseTo(0, 1)
    const midnight = sunPosition(new Date((sunset as Date).getTime() + 6 * 3600_000), NYC)
    expect(midnight.nightProgress).toBeGreaterThan(0.45)
    expect(midnight.nightProgress).toBeLessThan(0.6)
    expect(midnight.elevation).toBeLessThan(-30)
  })

  it('flips the seasons in the southern hemisphere', () => {
    // Local noon in Sydney is about 01:50 UTC.
    const december = solarElevation(new Date(Date.UTC(2024, 11, 21, 1, 50)), SYDNEY)
    const june = solarElevation(new Date(Date.UTC(2024, 5, 21, 1, 50)), SYDNEY)
    expect(december).toBeGreaterThan(70)
    expect(june).toBeLessThan(35)
  })

  it('handles polar day and night progress', () => {
    const polarNight = sunPosition(new Date(Date.UTC(2024, 11, 21, 11)), TROMSO)
    expect(polarNight.elevation).toBeLessThan(0)
    expect(polarNight.dayProgress).toBe(-1)
    const polarDay = sunPosition(new Date(Date.UTC(2024, 5, 21, 23)), TROMSO)
    expect(polarDay.elevation).toBeGreaterThan(0)
    expect(polarDay.nightProgress).toBe(-1)
    expect(polarDay.dayProgress).toBeGreaterThanOrEqual(0)
    expect(polarDay.dayProgress).toBeLessThanOrEqual(1)
  })
})

describe('location', () => {
  it('finds a zone and its old aliases', () => {
    expect(locationFor('America/New_York', 300)).toEqual({ latitude: 40.71, longitude: -74.01 })
    expect(locationFor('US/Eastern', 300)).toEqual(locationFor('America/New_York', 300))
    expect(locationFor('Asia/Calcutta', -330)).toEqual(locationFor('Asia/Kolkata', -330))
    expect(locationFor('Australia/Sydney', -660).latitude).toBeLessThan(-30)
  })

  it('falls back to the UTC offset for unknown zones', () => {
    expect(locationFor('UTC', 0)).toEqual({ latitude: FALLBACK_LATITUDE, longitude: -0 })
    expect(locationFor(undefined, 300)).toEqual({ latitude: FALLBACK_LATITUDE, longitude: -75 })
    expect(locationFor('Mars/Olympus_Mons', -60).longitude).toBe(15)
  })
})
