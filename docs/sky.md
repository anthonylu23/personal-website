# ASCII sky and theme

A sky made of ASCII tiles sits at the top of every page that has the navbar,
and the site theme is tied to it. In **Realtime** (the default) both follow the
real sun for the visitor's time zone, seasons included: dawn, sunrise, day,
golden hour, sunset, dusk and night. The UI moves through three themes with it:
**Day** (near-white and a bright sky blue), **Dusk/Dawn** (cream and amber) and
**Night** (dark gray and teal). Picking one of those fixes the UI and shows a
matching sky. At night there are stars and the moon shows its real phase. Clouds drift
on the wind and the pointer stirs them.

It's inspired by [unvalley.me](https://unvalley.me/) and
[ascii-sky](https://github.com/unvalley/ascii-sky): a grid of tinted tiles,
each with a glyph. The code here is our own; none is copied from it.

## Theme modes

The navbar's theme button opens a small menu: **Realtime**, **Day**,
**Dusk/Dawn**, **Night**. The button's icon shows the current mode
(sun-and-moon, sun, sunset, moon). The choice is stored in `localStorage`
(`theme`); no stored value means Realtime. Choices from the old two-way toggle
carry over: `light` becomes Day and `dark` becomes Night.

| Mode | UI theme (`data-theme`) | Sky |
| --- | --- | --- |
| Realtime | `day` while the sun is above 6° (`DAY_ABOVE`); `golden` from there down to 6° below the horizon (`NIGHT_BELOW`, the end of civil twilight), and the same window around sunrise; `night` below that | The real sun |
| Day | `day` | The real sky when Realtime would show Day, otherwise a stand-in afternoon |
| Dusk/Dawn | `golden` | The real sky when Realtime would show Dusk/Dawn (golden hour, sunset, dusk, or dawn), otherwise a stand-in sunset |
| Night | `night` | The real sky when Realtime would show Night, otherwise a stand-in night with the real moon phase |

The stand-ins are `STAND_INS` in `src/lib/theme.ts`. In Realtime, an open page
re-checks the sun every 30 seconds and switches theme with the usual diagonal
wipe. Dusk/Dawn lasts roughly an hour to an hour and a half around each sunset
and sunrise, longer in winter and at high latitudes.

The theme tokens are in `src/styles/global.css`: the night palette is the
default `:root`, with `[data-theme="golden"]` and `[data-theme="day"]` blocks
overriding it. Day's sky blue (`199 89% 48%`) is light, so text on it (the
Writing button) is dark navy, and blog links and inline code, which are always
blue, use a deeper shade (`201 90% 34%`) for contrast. Hover and focus colours
use the light blue.

### The theme menu

One panel (`#theme-menu`, `[data-theme-menu]` in `Navbar.astro`) is shared by
the desktop and mobile theme buttons. It opens under the right end of the
navbar, styled like the mobile nav menu but more compact: 9rem wide with
32px-tall options. It follows the menu-button pattern: the button has
`aria-haspopup="menu"` and `aria-expanded`; options are `menuitemradio` with
`aria-checked`. Opened from the keyboard, it focuses the current option; arrow
keys, Home and End move; Enter or Space picks and returns focus to the button;
Escape closes it from anywhere (returning focus to the button if it was in the
menu); Tab closes it and moves on from the button, so focus continues in page
order; a click or tap outside closes it without leaving focus in the menu. Opened
and picked with a mouse or touch, focus doesn't move into the menu or back to
the button, so the button doesn't keep its focus colour over the sky (keyboard
activation is told apart by the click's `detail` being 0). Opening the theme menu closes the mobile
nav menu and vice versa (`navbar:menu-open` event).

### Before first paint

`src/scripts/theme-boot.js` is inlined into every page's `<head>` (Base.astro
imports it with `?raw`). It sets `data-theme` (`day`, `golden`, `night`) and
`data-theme-mode` (`auto` or one of those) on `<html>` before anything renders,
so there's no flash. For Realtime it computes the
sun's elevation itself, using the location cached by an earlier visit
(`sky-location` in `localStorage`). On a first visit it uses the longitude
implied by the UTC offset and latitude 35°; the main script corrects it on load
if needed. It repeats `parseMode`, `themeForElevation` and `solarElevation`, and
`theme-boot.test.ts` runs it against both across the year and the globe so they
can't drift apart. `?sky=` previews are ignored here and applied on load.

## Where the sun is

- **Location:** `locationFor` (`src/lib/sky/location.ts`) maps the browser's
  time zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`) to its main
  city's coordinates from `src/data/timezones.ts`, without asking for location.
  Old zone names that some browsers report (`Asia/Calcutta`, `US/Eastern`) are
  included. Unknown zones (e.g. `UTC`) fall back to the longitude implied by the
  UTC offset and latitude 35°.
- **Sun:** `sunPosition` (`src/lib/sky/sun.ts`) uses NOAA's general solar
  position equations to get the sun's elevation, whether it's morning or
  evening, and how far through the day or night it is. It's accurate to a
  minute or two against published sunrise and sunset times, and handles polar
  day and night and the southern hemisphere.
- **Time zone data:** regenerate `src/data/timezones.ts` from the IANA tz
  database's `zone.tab` and `backward` files (from
  https://github.com/eggert/tz) with
  `node scripts/generate-timezones.mjs path/to/zone.tab path/to/backward`.

## Previewing times

Add `?sky=` to any URL. In Realtime the UI theme follows the preview too.

| Value | Shows |
| --- | --- |
| `dawn`, `sunrise`, `morning`, `day` / `noon`, `afternoon`, `golden`, `sunset`, `dusk`, `night` | A preset sun (see `PRESETS` in `clock.ts`) |
| `19:30` | Today at that time, for your location |
| `19` or `19.5` | Today at that hour |
| `cycle` | A whole day in 48 seconds, starting from now (the theme checks every second) |

Anything else, or nothing, uses the real clock.

## Files

| File | What it does |
| --- | --- |
| `src/components/Sky.astro` | The sky container and canvas |
| `src/scripts/sky.ts` | Rendering: canvas sizing, the loop, pointer, glyph atlas |
| `src/scripts/sky-clock.ts` | The current sun, shared by the sky and the theme: reads `?sky=`, finds and caches the location |
| `src/scripts/theme.ts` | The theme menu, and Realtime's switching while the page is open |
| `src/scripts/theme-boot.js` | Sets the theme before first paint (inlined) |
| `src/lib/theme.ts` | Modes, labels, Realtime's theme for a sun elevation, and which sun each mode's sky shows |
| `src/lib/sky/sun.ts` | Solar elevation, sunrise and sunset, day/night progress |
| `src/lib/sky/location.ts` | Time zone to coordinates |
| `src/lib/sky/look.ts` | Colours by sun elevation (morning and evening keyframes), sun and moon placement, moon phase |
| `src/lib/sky/clock.ts` | `?sky=` parsing and the clock's date and sun |
| `src/lib/sky/shade.ts` | Works out each cell's tile colour, glyph and glyph kind for a frame |
| `src/lib/sky/clouds.ts` | Cloud density (drifting, domain-warped fBm) |
| `src/lib/sky/air.ts` | The pointer's "air": a damped spring per cell |
| `src/lib/sky/noise.ts` | Seeded 2D Perlin noise (period 256) and fBm |
| `src/lib/sky/color.ts` | Colour mixing and `rgba()` strings |
| `src/data/timezones.ts` | Generated: each IANA time zone's coordinates |
| `*.test.ts` next to these | Tests, including `theme-boot.test.ts` |

## Layout

- `Base.astro` renders `<Sky />` and `<Navbar />` before the page, which sits in
  a `relative` wrapper so it paints above the sky. Pages without the navbar
  (photo collections) have no sky, but still get the theme.
- The sky is absolutely positioned at the top of the page and scrolls away with
  it. `--sky-height` is `clamp(11rem, 22vw, 17rem)` plus the top safe-area
  inset. From 768px up it's also capped at `100vh - 43rem` (never below
  6.5rem), so it thins on shorter windows and the whole home page fits without
  scrolling: full height (17rem) at 960px tall and up, about 13rem at 900px,
  6.5rem at 790px. 43rem is roughly the home page below the sky; raise it if
  the home page grows. Phones keep the width-based height.
- The sky element is 5rem taller than `--sky-height`, so its faint tail runs
  behind the resting navbar.
- A CSS mask (`--sky-fade` on `.sky`) keeps the top 28% solid, then fades it
  into the page along an eased curve, with no visible edge. The navbar rests
  1rem below `--sky-height`, over only the faint end of that fade, so the nav
  text stays on a calm background.
- Page content starts `--page-top` (2.5rem on desktop, 1.75rem on phones)
  below the navbar.
- The navbar sits right above the content and sticks to the top when scrolled
  (see [navbar.md](navbar.md)). Nothing sits on the sky above it.

## How a frame is drawn

1. `currentSun()` gives the sun for now (or the preview), and `sunForMode`
   swaps in the stand-in sun (`STAND_INS`) when Day, Dusk/Dawn or Night is
   picked.
2. `skyState(sun, date)` blends the two keyframes either side of the sun's
   elevation, using the morning set before solar noon and the evening set
   after (`MORNING`, `EVENING`), so dawn and dusk look different. It places the
   sun on an arc by how far through the day it is (`dayProgress`) and how high
   it is (a low winter sun stays lower; anything above 30° is drawn at the top),
   or the moon by how far through the night it is, and works out the moon's
   phase. High bodies sit well above the navbar; setting ones sink behind it,
   like a horizon.
3. `shadeSky` fills each cell (6×10 px):
   - **Tile colour:** the zenith-to-horizon gradient, varied slightly by noise.
     The sun's glow tints it; the sun or moon disc replaces it; clouds cover it,
     lit brighter towards the top and by the sun.
   - **Glyph:** from `' .:+*xo%#'`. Open sky is denser higher up. Clouds are
     busy at their edges and calm inside. Stars get `.`, `+` or `*` as they
     twinkle.
   - **Kind:** sky, cloud, star, or body (sun/moon). The kind picks the glyph's
     colour.
4. `sky.ts` puts the tile colours into a one-pixel-per-cell image and draws it
   scaled up without smoothing, then overlays a cached grid of faint lines, then
   copies each glyph from an atlas pre-rendered in each kind's colour.

## Behaviour

| Case | Behaviour |
| --- | --- |
| Pointer | Moving over the sky pushes the air near the pointer; clouds and texture bend and settle back, and stirred tiles brighten. Links, buttons and touch don't stir |
| Reduced motion | A still sky, redrawn once a minute so it still follows the sun, and at once when the theme or mode changes |
| Hidden tab, or sky scrolled out of view | Drawing stops |
| Frame rate | Physics at 60 Hz, drawing capped at 30 fps. About 7k cells at 1400 px wide, with no long frames measured |
| No JavaScript | No sky; the navbar stays solid; the theme is Night (the default on `<html>`) |

## Tuning

- Colours by sun elevation: `MORNING` and `EVENING` in `look.ts`.
- When Realtime changes theme: `DAY_ABOVE` and `NIGHT_BELOW` in
  `src/lib/theme.ts` (and the matching numbers in `theme-boot.js`; its test
  will fail if they drift). The fixed modes' stand-in skies are `STAND_INS`.
- Theme colours: the `:root`, `[data-theme="golden"]` and `[data-theme="day"]`
  token blocks in `global.css`.
- Sun and moon arc: `ARC_HEIGHT`, `TOP_ELEVATION` in `look.ts`. Size:
  `bodyRadius` in `shade.ts`. Stars: `STAR_DENSITY`.
- Clouds: `CLOUDS` in `clouds.ts` (size `scale`, width `stretch`, `wind`,
  `morph`, `warp`, coverage `edge`).
- Glyph colour and opacity per kind: `glyphInks` in `shade.ts`. Grid lines:
  `GRID_LINE` in `sky.ts`.
- Pointer: `STIR_RADIUS`, `STIR_STRENGTH` in `sky.ts`; `DEFAULT_AIR` in `air.ts`.
- Sky height (including the window-height cap and its 43rem), its fade, and
  where the navbar and content start: `--sky-height`, `--nav-offset`, `--page-top` and `.sky` (`--sky-fade`, the extra 5rem) in
  `global.css`.

## Next steps

- Tune the look across a real day with `?sky=cycle`, especially twilight.
- Optional exact location (browser permission) for visitors in very wide time
  zones, falling back to the time zone.
- Cloud edges drawn with shape-matched glyphs (`( ) _ '`), like ascii-sky.
- Weather: cloud cover that varies by day, rain or snow.
- The moon is placed stylistically (crossing during the night); it could use
  its real position and rise/set times.
