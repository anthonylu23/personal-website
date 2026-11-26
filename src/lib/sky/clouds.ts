// Cloud density: fBm noise that drifts on a steady wind and slowly changes
// shape (domain warping).

import { fbm, type Noise2D } from './noise'

export type CloudSettings = {
  /** Noise units per cell; smaller means bigger clouds. */
  scale: number
  /** Cell height / cell width, so clouds look round rather than squashed. */
  aspect: number
  /** Horizontal stretch (below 1 makes clouds wider than they are tall). */
  stretch: number
  /** Wind speed, in cells per second (positive drifts right to left). */
  wind: number
  /** How fast clouds change shape, in noise units per second. */
  morph: number
  /** How strongly the clouds are warped (in noise units). */
  warp: number
  /** Noise value (0-1) where clouds start, and where they are fully dense. */
  edge: readonly [number, number]
  octaves: number
}

export const CLOUDS: CloudSettings = {
  scale: 0.034,
  aspect: 10 / 6,
  stretch: 0.6,
  wind: 2.4,
  morph: 0.025,
  warp: 0.4,
  edge: [0.47, 0.75],
  octaves: 4,
}

export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  if (edge0 === edge1) return x < edge0 ? 0 : 1
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** Cloud density in [0, 1] at a cell position (in cells) and time (seconds). */
export function cloudAt(
  noise: Noise2D,
  col: number,
  row: number,
  time: number,
  settings: CloudSettings = CLOUDS,
): number {
  const { scale, aspect, stretch, wind, morph, warp, edge, octaves } = settings
  const nx = (col + time * wind) * scale * stretch
  const ny = row * scale * aspect
  // A slow second noise layer warps the first, so clouds change shape as they
  // drift instead of sliding by unchanged.
  const wx = fbm(noise, nx * 0.5 + 31.7, ny * 0.5 + time * morph, 2)
  const wy = fbm(noise, nx * 0.5 - 12.3 - time * morph, ny * 0.5 + 7.1, 2)
  const n = fbm(noise, nx + wx * warp, ny + wy * warp, octaves) * 0.5 + 0.5
  return smoothstep(edge[0], edge[1], n)
}
