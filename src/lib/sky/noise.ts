// Seeded 2D gradient (Perlin) noise and fractal Brownian motion.
// The permutation table wraps at 256, so noise is periodic with period 256 on
// both axes. Callers can wrap large coordinates without visible seams.

export type Noise2D = (x: number, y: number) => number

export const NOISE_PERIOD = 256

/** Small, fast, deterministic PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Eight gradient directions; diagonals are not normalised, which keeps the
// output close to the full [-1, 1] range.
const GRAD_X = new Int8Array([1, -1, 1, -1, 1, -1, 0, 0])
const GRAD_Y = new Int8Array([1, 1, -1, -1, 0, 0, 1, -1])

const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10)
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

export function createNoise2D(seed = 1): Noise2D {
  const random = mulberry32(seed)
  const p = new Uint8Array(NOISE_PERIOD)
  for (let i = 0; i < NOISE_PERIOD; i++) p[i] = i
  for (let i = NOISE_PERIOD - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = p[i]
    p[i] = p[j]
    p[j] = swap
  }
  const perm = new Uint8Array(NOISE_PERIOD * 2)
  for (let i = 0; i < perm.length; i++) perm[i] = p[i & 255]

  const dot = (hash: number, x: number, y: number): number => {
    const g = hash & 7
    return GRAD_X[g] * x + GRAD_Y[g] * y
  }

  return (x, y) => {
    const fx = Math.floor(x)
    const fy = Math.floor(y)
    // Wrap with a positive modulo so negative and very large inputs stay in
    // range without relying on 32-bit bitwise maths.
    const xi = ((fx % NOISE_PERIOD) + NOISE_PERIOD) % NOISE_PERIOD
    const yi = ((fy % NOISE_PERIOD) + NOISE_PERIOD) % NOISE_PERIOD
    const xf = x - fx
    const yf = y - fy
    const u = fade(xf)
    const v = fade(yf)

    const aa = perm[perm[xi] + yi]
    const ab = perm[perm[xi] + yi + 1]
    const ba = perm[perm[xi + 1] + yi]
    const bb = perm[perm[xi + 1] + yi + 1]

    const top = lerp(dot(aa, xf, yf), dot(ba, xf - 1, yf), u)
    const bottom = lerp(dot(ab, xf, yf - 1), dot(bb, xf - 1, yf - 1), u)
    return lerp(top, bottom, v)
  }
}

/**
 * Sums `octaves` layers of noise, each at double the frequency and half the
 * amplitude of the last. The result is normalised back to roughly [-1, 1].
 */
export function fbm(noise: Noise2D, x: number, y: number, octaves = 3): number {
  let sum = 0
  let amplitude = 1
  let frequency = 1
  let total = 0
  for (let i = 0; i < octaves; i++) {
    sum += amplitude * noise(x * frequency, y * frequency)
    total += amplitude
    amplitude *= 0.5
    frequency *= 2
  }
  return sum / total
}
