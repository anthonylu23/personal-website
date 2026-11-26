import { describe, expect, it } from 'vitest'
import { clockDate, clockSun, parseSkyParam, PRESETS } from './clock'
import { EVENING, lookAt, MORNING, moonBody, moonPhase, skyState, sunBody } from './look'

const date = new Date(2026, 10, 26, 12)
const NYC = { latitude: 40.71, longitude: -74.01 }

describe('look by sun elevation', () => {
  it('keyframes rise in elevation and share night and midday', () => {
    for (const set of [MORNING, EVENING]) {
      for (let i = 1; i < set.length; i++) expect(set[i].elevation).toBeGreaterThan(set[i - 1].elevation)
    }
    expect(MORNING[0].palette).toEqual(EVENING[0].palette)
    expect(MORNING[MORNING.length - 1].palette).toEqual(EVENING[EVENING.length - 1].palette)
  })

  it('returns keyframes exactly at their elevation, and clamps beyond the ends', () => {
    for (const keyframe of EVENING) expect(lookAt(keyframe.elevation, false).palette).toEqual(keyframe.palette)
    expect(lookAt(-80, true).palette).toEqual(MORNING[0].palette)
    expect(lookAt(85, false).palette).toEqual(EVENING[EVENING.length - 1].palette)
  })

  it('blends halfway between keyframes', () => {
    const [a, b] = [EVENING[3], EVENING[4]]
    const look = lookAt((a.elevation + b.elevation) / 2, false)
    look.palette.horizon.forEach((channel, i) => {
      expect(channel).toBeCloseTo((a.palette.horizon[i] + b.palette.horizon[i]) / 2)
    })
  })

  it('makes dawn and dusk different at the same elevation', () => {
    expect(lookAt(0, true).palette.horizon).not.toEqual(lookAt(0, false).palette.horizon)
  })

  it('has stars at night but not by day', () => {
    expect(lookAt(-30, false).stars).toBe(1)
    expect(lookAt(20, true).stars).toBe(0)
  })
})

describe('sun and moon bodies', () => {
  it('the sun climbs with elevation and moves across with the day', () => {
    expect(sunBody({ ...PRESETS.night })).toBeNull()
    const low = sunBody({ elevation: 2, morning: true, dayProgress: 0.05, nightProgress: -1 })
    const high = sunBody({ elevation: 60, morning: false, dayProgress: 0.5, nightProgress: -1 })
    expect(low && high && low.y > high.y).toBe(true)
    expect(low && high && low.x < high.x).toBe(true)
    expect(high?.altitude).toBe(1)
    // A low winter noon sun sits lower than a summer one.
    const winter = sunBody({ elevation: 26, morning: false, dayProgress: 0.5, nightProgress: -1 })
    expect(winter && high && winter.y > high.y).toBe(true)
  })

  it('the moon is up only once the sun is down', () => {
    expect(moonBody(PRESETS.day)).toBeNull()
    const midnight = moonBody({ elevation: -40, morning: false, dayProgress: -1, nightProgress: 0.5 })
    expect(midnight?.altitude).toBeCloseTo(0.85)
    expect(midnight?.x).toBeCloseTo(0.5)
  })

  it('moon phase follows the synodic month', () => {
    // A full moon: 2024-04-23 23:49 UTC. A new moon: 2024-04-08 18:21 UTC.
    expect(moonPhase(new Date(Date.UTC(2024, 3, 23, 23, 49)))).toBeCloseTo(0.5, 1)
    const newMoon = moonPhase(new Date(Date.UTC(2024, 3, 8, 18, 21)))
    expect(Math.min(newMoon, 1 - newMoon)).toBeLessThan(0.02)
  })
})

describe('skyState', () => {
  it('has a sun by day and a moon with a phase by night', () => {
    const day = skyState(PRESETS.day, date)
    expect(day.sun).not.toBeNull()
    expect(day.moon).toBeNull()
    const night = skyState(PRESETS.night, date)
    expect(night.sun).toBeNull()
    expect(night.moon?.phase).toBeCloseTo(moonPhase(date))
  })
})

describe('clock', () => {
  it('parses presets, times, hours and cycle', () => {
    expect(parseSkyParam(null)).toEqual({ kind: 'live' })
    expect(parseSkyParam('')).toEqual({ kind: 'live' })
    expect(parseSkyParam('Sunset')).toEqual({ kind: 'preset', sun: PRESETS.sunset })
    expect(parseSkyParam('7:30')).toEqual({ kind: 'time', hours: 7, minutes: 30 })
    expect(parseSkyParam('19.5')).toEqual({ kind: 'time', hours: 19, minutes: 30 })
    expect(parseSkyParam('0')).toEqual({ kind: 'time', hours: 0, minutes: 0 })
    expect(parseSkyParam('cycle')).toEqual({ kind: 'cycle', secondsPerDay: 48 })
  })

  it('falls back to the live clock for anything else', () => {
    for (const value of ['24', '25', '-1', '24:00', '7:60', 'teatime', '1e3', '12.', 'toString', 'constructor']) {
      expect(parseSkyParam(value)).toEqual({ kind: 'live' })
    }
  })

  it('works out the date for each clock', () => {
    const now = new Date(2026, 10, 26, 18, 30, 0)
    expect(clockDate({ kind: 'live' }, now, 100)).toEqual(now)
    expect(clockDate({ kind: 'time', hours: 7, minutes: 15 }, now, 100)).toEqual(new Date(2026, 10, 26, 7, 15))
    expect(clockDate({ kind: 'cycle', secondsPerDay: 48 }, now, 12).getTime() - now.getTime()).toBe(6 * 3600_000)
  })

  it('gives presets as-is and computes the real sun otherwise', () => {
    const now = new Date(Date.UTC(2024, 5, 21, 16, 52))
    expect(clockSun({ kind: 'preset', sun: PRESETS.golden }, now, 0, NYC)).toBe(PRESETS.golden)
    expect(clockSun({ kind: 'live' }, now, 0, NYC).elevation).toBeCloseTo(72.7, 0)
  })
})
