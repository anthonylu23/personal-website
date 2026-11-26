// Runs before first paint (inlined by src/layouts/Base.astro) so the page never
// flashes the wrong theme. Sets data-theme (day/golden/night) and
// data-theme-mode (auto/day/golden/night) on <html>.
//
// In Realtime ("auto", the default) it's Day while the sun is above 6°,
// Dusk/Dawn ("golden") down to 6° below the horizon, then Night. It uses the
// location src/scripts/sky-clock.ts cached on an earlier visit, or on a first
// visit the longitude implied by the UTC offset. It repeats parseMode,
// themeForElevation (src/lib/theme.ts) and solarElevation (src/lib/sky/sun.ts);
// src/scripts/theme-boot.test.ts keeps them in step.
;(function () {
  var root = document.documentElement
  var mode = 'auto'
  var theme = 'night'
  try {
    var stored = localStorage.getItem('theme')
    // The old two-way toggle stored light/dark.
    if (stored === 'day' || stored === 'light') mode = 'day'
    else if (stored === 'golden') mode = 'golden'
    else if (stored === 'night' || stored === 'dark') mode = 'night'
  } catch (e) {}

  if (mode === 'auto') {
    var now = new Date()
    var latitude = 35
    var longitude = -now.getTimezoneOffset() / 4
    try {
      var cached = JSON.parse(localStorage.getItem('sky-location') || 'null')
      if (cached && isFinite(cached[0]) && isFinite(cached[1])) {
        latitude = Number(cached[0])
        longitude = Number(cached[1])
      }
    } catch (e) {}
    var sun = elevation(now, latitude, longitude)
    theme = sun > 6 ? 'day' : sun > -6 ? 'golden' : 'night'
  } else {
    theme = mode
  }

  root.dataset.theme = theme
  root.dataset.themeMode = mode
  root.style.colorScheme = theme === 'night' ? 'dark' : 'light'

  function elevation(date, latitude, longitude) {
    var rad = Math.PI / 180
    var day = Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000) + 1
    var hour = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600
    var g = ((2 * Math.PI) / 365) * (day - 1 + (hour - 12) / 24)
    var eqTime =
      229.18 *
      (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
    var decl =
      0.006918 -
      0.399912 * Math.cos(g) +
      0.070257 * Math.sin(g) -
      0.006758 * Math.cos(2 * g) +
      0.000907 * Math.sin(2 * g) -
      0.002697 * Math.cos(3 * g) +
      0.00148 * Math.sin(3 * g)
    var minutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60
    var angle = (minutes + eqTime + 4 * longitude) / 4 - 180
    var phi = latitude * rad
    var cosZenith = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(angle * rad)
    return 90 - Math.acos(Math.min(1, Math.max(-1, cosZenith))) / rad
  }
})()
