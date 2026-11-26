import { describe, expect, it } from 'vitest'
import { createAir, stir } from './air'
import { CLOUDS, cloudAt, smoothstep } from './clouds'
import { hslToRgb, mixRgb, rgba } from './color'
import { createNoise2D } from './noise'
import { bodyRadius, cellHash, createFrame, GLYPHS, glyphInks, KIND, shadeSky } from './shade'
import { PRESETS } from './clock'
import { type SkySun, skyState } from './look'

const noise = createNoise2D(7)
const date = new Date(2026, 10, 26, 12)
const cell = { width: 6, height: 10 }
const noClouds = { ...CLOUDS, edge: [2, 3] as const }

const shade = (sun: SkySun, cols = 120, rows = 24, extra = {}) => {
  const frame = createFrame(cols, rows)
  shadeSky(frame, { noise, time: 50, state: skyState(sun, date), cell, ...extra })
  return frame
}

const count = (kinds: Uint8Array, kind: number) => kinds.filter((k) => k === kind).length

describe('color', () => {
  it('converts and mixes', () => {
    expect(hslToRgb(176, 1, 0.36)).toEqual([0, 184, 171])
    expect(hslToRgb(-120, 1, 0.5)).toEqual(hslToRgb(240, 1, 0.5))
    expect(mixRgb([0, 0, 0], [200, 100, 50], 0.5)).toEqual([100, 50, 25])
    expect(mixRgb([0, 0, 0], [200, 100, 50], 2)).toEqual([200, 100, 50])
    expect(rgba([300, -4, 10.6], 2)).toBe('rgba(255, 0, 11, 1.000)')
  })
})

describe('clouds', () => {
  it('smoothstep clamps and eases', () => {
    expect(smoothstep(0, 1, -1)).toBe(0)
    expect(smoothstep(0, 1, 2)).toBe(1)
    expect(smoothstep(0, 1, 0.5)).toBe(0.5)
    expect(smoothstep(0.5, 0.5, 0.4)).toBe(0)
  })

  it('cloud density stays in [0, 1], with both sky and cloud', () => {
    let cloudy = 0
    let clear = 0
    for (let col = 0; col < 400; col += 2) {
      for (let row = 0; row < 24; row += 2) {
        const d = cloudAt(noise, col, row, 10)
        expect(d).toBeGreaterThanOrEqual(0)
        expect(d).toBeLessThanOrEqual(1)
        if (d > 0.5) cloudy++
        if (d === 0) clear++
      }
    }
    expect(cloudy).toBeGreaterThan(0)
    expect(clear).toBeGreaterThan(cloudy)
  })

  it('drifts with the wind', () => {
    const settings = { ...CLOUDS, morph: 0 }
    const shift = settings.wind * 2
    expect(cloudAt(noise, 10, 2, 7, settings)).toBeCloseTo(cloudAt(noise, 10 + shift, 2, 5, settings), 6)
  })

})

describe('shadeSky', () => {
  it('fills every cell with an opaque tile and a valid glyph and kind', () => {
    const frame = shade(PRESETS.day)
    for (let i = 0; i < frame.glyphs.length; i++) {
      expect(frame.tiles[i * 4 + 3]).toBe(255)
      expect(frame.glyphs[i]).toBeLessThan(GLYPHS.length)
      expect(frame.kinds[i]).toBeLessThanOrEqual(KIND.body)
    }
  })

  it('handles an empty frame', () => {
    expect(() => shade(PRESETS.day, 0, 0)).not.toThrow()
  })

  it('a clear day is blue, lighter towards the horizon, with no stars', () => {
    const frame = shade(PRESETS.day, 40, 24, { clouds: noClouds })
    const tile = (col: number, row: number) => Array.from(frame.tiles.slice((row * 40 + col) * 4, (row * 40 + col) * 4 + 3))
    const [r, g, b] = tile(2, 2)
    expect(b).toBeGreaterThan(r)
    expect(b).toBeGreaterThan(g)
    const brightness = (rgb: number[]) => rgb[0] + rgb[1] + rgb[2]
    expect(brightness(tile(2, 22))).toBeGreaterThan(brightness(tile(2, 2)))
    expect(count(frame.kinds, KIND.star)).toBe(0)
  })

  it('draws the sun by day, and the moon and stars at night', () => {
    const day = shade(PRESETS.day, 240, 27, { clouds: noClouds })
    expect(count(day.kinds, KIND.body)).toBeGreaterThan(0)
    const fullMoon = new Date(Date.UTC(2024, 3, 23, 23, 49))
    const night = createFrame(240, 27)
    shadeSky(night, { noise, time: 50, state: skyState(PRESETS.night, fullMoon), cell, clouds: noClouds })
    expect(count(night.kinds, KIND.body)).toBeGreaterThan(0)
    expect(count(night.kinds, KIND.star)).toBeGreaterThan(20)
    // At (nearly) new moon, at most a hair-thin sliver is lit.
    const newMoon = createFrame(240, 27)
    shadeSky(newMoon, {
      noise,
      time: 50,
      state: skyState(PRESETS.night, new Date(Date.UTC(2024, 3, 8, 18, 21))),
      cell,
      clouds: noClouds,
    })
    expect(count(newMoon.kinds, KIND.body)).toBeLessThan(count(night.kinds, KIND.body) * 0.05)
  })

  it('marks cloud cells on a cloudy sky', () => {
    expect(count(shade(PRESETS.day).kinds, KIND.cloud)).toBeGreaterThan(0)
  })

  it('stirred air brightens tiles and adds glyphs', () => {
    const cols = 60
    const rows = 12
    const air = createAir(cols, rows)
    const still = shade(PRESETS.day, cols, rows, { air, clouds: noClouds })
    stir(air, 30, 6, 6, 0, 5, 5)
    const stirred = shade(PRESETS.day, cols, rows, { air, clouds: noClouds })
    const i = 6 * cols + 30
    expect(stirred.glyphs[i]).toBeGreaterThanOrEqual(still.glyphs[i])
    expect(stirred.tiles[i * 4]).toBeGreaterThan(still.tiles[i * 4])
  })

  it('gives every kind a glyph colour, with the sun or moon tinted to match', () => {
    const day = glyphInks(skyState(PRESETS.day, date))
    const night = glyphInks(skyState(PRESETS.night, date))
    expect(day).toHaveLength(4)
    for (const ink of [...day, ...night]) {
      expect(ink.alpha).toBeGreaterThan(0)
      expect(ink.alpha).toBeLessThanOrEqual(1)
    }
    expect(day[KIND.body].color).not.toEqual(night[KIND.body].color)
  })

  it('cellHash is stable and in [0, 1)', () => {
    expect(cellHash(3, 4)).toBe(cellHash(3, 4))
    expect(cellHash(3, 4)).not.toBe(cellHash(4, 3))
    for (let i = 0; i < 200; i++) {
      const h = cellHash(i, i * 7)
      expect(h).toBeGreaterThanOrEqual(0)
      expect(h).toBeLessThan(1)
    }
  })

  it('sizes the sun and moon from the band, within limits', () => {
    expect(bodyRadius(100)).toBe(12)
    expect(bodyRadius(200)).toBe(22)
    expect(bodyRadius(1000)).toBe(30)
  })
})
