# Navbar

The site navbar is `src/components/Navbar.astro`. `src/layouts/Base.astro`
renders it on every page except photo collection pages
(`/photography/:id`), which pass `showNav={false}` and have their own back link.

It is a slim sticky header. At the top of the page it rests just below the
ASCII sky (see [sky.md](sky.md)), past the busy part of the sky's fade and
right above the page content, so the nav text sits on a calm background in
every theme and the sky above it is unobstructed. Scrolling down, it moves up
with the page and then sticks to the top. It's transparent at rest and turns
solid once it sticks. The glass effect from the React site was removed in the
Astro port.

## Items

Nav items are defined in `navItems` at the top of `Navbar.astro`: About
(`/about`), Projects (`/projects`), Stack (`/stack`), and Photography
(`/photography`). Writing (`/blog`) appears only when `BLOG_ENABLED` and
`WRITING_NAV_VISIBLE` are both true in `src/config/features.ts`.

## Behavior

| Behavior | Where |
| --- | --- |
| Hover/focus underline that grows from the center | `.nav-underline` in `src/styles/global.css` |
| Theme button opening a small menu: Realtime (default, follows the sun), Day, Dusk/Dawn, Night. The button's icon shows the current mode. One menu panel serves the desktop and mobile buttons, with compact 32px options and full keyboard support; opening it closes the mobile nav menu and vice versa. Changes use a diagonal wipe, or an instant switch without View Transitions or with reduced motion. See [sky.md](sky.md#theme-modes) | `src/scripts/theme.ts`, `src/lib/theme.ts`, `src/components/Navbar.astro`, `src/styles/global.css` |
| Theme applied before first paint, so there's no flash | `src/scripts/theme-boot.js`, inlined by `src/layouts/Base.astro` |
| Rests just below the sky, scrolls up with the page, then sticks (`position: sticky`) | `Navbar.astro`, `--nav-offset` in `src/styles/global.css` |
| Transparent at rest (`data-state="top"`), solid once stuck at the top (`data-state="solid"`), with a short background fade. Without JavaScript it stays solid | `initNavState` in `src/scripts/nav.ts`, `src/styles/global.css`, `src/layouts/Base.astro` |
| Mobile dropdown menu. Closes on Escape or a click outside | `src/scripts/nav.ts` |
| No lingering focus style after a mouse or touch click. Keyboard focus shows the underline on links and the accent color on icon buttons | `src/scripts/nav.ts` |

## Height

The header is a 4rem row (`h-16`, text centred vertically) plus the top
safe-area inset. `--nav-height` in `src/styles/global.css` holds that value;
change both together.

## Position

These variables in `src/styles/global.css` place it:

- `--nav-offset` (`--sky-height` plus 1rem, minus the top safe-area inset,
  which the header's own `padding-top` adds back): the header's top margin. At rest
  the nav row sits over only the faint last stretch of the sky's fade, so the
  text never lands on clouds, stars or the sun. Putting it inside the fade
  (as an earlier version did) left it floating over busy texture.
- `--page-top` (`clamp(1.75rem, 3vw, 2.5rem)`): the gap between the navbar and
  the page content, 2.5rem on desktop and 1.75rem on phones. Enough that the
  navbar reads as its own bar rather than part of the first heading. Pages use
  it as their top padding.
- `--content-top` (the sum of the three): where page content starts, for
  layouts sized against the viewport (the photography hero).

## Width

The navbar and the page column share `max-w-page` (50rem), defined under
`maxWidth` in `tailwind.config.js`, so from 1024px (`lg`) up the logo and links
line up with the content's edges. Change the width there. Blog posts use the
narrower `max-w-3xl`; the photography gallery is wider, at `max-w-4xl` (56rem). Restart the dev server
after editing the Tailwind config, as it isn't hot-reloaded.

The header must stay a direct child of Base.astro's page wrapper, which spans
the whole page, so it can stick all the way down. That wrapper is `flow-root`
so the header's top margin doesn't collapse through it (which would push the
sky down too).

The solid navbar has no shadow or fade below it; content scrolls under a clean
edge. Section anchors use `scroll-mt-24` (6rem), clear of the header.

## Next steps

- Between about 816px and 1023px wide the navbar row is 32px wider than the
  content: the header puts its 1rem gutter outside `max-w-page`, while pages
  put `px-4` inside it and drop it at `lg`. Fix by giving the page column
  `box-content max-w-page px-4` (no `lg:px-0`), or moving the navbar gutter
  inside its inner box.

- The two-column pages (About, Projects, Stack) keep `md:gap-24` between the
  heading and the content. At the 50rem width the content column is about
  34rem; if it feels cramped, try `md:gap-16`.
- The home page fits in one window from about 790px tall (the sky thins to
  make room, see [sky.md](sky.md#layout)). Shorter windows, like a 1280×720
  laptop with the dock showing, still scroll a little.
- With most pages fitting in one desktop screen, the navbar rarely sticks
  there. Check the solid state on longer pages after content changes.
