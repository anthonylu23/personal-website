// The ASCII sky at the top of every page. In Realtime it follows the real sun
// for the visitor's time zone (dawn, day, golden hour, sunset, dusk, night,
// with the seasons); in Day, Dusk/Dawn or Night it shows a matching sky. The
// pointer stirs the air. The navbar sits below it, not over it. See
// docs/sky.md.
//
// Each frame:
// 1. `shadeSky` works out every cell: tile colour, glyph, and glyph kind.
// 2. The tile colours go into a tiny image (one pixel per cell), drawn scaled
//    up without smoothing, so every tile is one draw call in total.
// 3. A cached grid of faint lines separates the tiles.
// 4. Glyphs are copied from an atlas pre-rendered in each kind's colour.
//
// `?sky=` previews other times (see src/lib/sky/clock.ts): a preset (dawn,
// sunrise, morning, day, afternoon, golden, sunset, dusk, night), a time
// (`19:30`), an hour (`19.5`), or `cycle` for a whole day in 48 seconds.

import { createAir, DEFAULT_AIR, stepAir, stir, type Air } from '../lib/sky/air'
import { rgba } from '../lib/sky/color'
import { createNoise2D } from '../lib/sky/noise'
import { createFrame, GLYPHS, glyphInks, KIND_COUNT, shadeSky, type SkyFrame } from '../lib/sky/shade'
import { skyState, type SkyState } from '../lib/sky/look'
import { parseMode, sunForMode } from '../lib/theme'
import { currentSun } from './sky-clock'

const CELL = { width: 6, height: 10 }
const FONT_SIZE = 8
const FONT_FAMILY = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace'
const FRAME_MS = 1000 / 30
const STILL_REDRAW_MS = 60_000
const PHYSICS_STEP = 1 / 60
const MAX_STEPS = 6
const MAX_DPR = 2
/** Wall-clock seconds wrap at this, keeping noise inputs small. */
const TIME_WRAP = 1e6
const NOISE_SEED = 7
const GRID_LINE = 'rgba(0, 0, 0, 0.12)'

const STIR_RADIUS = 5
const STIR_STRENGTH = 5
/** Largest pointer move (in cells) counted per event, so jumps don't explode. */
const MAX_STIR_STEP = 6
/** Pointer over these doesn't stir the air. */
const CONTROLS = 'a, button, input, select, textarea, [role="menu"]'

const seconds = (): number => (Date.now() / 1000) % TIME_WRAP

/** Glyph fill style for each KIND, in KIND order. */
const glyphStyles = (state: SkyState): string[] => glyphInks(state).map((ink) => rgba(ink.color, ink.alpha))

const glyphFont = (dpr: number): string => `600 ${FONT_SIZE * dpr}px ${FONT_FAMILY}`

type Atlas = { canvas: HTMLCanvasElement; key: string }

/** Every glyph in every kind's colour, one cell each: columns are glyphs, rows are kinds. */
function drawAtlas(atlas: Atlas, styles: string[], glyphWidth: number, glyphHeight: number, dpr: number): void {
  const key = `${styles.join('|')}|${glyphWidth}x${glyphHeight}`
  if (atlas.key === key) return
  atlas.key = key
  const { canvas } = atlas
  canvas.width = GLYPHS.length * glyphWidth
  canvas.height = KIND_COUNT * glyphHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.font = glyphFont(dpr)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let kind = 0; kind < KIND_COUNT; kind++) {
    ctx.fillStyle = styles[kind]
    for (let glyph = 1; glyph < GLYPHS.length; glyph++) {
      ctx.fillText(GLYPHS[glyph], glyph * glyphWidth + glyphWidth / 2, kind * glyphHeight + glyphHeight / 2)
    }
  }
}

export type MountedSky = { stop: () => void }

export function mountSky(container: HTMLElement, canvas: HTMLCanvasElement): MountedSky {
  const ctx = canvas.getContext('2d')
  const tileCanvas = document.createElement('canvas')
  const tileCtx = tileCanvas.getContext('2d')
  const gridCanvas = document.createElement('canvas')
  if (!ctx || !tileCtx) return { stop: () => {} }

  const noise = createNoise2D(NOISE_SEED)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const listeners = new AbortController()
  const { signal } = listeners
  const atlas: Atlas = { canvas: document.createElement('canvas'), key: '' }

  let frame: SkyFrame = createFrame(0, 0)
  let image: ImageData | null = null
  let air: Air = createAir(0, 0)
  let dpr = 1
  let glyphWidth = CELL.width
  let glyphHeight = CELL.height
  let visible = true
  let raf = 0
  let stillTimer = 0
  let lastDraw = 0
  let lastTick = 0
  let owed = 0
  let pointer: { x: number; y: number } | null = null

  /** The real (or previewed) sun, swapped for the mode's stand-in when Day, Dusk/Dawn or Night is picked. */
  const currentState = (): SkyState => {
    const { sun, date } = currentSun()
    return skyState(sunForMode(parseMode(document.documentElement.dataset.themeMode), sun), date)
  }

  const resize = (): void => {
    const width = container.clientWidth
    const height = container.clientHeight
    dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1)
    glyphWidth = Math.max(1, Math.round(CELL.width * dpr))
    glyphHeight = Math.max(1, Math.round(CELL.height * dpr))
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))
    const cols = Math.ceil(width / CELL.width)
    const rows = Math.ceil(height / CELL.height)
    if (cols !== frame.cols || rows !== frame.rows) {
      frame = createFrame(cols, rows)
      image = cols > 0 && rows > 0 ? new ImageData(frame.tiles, cols, rows) : null
      tileCanvas.width = Math.max(1, cols)
      tileCanvas.height = Math.max(1, rows)
      air = createAir(cols, rows)
    }
    // Faint lines between tiles, cached until the next resize.
    gridCanvas.width = canvas.width
    gridCanvas.height = canvas.height
    const gridCtx = gridCanvas.getContext('2d')
    if (gridCtx) {
      const line = Math.max(1, Math.round(dpr * 0.75))
      gridCtx.fillStyle = GRID_LINE
      for (let col = 1; col < frame.cols; col++) gridCtx.fillRect(col * glyphWidth - line, 0, line, gridCanvas.height)
      for (let row = 1; row < frame.rows; row++) gridCtx.fillRect(0, row * glyphHeight - line, gridCanvas.width, line)
    }
    atlas.key = ''
  }

  const draw = (): void => {
    if (!image) return
    const state = currentState()
    shadeSky(frame, { noise, time: seconds(), state, cell: CELL, air })
    drawAtlas(atlas, glyphStyles(state), glyphWidth, glyphHeight, dpr)

    tileCtx.putImageData(image, 0, 0)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(tileCanvas, 0, 0, frame.cols * glyphWidth, frame.rows * glyphHeight)
    ctx.drawImage(gridCanvas, 0, 0)

    const { cols, rows, glyphs, kinds } = frame
    for (let row = 0; row < rows; row++) {
      const y = row * glyphHeight
      for (let col = 0; col < cols; col++) {
        const i = row * cols + col
        const glyph = glyphs[i]
        if (glyph === 0) continue
        ctx.drawImage(
          atlas.canvas,
          glyph * glyphWidth,
          kinds[i] * glyphHeight,
          glyphWidth,
          glyphHeight,
          col * glyphWidth,
          y,
          glyphWidth,
          glyphHeight,
        )
      }
    }
  }

  const tick = (now: number): void => {
    raf = requestAnimationFrame(tick)
    const dt = lastTick ? (now - lastTick) / 1000 : 0
    lastTick = now
    owed = Math.min(owed + dt, PHYSICS_STEP * MAX_STEPS)
    while (owed >= PHYSICS_STEP) {
      stepAir(air, PHYSICS_STEP, DEFAULT_AIR)
      owed -= PHYSICS_STEP
    }
    if (now - lastDraw >= FRAME_MS) {
      lastDraw = now
      draw()
    }
  }

  const halt = (): void => {
    cancelAnimationFrame(raf)
    raf = 0
    clearInterval(stillTimer)
    stillTimer = 0
  }

  /** Runs the loop only when it can be seen; reduced motion gets a still sky that updates each minute. */
  const schedule = (): void => {
    halt()
    if (document.hidden || !visible) return
    if (reduced.matches) {
      air = createAir(frame.cols, frame.rows)
      draw()
      stillTimer = window.setInterval(draw, STILL_REDRAW_MS)
      return
    }
    lastTick = 0
    lastDraw = 0
    owed = 0
    raf = requestAnimationFrame(tick)
  }

  const onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType === 'touch' || reduced.matches || !raf) return
    const rect = canvas.getBoundingClientRect()
    if (event.clientY < rect.top || event.clientY > rect.bottom) {
      pointer = null
      return
    }
    const x = (event.clientX - rect.left) / CELL.width
    const y = (event.clientY - rect.top) / CELL.height
    const previous = pointer
    pointer = { x, y }
    if (!previous) return
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest(CONTROLS)) return
    const dx = Math.max(-MAX_STIR_STEP, Math.min(MAX_STIR_STEP, x - previous.x))
    const dy = Math.max(-MAX_STIR_STEP, Math.min(MAX_STIR_STEP, y - previous.y))
    stir(air, x, y, dx, dy, STIR_RADIUS, STIR_STRENGTH)
  }

  resize()
  const resizeObserver = new ResizeObserver(() => {
    resize()
    if (!raf) draw()
  })
  resizeObserver.observe(container)

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true
    schedule()
  })
  visibility.observe(container)

  // A mode or theme change (theme menu, or Realtime crossing a threshold)
  // must show at once. The animation loop picks it up on its next frame, but
  // a still sky (reduced motion) only redraws each minute, so draw now.
  const themeObserver = new MutationObserver(() => {
    if (!raf && !document.hidden && visible) draw()
  })
  themeObserver.observe(document.documentElement, { attributeFilter: ['data-theme', 'data-theme-mode'] })

  document.addEventListener('pointermove', onPointerMove, { signal, passive: true })
  document.documentElement.addEventListener('pointerleave', () => (pointer = null), { signal })
  reduced.addEventListener('change', schedule, { signal })
  document.addEventListener('visibilitychange', schedule, { signal })
  // Redraw once the web font arrives so the glyphs use it.
  document.fonts?.ready.then(() => {
    if (signal.aborted) return
    atlas.key = ''
    if (!raf) draw()
  })

  schedule()

  return {
    stop: () => {
      halt()
      listeners.abort()
      resizeObserver.disconnect()
      visibility.disconnect()
      themeObserver.disconnect()
    },
  }
}

export function initSky(): MountedSky | null {
  const container = document.querySelector<HTMLElement>('[data-sky]')
  const canvas = container?.querySelector('canvas')
  if (!container || !canvas) return null
  return mountSky(container, canvas)
}
