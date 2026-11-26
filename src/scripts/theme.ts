// The theme menu: each `[data-theme-toggle]` button (desktop and mobile) opens
// the shared `[data-theme-menu]`, which lists Realtime, Day, Dusk/Dawn and Night
// (src/lib/theme.ts). theme-boot.js sets the starting theme before first paint;
// this handles the menu, keeps labels in sync, and in Realtime moves between
// themes as the sun rises and sets while the page is open.
//
// The menu follows the menu-button pattern: arrow keys, Home and End move
// between options, Enter or Space picks one, Escape closes and returns focus,
// and a click or tap outside closes it. Focus only moves into the menu and back
// to the button for keyboard use; a mouse or touch pick leaves nothing focused,
// so the button doesn't keep its focus colour over the sky (like the rest of
// the navbar, see nav.ts).

import {
  COLOR_SCHEME,
  MODE_LABELS,
  parseMode,
  resolveTheme,
  THEME_KEY,
  type Theme,
  type ThemeMode,
} from '../lib/theme'
import { MENU_OPEN_EVENT } from './nav'
import { currentSun, isCycling } from './sky-clock'

/** How often Realtime re-checks the sun (faster while previewing `?sky=cycle`). */
const CHECK_MS = isCycling ? 1000 : 30_000

const root = document.documentElement

const currentMode = (): ThemeMode => parseMode(root.dataset.themeMode)

function applyTheme(theme: Theme) {
  root.dataset.theme = theme
  root.style.colorScheme = COLOR_SCHEME[theme]
}

/** Switches theme with the diagonal wipe (View Transitions; see global.css). */
function wipeTo(theme: Theme) {
  if (theme === root.dataset.theme) return
  if (document.startViewTransition) {
    document.startViewTransition(() => applyTheme(theme))
  } else {
    applyTheme(theme)
  }
}

const themeFor = (mode: ThemeMode): Theme => resolveTheme(mode, currentSun().sun.elevation)

export function initTheme() {
  const menu = document.querySelector<HTMLElement>('[data-theme-menu]')
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]')]
  const options = menu ? [...menu.querySelectorAll<HTMLButtonElement>('[data-theme-option]')] : []
  let opener: HTMLButtonElement | null = null

  const syncLabels = (mode: ThemeMode) => {
    const label = `Theme: ${MODE_LABELS[mode]}`
    for (const button of buttons) {
      button.setAttribute('aria-label', label)
      button.title = label
    }
    for (const option of options) {
      option.setAttribute('aria-checked', String(option.dataset.themeOption === mode))
    }
  }

  /**
   * Closes the menu. `restoreFocus` returns focus to the button that opened it
   * (keyboard use); otherwise any focus left on an option is dropped, so focus
   * never stays inside the hidden menu.
   */
  const close = (restoreFocus: boolean) => {
    if (!menu || menu.hidden) return
    const focusInMenu = document.activeElement instanceof HTMLElement && menu.contains(document.activeElement)
    menu.hidden = true
    for (const button of buttons) button.setAttribute('aria-expanded', 'false')
    if (restoreFocus) opener?.focus()
    else if (focusInMenu) (document.activeElement as HTMLElement).blur()
    opener = null
  }

  const focusOption = (index: number) => {
    if (options.length === 0) return
    options[(index + options.length) % options.length].focus()
  }

  /** Opens the menu; `focus` says which option to focus, or 'none' for a mouse or touch open. */
  const open = (button: HTMLButtonElement, focus: 'checked' | 'first' | 'last' | 'none') => {
    if (!menu) return
    document.dispatchEvent(new CustomEvent(MENU_OPEN_EVENT, { detail: 'theme' }))
    menu.hidden = false
    opener = button
    button.setAttribute('aria-expanded', 'true')
    if (focus === 'none') return
    const checked = options.findIndex((option) => option.getAttribute('aria-checked') === 'true')
    focusOption(focus === 'first' ? 0 : focus === 'last' ? -1 : Math.max(0, checked))
  }

  const setMode = (mode: ThemeMode) => {
    root.dataset.themeMode = mode
    try {
      localStorage.setItem(THEME_KEY, mode)
    } catch {
      // Ignore storage errors (private mode, disabled, etc.)
    }
    syncLabels(mode)
    wipeTo(themeFor(mode))
  }

  const mode = currentMode()
  syncLabels(mode)
  // The boot script guessed before the location was known (and ignores
  // `?sky=` previews); settle on the real answer without a wipe.
  applyTheme(themeFor(mode))

  for (const button of buttons) {
    button.addEventListener('click', (event) => {
      if (menu && !menu.hidden && opener === button) close(false)
      // A click from Enter or Space has no click count (detail 0).
      else open(button, event.detail === 0 ? 'checked' : 'none')
    })
    button.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        open(button, event.key === 'ArrowDown' ? 'first' : 'last')
      }
    })
  }

  for (const option of options) {
    option.addEventListener('click', (event) => {
      const fromKeyboard = event.detail === 0
      setMode(parseMode(option.dataset.themeOption))
      close(fromKeyboard)
    })
  }

  menu?.addEventListener('keydown', (event) => {
    const index = options.indexOf(document.activeElement as HTMLButtonElement)
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        focusOption(index + 1)
        break
      case 'ArrowUp':
        event.preventDefault()
        focusOption(index - 1)
        break
      case 'Home':
        event.preventDefault()
        focusOption(0)
        break
      case 'End':
        event.preventDefault()
        focusOption(-1)
        break
      case 'Tab':
        // Return to the opener and let Tab move on from there, so focus
        // continues in page order from the button (the menu sits elsewhere in
        // the DOM, after the mobile nav toggle).
        close(true)
        break
    }
  })

  // Escape closes from anywhere: after a mouse or touch open nothing in the
  // menu has focus, so a listener on the menu alone would never see it. Focus
  // goes back to the button only if it was in the menu (keyboard use).
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu || menu.hidden) return
    event.preventDefault()
    close(menu.contains(document.activeElement))
  })

  document.addEventListener('click', (event) => {
    const target = event.target as Node
    if (menu?.contains(target) || buttons.some((button) => button.contains(target))) return
    close(false)
  })
  document.addEventListener(MENU_OPEN_EVENT, (event) => {
    if ((event as CustomEvent<string>).detail !== 'theme') close(false)
  })

  window.setInterval(() => {
    if (currentMode() === 'auto') wipeTo(themeFor('auto'))
  }, CHECK_MS)
}
