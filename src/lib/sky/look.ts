// What the sky looks like for a given sun: colours blended between keyframes
// by the sun's elevation (with separate morning and evening sets, so dawn and
// dusk differ), where the sun and moon sit on the sky's arc, and the moon's
// phase.
//
// Driving the look by elevation rather than clock time makes seasons work for
// free: winter evenings get dark early, summer ones stay golden late.

import { mixRgb, type Rgb } from './color'

export type SkyPalette = {
  /** Sky colour at the top of the band, and at the horizon (bottom). */
  zenith: Rgb
  horizon: Rgb
  /** Glyph tint in open sky. */
  skyGlyph: Rgb
  /** Cloud colour where lit, and where in shadow. */
  cloudLit: Rgb
  cloudShade: Rgb
  cloudGlyph: Rgb
  /** Sun (or moon) disc, and the glow around it. */
  sun: Rgb
  glow: Rgb
}

export type Look = { palette: SkyPalette; stars: number; glow: number }
type Keyframe = Look & { elevation: number }

/** The sun as the sky needs it; see SunPosition in sun.ts. */
export type SkySun = {
  elevation: number
  morning: boolean
  dayProgress: number
  nightProgress: number
}

const NIGHT: Look = {
  palette: {
    zenith: [6, 10, 28],
    horizon: [20, 30, 64],
    skyGlyph: [64, 92, 170],
    cloudLit: [48, 58, 88],
    cloudShade: [20, 24, 42],
    cloudGlyph: [104, 118, 164],
    sun: [236, 232, 214],
    glow: [150, 160, 200],
  },
  stars: 1,
  glow: 0.35,
}

/** Nautical twilight: the sky's deepest blue, the first or last stars. */
const TWILIGHT: Look = {
  palette: {
    zenith: [12, 16, 46],
    horizon: [42, 46, 94],
    skyGlyph: [72, 88, 172],
    cloudLit: [62, 62, 98],
    cloudShade: [24, 26, 48],
    cloudGlyph: [112, 118, 172],
    sun: [236, 232, 214],
    glow: [124, 122, 182],
  },
  stars: 0.8,
  glow: 0.4,
}

const MIDDAY: Look = {
  palette: {
    zenith: [44, 136, 236],
    horizon: [164, 212, 250],
    skyGlyph: [18, 98, 206],
    cloudLit: [255, 255, 255],
    cloudShade: [204, 220, 240],
    cloudGlyph: [146, 180, 224],
    sun: [255, 232, 128],
    glow: [255, 238, 170],
  },
  stars: 0,
  glow: 0.65,
}

/** Keyframes in rising elevation, before solar noon. */
export const MORNING: readonly Keyframe[] = [
  { elevation: -18, ...NIGHT },
  { elevation: -11, ...TWILIGHT },
  {
    elevation: -5, // dawn
    palette: {
      zenith: [36, 42, 96],
      horizon: [214, 146, 166],
      skyGlyph: [118, 110, 196],
      cloudLit: [240, 176, 186],
      cloudShade: [96, 84, 132],
      cloudGlyph: [255, 222, 232],
      sun: [255, 214, 170],
      glow: [255, 172, 150],
    },
    stars: 0.35,
    glow: 0.6,
  },
  {
    elevation: 0, // sunrise
    palette: {
      zenith: [76, 118, 192],
      horizon: [255, 190, 136],
      skyGlyph: [70, 110, 200],
      cloudLit: [255, 218, 186],
      cloudShade: [152, 132, 164],
      cloudGlyph: [214, 170, 170],
      sun: [255, 226, 170],
      glow: [255, 202, 140],
    },
    stars: 0,
    glow: 0.9,
  },
  {
    elevation: 6, // early morning
    palette: {
      zenith: [74, 136, 214],
      horizon: [220, 214, 204],
      skyGlyph: [50, 108, 200],
      cloudLit: [255, 242, 228],
      cloudShade: [192, 196, 214],
      cloudGlyph: [170, 172, 204],
      sun: [255, 232, 156],
      glow: [255, 228, 176],
    },
    stars: 0,
    glow: 0.8,
  },
  {
    elevation: 14, // morning
    palette: {
      zenith: [66, 148, 230],
      horizon: [176, 216, 246],
      skyGlyph: [28, 108, 210],
      cloudLit: [255, 255, 255],
      cloudShade: [200, 216, 236],
      cloudGlyph: [150, 182, 222],
      sun: [255, 230, 136],
      glow: [255, 234, 168],
    },
    stars: 0,
    glow: 0.7,
  },
  { elevation: 30, ...MIDDAY },
]

/** Keyframes in rising elevation, after solar noon. */
export const EVENING: readonly Keyframe[] = [
  { elevation: -18, ...NIGHT },
  { elevation: -11, ...TWILIGHT },
  {
    elevation: -5, // dusk
    palette: {
      zenith: [28, 32, 78],
      horizon: [150, 80, 120],
      skyGlyph: [96, 84, 170],
      cloudLit: [170, 100, 130],
      cloudShade: [58, 44, 80],
      cloudGlyph: [214, 150, 176],
      sun: [255, 170, 120],
      glow: [200, 92, 92],
    },
    stars: 0.45,
    glow: 0.6,
  },
  {
    elevation: 0, // sunset
    palette: {
      zenith: [66, 64, 136],
      horizon: [255, 132, 82],
      skyGlyph: [146, 90, 166],
      cloudLit: [255, 152, 112],
      cloudShade: [118, 70, 112],
      cloudGlyph: [255, 204, 172],
      sun: [255, 196, 120],
      glow: [255, 122, 72],
    },
    stars: 0.05,
    glow: 1,
  },
  {
    elevation: 5, // golden hour
    palette: {
      zenith: [86, 124, 198],
      horizon: [255, 202, 142],
      skyGlyph: [70, 102, 190],
      cloudLit: [255, 226, 180],
      cloudShade: [190, 150, 152],
      cloudGlyph: [220, 170, 150],
      sun: [255, 228, 160],
      glow: [255, 192, 112],
    },
    stars: 0,
    glow: 0.95,
  },
  {
    elevation: 14, // afternoon
    palette: {
      zenith: [58, 132, 220],
      horizon: [196, 218, 240],
      skyGlyph: [30, 104, 200],
      cloudLit: [255, 250, 238],
      cloudShade: [206, 212, 228],
      cloudGlyph: [156, 178, 214],
      sun: [255, 228, 132],
      glow: [255, 228, 158],
    },
    stars: 0,
    glow: 0.7,
  },
  { elevation: 30, ...MIDDAY },
]

const mixPalette = (a: SkyPalette, b: SkyPalette, t: number): SkyPalette => ({
  zenith: mixRgb(a.zenith, b.zenith, t),
  horizon: mixRgb(a.horizon, b.horizon, t),
  skyGlyph: mixRgb(a.skyGlyph, b.skyGlyph, t),
  cloudLit: mixRgb(a.cloudLit, b.cloudLit, t),
  cloudShade: mixRgb(a.cloudShade, b.cloudShade, t),
  cloudGlyph: mixRgb(a.cloudGlyph, b.cloudGlyph, t),
  sun: mixRgb(a.sun, b.sun, t),
  glow: mixRgb(a.glow, b.glow, t),
})

/** The look for a sun elevation, blended between the keyframes either side. */
export function lookAt(elevation: number, morning: boolean): Look {
  const keyframes = morning ? MORNING : EVENING
  const first = keyframes[0]
  const last = keyframes[keyframes.length - 1]
  if (elevation <= first.elevation) return first
  if (elevation >= last.elevation) return last
  let i = 0
  while (keyframes[i + 1].elevation < elevation) i++
  const a = keyframes[i]
  const b = keyframes[i + 1]
  const t = (elevation - a.elevation) / (b.elevation - a.elevation)
  return {
    palette: mixPalette(a.palette, b.palette, t),
    stars: a.stars + (b.stars - a.stars) * t,
    glow: a.glow + (b.glow - a.glow) * t,
  }
}

/** A sun or moon: centre as fractions of the band, and height above the horizon (0..1). */
export type Body = { x: number; y: number; altitude: number }

/**
 * How high bodies climb, as a fraction of the band. The navbar rests at the
 * bottom of the sky, so high suns sit well above it and setting ones sink
 * behind it, like a horizon.
 */
const ARC_HEIGHT = 0.82
/**
 * Sun elevation (degrees) drawn at the top of the arc; higher suns stay there.
 * Low enough that even a winter midday sun at mid-latitudes clears the navbar.
 */
const TOP_ELEVATION = 30
/** Show the sun while its disc could still peek over the horizon, the moon once it's gone. */
const SUN_VISIBLE_ABOVE = -2
const MOON_VISIBLE_BELOW = -2

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n))

/** The sun, placed by how far through the day it is and how high it is. */
export function sunBody(sun: SkySun): Body | null {
  if (sun.elevation < SUN_VISIBLE_ABOVE) return null
  const altitude = clamp01(sun.elevation / TOP_ELEVATION)
  return { x: 0.1 + 0.8 * clamp01(sun.dayProgress), y: 1 - altitude * ARC_HEIGHT, altitude }
}

/** The moon, crossing the sky through the night (stylised, not its real position). */
export function moonBody(sun: SkySun): Body | null {
  if (sun.elevation > MOON_VISIBLE_BELOW) return null
  const progress = clamp01(sun.nightProgress)
  const altitude = Math.sin(Math.PI * progress) * 0.85
  return { x: 0.1 + 0.8 * progress, y: 1 - altitude * ARC_HEIGHT, altitude }
}

const SYNODIC_DAYS = 29.530588853
/** A known new moon: 2000-01-06 18:14 UTC. */
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14)

/** Moon phase in [0, 1): 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function moonPhase(date: Date): number {
  const days = (date.getTime() - NEW_MOON) / 86_400_000
  return (((days / SYNODIC_DAYS) % 1) + 1) % 1
}

export type SkyState = Look & {
  sun: Body | null
  moon: (Body & { phase: number }) | null
}

export function skyState(sun: SkySun, date: Date): SkyState {
  const look = lookAt(sun.elevation, sun.morning)
  const moon = moonBody(sun)
  return {
    ...look,
    sun: sunBody(sun),
    moon: moon && { ...moon, phase: moonPhase(date) },
  }
}
