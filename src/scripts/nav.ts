// Navbar behavior: transparent at rest over the sky and solid once it sticks,
// the mobile menu toggle (which closes the theme menu, and vice versa), and no
// lingering focus style after a
// mouse or touch click on a navbar control. Keyboard focus is unaffected.

/** Fired on `document` when a navbar menu opens (detail: "nav" or "theme"), so the other closes. */
export const MENU_OPEN_EVENT = 'navbar:menu-open'

export function initNav() {
  const header = document.querySelector<HTMLElement>('[data-navbar]')
  if (!header) return

  header.addEventListener('mousedown', (event) => {
    if ((event.target as Element).closest('a, button')) event.preventDefault()
  })

  initNavState(header)

  const toggle = header.querySelector<HTMLButtonElement>('[data-menu-toggle]')
  const menu = header.querySelector<HTMLElement>('[data-menu]')
  if (!toggle || !menu) return

  const setOpen = (open: boolean) => {
    if (open) document.dispatchEvent(new CustomEvent(MENU_OPEN_EVENT, { detail: 'nav' }))
    menu.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation')
  }

  toggle.addEventListener('click', () => setOpen(menu.hidden))

  document.addEventListener(MENU_OPEN_EVENT, (event) => {
    if ((event as CustomEvent<string>).detail !== 'nav' && !menu.hidden) setOpen(false)
  })

  document.addEventListener('click', (event) => {
    if (!menu.hidden && !header.contains(event.target as Node)) setOpen(false)
  })

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.hidden) {
      setOpen(false)
      toggle.focus()
    }
  })
}

/**
 * Keeps `data-state` on the header: "top" (transparent) while it rests at the
 * bottom of the sky, "solid" once it has scrolled up and stuck to the top, so
 * page content can scroll under it.
 */
function initNavState(header: HTMLElement) {
  let queued = false

  const update = () => {
    queued = false
    const stuck = header.getBoundingClientRect().top <= 0
    header.dataset.state = stuck ? 'solid' : 'top'
  }
  const queue = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(update)
  }

  update()
  window.addEventListener('scroll', queue, { passive: true })
  window.addEventListener('resize', queue)
}
