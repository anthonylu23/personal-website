import { describe, expect, it } from 'vitest'
import { createAir, DEFAULT_AIR, stepAir, stir } from './air'
import { createNoise2D, fbm, mulberry32, NOISE_PERIOD } from './noise'

describe('noise', () => {
  it('is deterministic for a seed', () => {
    const a = createNoise2D(3)
    const b = createNoise2D(3)
    const c = createNoise2D(4)
    const points = [
      [0.3, 0.7],
      [12.5, -3.25],
      [100.1, 200.9],
    ]
    for (const [x, y] of points) expect(a(x, y)).toBe(b(x, y))
    expect(points.some(([x, y]) => a(x, y) !== c(x, y))).toBe(true)
  })

  it('is zero on lattice points and stays within [-1, 1]', () => {
    const noise = createNoise2D(1)
    expect(Math.abs(noise(5, 9))).toBe(0)
    const random = mulberry32(99)
    for (let i = 0; i < 2000; i++) {
      const value = noise(random() * 512 - 256, random() * 512 - 256)
      expect(value).toBeGreaterThanOrEqual(-1)
      expect(value).toBeLessThanOrEqual(1)
    }
  })

  it('wraps with the noise period, including negative and huge inputs', () => {
    const noise = createNoise2D(2)
    expect(noise(1.3, 2.6)).toBeCloseTo(noise(1.3 + NOISE_PERIOD, 2.6), 9)
    expect(noise(-4.2, 0.5)).toBeCloseTo(noise(-4.2 + NOISE_PERIOD, 0.5), 9)
    expect(noise(3e9 + 0.25, 0.5)).toBeCloseTo(noise(3e9 + 0.25 - NOISE_PERIOD * 1e6, 0.5), 5)
  })

  it('fbm is normalised to [-1, 1]', () => {
    const noise = createNoise2D(5)
    const random = mulberry32(1)
    for (let i = 0; i < 500; i++) {
      expect(Math.abs(fbm(noise, random() * 64, random() * 64, 4))).toBeLessThanOrEqual(1)
    }
  })

  it('mulberry32 yields floats in [0, 1)', () => {
    const random = mulberry32(42)
    for (let i = 0; i < 1000; i++) {
      const value = random()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('air', () => {
  it('only pushes cells within the radius, harder near the centre', () => {
    const air = createAir(20, 5)
    stir(air, 10, 2.5, 2, 0, 3, 1)
    const at = (col: number, row: number) => air.vx[row * 20 + col]
    expect(at(10, 2)).toBeGreaterThan(at(12, 2))
    expect(at(12, 2)).toBeGreaterThan(0)
    expect(at(0, 2)).toBe(0)
    expect(at(19, 2)).toBe(0)
    expect(Array.from(air.vy).every((v) => v === 0)).toBe(true)
  })

  it('clips the stirred area to the grid', () => {
    const air = createAir(4, 2)
    expect(() => stir(air, -1, -1, 1, 1, 3, 1)).not.toThrow()
    expect(() => stir(air, 10, 10, 1, 1, 3, 1)).not.toThrow()
    expect(() => stir(air, 2, 1, 1, 1, 0, 1)).not.toThrow()
  })

  it('springs back to rest and reports when it has settled', () => {
    const air = createAir(10, 4)
    stir(air, 5, 2, 4, -2, 3, 5)
    expect(stepAir(air, 1 / 60)).toBe(true)
    let moving = true
    for (let i = 0; i < 60 * 20 && moving; i++) moving = stepAir(air, 1 / 60)
    expect(moving).toBe(false)
    expect(Array.from(air.ox).every((v) => v === 0)).toBe(true)
    expect(Array.from(air.vx).every((v) => v === 0)).toBe(true)
  })

  it('caps speed', () => {
    const air = createAir(3, 3)
    stir(air, 1.5, 1.5, 1000, 0, 2, 10)
    stepAir(air, 1 / 60)
    expect(Math.hypot(air.vx[4], air.vy[4])).toBeLessThanOrEqual(DEFAULT_AIR.maxSpeed + 1e-3)
  })

  it('handles an empty grid', () => {
    expect(stepAir(createAir(0, 0), 1 / 60)).toBe(false)
  })
})
