// The "air" behind the ASCII banner: a grid of damped springs, one per cell.
// The pointer pushes cells along its path, and each cell springs back to rest.
// The field samples clouds at a cell's position minus its offset, so the clouds
// bend around the pointer and settle again.

export type Air = {
  cols: number
  rows: number
  /** Offset from rest, in cells. */
  ox: Float32Array
  oy: Float32Array
  /** Velocity, in cells per second. */
  vx: Float32Array
  vy: Float32Array
}

export type AirSettings = {
  /** Spring constant pulling each cell back to rest (1/s²). */
  stiffness: number
  /** Velocity damping (1/s). */
  damping: number
  /** Largest speed a cell may reach, in cells per second. */
  maxSpeed: number
}

export const DEFAULT_AIR: AirSettings = {
  stiffness: 9,
  damping: 3.6,
  maxSpeed: 40,
}

/** Offsets and velocities below this count as at rest. */
const REST = 1e-3

export function createAir(cols: number, rows: number): Air {
  const size = Math.max(0, cols * rows)
  return {
    cols,
    rows,
    ox: new Float32Array(size),
    oy: new Float32Array(size),
    vx: new Float32Array(size),
    vy: new Float32Array(size),
  }
}

/**
 * Pushes the air near (x, y) by (dx, dy). Positions and the push are in cells;
 * cells closer to the pointer are pushed harder, and none beyond `radius`.
 */
export function stir(
  air: Air,
  x: number,
  y: number,
  dx: number,
  dy: number,
  radius: number,
  strength: number,
): void {
  if (radius <= 0) return
  const c0 = Math.max(0, Math.floor(x - radius))
  const c1 = Math.min(air.cols - 1, Math.ceil(x + radius))
  const r0 = Math.max(0, Math.floor(y - radius))
  const r1 = Math.min(air.rows - 1, Math.ceil(y + radius))
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      const distance = Math.hypot(col + 0.5 - x, row + 0.5 - y)
      if (distance >= radius) continue
      const falloff = 1 - distance / radius
      const weight = falloff * falloff * strength
      const i = row * air.cols + col
      air.vx[i] += dx * weight
      air.vy[i] += dy * weight
    }
  }
}

/**
 * Advances every spring by `dt` seconds (semi-implicit Euler). Returns whether
 * any cell is still moving.
 */
export function stepAir(air: Air, dt: number, settings: AirSettings = DEFAULT_AIR): boolean {
  const { stiffness, damping, maxSpeed } = settings
  const maxSpeedSq = maxSpeed * maxSpeed
  let moving = false
  for (let i = 0; i < air.ox.length; i++) {
    let vx = air.vx[i] + (-stiffness * air.ox[i] - damping * air.vx[i]) * dt
    let vy = air.vy[i] + (-stiffness * air.oy[i] - damping * air.vy[i]) * dt
    const speedSq = vx * vx + vy * vy
    if (speedSq > maxSpeedSq) {
      const scale = maxSpeed / Math.sqrt(speedSq)
      vx *= scale
      vy *= scale
    }
    let ox = air.ox[i] + vx * dt
    let oy = air.oy[i] + vy * dt
    if (Math.abs(ox) < REST && Math.abs(oy) < REST && Math.abs(vx) < REST && Math.abs(vy) < REST) {
      ox = 0
      oy = 0
      vx = 0
      vy = 0
    } else {
      moving = true
    }
    air.vx[i] = vx
    air.vy[i] = vy
    air.ox[i] = ox
    air.oy[i] = oy
  }
  return moving
}
