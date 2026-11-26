// Works out every cell of the sky for one frame: the tile's colour, which
// glyph sits on it, and what kind of thing the glyph belongs to (open sky,
// cloud, star, or the sun/moon), which picks its colour when drawn.

import type { Air } from './air'
import { CLOUDS, cloudAt, smoothstep, type CloudSettings } from './clouds'
import type { Rgb } from './color'
import type { SkyState } from './look'
import { fbm, type Noise2D } from './noise'

/** Glyphs from empty to densest; a cell's glyph is an index into this. */
export const GLYPHS = [' ', '.', ':', '+', '*', 'x', 'o', '%', '#'] as const
const TOP = GLYPHS.length - 1
const DOT = 1
const PLUS = 3
const STAR = 4

/** What a glyph belongs to; each kind is drawn in its own colour. */
export const KIND = { sky: 0, cloud: 1, star: 2, body: 3 } as const
export const KIND_COUNT = 4

export type SkyFrame = {
  cols: number
  rows: number
  /** RGBA per cell, row-major (ready for ImageData). */
  tiles: Uint8ClampedArray<ArrayBuffer>
  /** Index into GLYPHS per cell (0 = blank). */
  glyphs: Uint8Array
  /** KIND per cell. */
  kinds: Uint8Array
}

export function createFrame(cols: number, rows: number): SkyFrame {
  const size = Math.max(0, cols * rows)
  return {
    cols,
    rows,
    tiles: new Uint8ClampedArray(size * 4),
    glyphs: new Uint8Array(size),
    kinds: new Uint8Array(size),
  }
}

/** How a kind's glyphs are drawn: colour and opacity. */
export type GlyphInk = { color: Rgb; alpha: number }

const STAR_COLOUR: Rgb = [255, 252, 240]

/** Glyph colour and opacity for each KIND, in KIND order. */
export function glyphInks(state: SkyState): GlyphInk[] {
  const { palette } = state
  const inks: GlyphInk[] = []
  inks[KIND.sky] = { color: palette.skyGlyph, alpha: 0.6 }
  inks[KIND.cloud] = { color: palette.cloudGlyph, alpha: 0.6 }
  inks[KIND.star] = { color: STAR_COLOUR, alpha: 0.95 }
  inks[KIND.body] = { color: state.sun ? palette.glow : palette.skyGlyph, alpha: 0.7 }
  return inks
}

export type ShadeInput = {
  noise: Noise2D
  /** Seconds; drives the wind, the sky's texture, and twinkling. */
  time: number
  state: SkyState
  /** Cell size in px. */
  cell: { width: number; height: number }
  /** The pointer's air; used only if it matches the frame's grid. */
  air?: Air | null
  clouds?: CloudSettings
}

/** Fraction of open-sky cells that hold a star. */
const STAR_DENSITY = 0.035
const MOON_COLOUR = [238, 234, 216] as const

/** Stable pseudo-random value in [0, 1) for a cell. */
export function cellHash(col: number, row: number): number {
  let h = Math.imul(col + 1, 374761393) ^ Math.imul(row + 1, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Disc radius in px for the sun and moon, from the band's height. */
export const bodyRadius = (height: number): number => Math.min(30, Math.max(12, height * 0.11))

export function shadeSky(frame: SkyFrame, input: ShadeInput): void {
  const { cols, rows, tiles, glyphs, kinds } = frame
  const { noise, time, state, cell } = input
  const clouds = input.clouds ?? CLOUDS
  const air = input.air && input.air.cols === cols && input.air.rows === rows ? input.air : null
  const { palette } = state
  const { zenith, horizon, cloudLit, cloudShade, glow, sun: sunColour } = palette

  const width = cols * cell.width
  const height = rows * cell.height
  const radius = bodyRadius(height)
  const sun = state.sun && { x: state.sun.x * width, y: state.sun.y * height }
  const moon = state.moon && { x: state.moon.x * width, y: state.moon.y * height, phase: state.moon.phase }
  const sunReach = radius * 5
  const moonReach = radius * 3
  // The moon's shadow disc slides across it with the phase: on top of it at
  // new moon, a full diameter away at full moon; lit on the right while waxing.
  const shadowOffset = moon
    ? (moon.phase < 0.5 ? -1 : 1) * 2 * radius * (moon.phase < 0.5 ? moon.phase * 2 : (1 - moon.phase) * 2)
    : 0

  for (let row = 0; row < rows; row++) {
    const yf = rows > 1 ? (row + 0.5) / rows : 0
    const k = yf ** 1.3
    const baseR = zenith[0] + (horizon[0] - zenith[0]) * k
    const baseG = zenith[1] + (horizon[1] - zenith[1]) * k
    const baseB = zenith[2] + (horizon[2] - zenith[2]) * k
    const py = (row + 0.5) * cell.height

    for (let col = 0; col < cols; col++) {
      const i = row * cols + col
      const px = (col + 0.5) * cell.width
      let x = col
      let y = row
      let speed = 0
      if (air) {
        x -= air.ox[i]
        y -= air.oy[i]
        speed = Math.hypot(air.vx[i], air.vy[i])
      }

      // Open sky: the gradient, varied a little per tile, with glyphs that are
      // denser higher up.
      const texture = fbm(noise, x * 0.21 + 57.3, y * 0.33 - time * 0.015, 2) * 0.5 + 0.5
      const shade = 0.93 + 0.14 * texture
      let r = baseR * shade
      let g = baseG * shade
      let b = baseB * shade
      let kind: number = KIND.sky
      let level = Math.min(1, Math.max(0, texture * 1.25 - 0.2 + (1 - yf) * 0.25))
      let fixedGlyph = -1

      // Sun: a glow that tints the sky (and clouds), and a bright disc.
      let sunLight = 0
      if (sun) {
        const d = Math.hypot(px - sun.x, py - sun.y)
        sunLight = state.glow * Math.exp(-((d / sunReach) ** 2))
        r += (glow[0] - r) * sunLight * 0.8
        g += (glow[1] - g) * sunLight * 0.8
        b += (glow[2] - b) * sunLight * 0.8
        if (d < radius) {
          r = sunColour[0]
          g = sunColour[1]
          b = sunColour[2]
          kind = KIND.body
          level = d < radius * 0.55 ? 1 : 0.5
        }
      }

      // Moon: a soft halo and a disc lit according to its phase.
      if (moon) {
        const d = Math.hypot(px - moon.x, py - moon.y)
        const halo = 0.25 * Math.exp(-((d / moonReach) ** 2))
        r += (glow[0] - r) * halo
        g += (glow[1] - g) * halo
        b += (glow[2] - b) * halo
        if (d < radius) {
          const shadowed = Math.hypot(px - (moon.x + shadowOffset), py - moon.y) < radius
          if (!shadowed) {
            r = MOON_COLOUR[0]
            g = MOON_COLOUR[1]
            b = MOON_COLOUR[2]
            kind = KIND.body
            level = 0.5
          } else {
            level = 0
          }
        }
      }

      // Clouds drift in front of everything, catching the sun's glow.
      const cloud = cloudAt(noise, x, y, time, clouds)
      if (cloud > 0) {
        const lit = Math.min(1, Math.max(0, 0.3 + 0.6 * (1 - yf) + (texture - 0.5) * 0.4 + sunLight * 0.4))
        const cr = cloudShade[0] + (cloudLit[0] - cloudShade[0]) * lit
        const cg = cloudShade[1] + (cloudLit[1] - cloudShade[1]) * lit
        const cb = cloudShade[2] + (cloudLit[2] - cloudShade[2]) * lit
        // Soft, feathered edges; nearly opaque inside.
        const cover = smoothstep(0, 0.75, cloud) * 0.95
        r += (cr - r) * cover
        g += (cg - g) * cover
        b += (cb - b) * cover
        if (cover > 0.35) {
          kind = KIND.cloud
          // Busy at the edges, calm inside: clouds read as soft, bright shapes.
          level = cloud < 0.45 ? 0.45 : texture < 0.55 ? 0.12 : 0.25
        }
      }

      // Stars, in open sky only, twinkling.
      if (state.stars > 0 && kind === KIND.sky && cloud < 0.08) {
        const hash = cellHash(col, row)
        if (hash < STAR_DENSITY * (1 - yf * 0.6)) {
          const twinkle = 0.55 + 0.45 * Math.sin(time * (1.3 + hash * 40) + hash * 1000)
          const brightness = twinkle * state.stars
          if (brightness > 0.2) {
            kind = KIND.star
            fixedGlyph = brightness > 0.8 ? STAR : brightness > 0.5 ? PLUS : DOT
          }
        }
      }

      // Stirred air glows a little.
      if (speed > 0) {
        const lift = Math.min(0.25, speed * 0.01)
        r += (255 - r) * lift
        g += (255 - g) * lift
        b += (255 - b) * lift
        level += speed * 0.03
      }

      const glyph = fixedGlyph >= 0 ? fixedGlyph : Math.round(Math.min(1, Math.max(0, level)) * TOP)
      const t = i * 4
      tiles[t] = r
      tiles[t + 1] = g
      tiles[t + 2] = b
      tiles[t + 3] = 255
      glyphs[i] = glyph
      kinds[i] = kind
    }
  }
}
