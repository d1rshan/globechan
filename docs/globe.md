# The globe

The pastel 3D globe both game modes play on. Hand-written three.js, not globe.gl (globe.gl raycast every country mesh on each mouse move and rebuilt ~240 objects on each hover, which made it laggy).

**Files:** `src/lib/globe.ts` (`GameGlobe`), `globe-data.ts` (map + mesh loading, no three.js), `globe-mesh.ts` + `globe-worker.ts` (mesh build), `globe-coords.ts` (lat/lng ↔ xyz, radii), `src/scripts/globe-boot.ts`, `src/scripts/globe-controls.ts`, `src/lib/settings.ts`

## Rendering

- **All land is one mesh** (one draw call), plus border lines, small-country dots and an ocean sphere with a rim and halo (no shiny glare spot).
- **Per-country state lives in a small data texture** (colour + "lift"), so a highlight is a 4-number write that the GPU animates smoothly.
- Land colours: five pastels (`PALETTE.land`), assigned so neighbours differ (`colorMap` over topojson `neighbors`).
- Colours are sRGB hex used as-is (`ColorManagement.enabled = false`).
- **Frames are drawn only when something changes or animates.**

## Loading fast

Building the mesh is the slow step (~0.7 s on a laptop, more on phones).

1. Game pages preload the map using `globe-topo-url.ts`, shared with `loadLand()`. The build adds a content hash to the map's `/_astro/` URL, so the browser can keep it until the map changes.
2. `globe-boot.ts` calls `loadLand()` **before** importing the globe chunk, so the map download and mesh build overlap three.js loading. The mesh is built in a Web Worker, or on the main thread if workers fail.
3. The built mesh is kept in Cache Storage `globechan-globe` (~5 MB), keyed by a hash of the map file + the worker's content-hashed URL. Repeat visits skip the build; new map data or new mesh code rebuild it. The worker only starts on a cache miss (its code is fetched early to warm the HTTP cache).
4. Each mode's first card is server-rendered (`first-cards.ts`), with tiny inline scripts (in `DailyGame.astro`, `QuizGame.astro`, `GameShell.astro`) that fill in today's number / greeting / last quiz and measure the card before first paint, so the loader is centred in the globe's free space from the start and never jumps.

## States

| State      | Look                                 | Used for                                  |
| ---------- | ------------------------------------ | ----------------------------------------- |
| `target`   | Tangerine `#ff9a3d`, lifted, bobbing | The country to name / the answer          |
| `selected` | Periwinkle `#7f93ff`                 | The tapped country in a find round        |
| `correct`  | Green `#3fcf8e`                      | Right answers                             |
| `wrong`    | Red `#f0646e`                        | Wrong guesses, missed countries           |
| `muted`    | Grey `#e9eaee`                       | Outside a timed quiz's region             |

Small targets also get pulsing rings (`setRings`). Find results use `setMarkers` (pins) and `setArcs` (an arc from the pick to the answer).

## Effects

- `pop(id)`: flash and jump.
- `burst(lat, lng, color, scale)`: one-off ripple.
- `floatText(lat, lng, html, className)`: a rising HTML label (quiz `+points`).

## Picking

`setPicking(on, handler)`: a ray-sphere hit plus a point-in-polygon test (bounding boxes filter first). Taps within `SNAP_PX` (24 px) of a tiny country snap to it, even when its dot is hidden. Returns `{ id | null, lat, lng }`; `null` is open sea.

## Camera

- `flyTo(lat, lng, altitude, ms)`, `flyToOverview`, `zoomBy`, `recenter`, `pointOfView`.
- `fitAltitude` / `overviewAltitude` / `frameScale` make the whole globe fit narrow phone screens.
- `setInsets()` receives the space the header and card take (measured by globe-boot.ts with ResizeObservers). The globe centres itself in what's left, and glides there when it changes (new card, keyboard). Overviews refit to the new space.
  - Desktop (≥ 900 px): card on the left, tools on the right. Phones: card along the bottom.
- **Idle spin:** only between rounds (`setIdle(true)`), only if the setting is on. Any touch, drag, zoom or flight pauses it for 3 s.

## Globe tools (`globe-controls.ts`)

In the page from the first paint (GameShell.astro), so they never pop in. They work before the globe loads: settings are saved at once and applied on `attachGlobe`.

- **Settings** (plain gear) popover: borders, tiny-country dots, idle spin and, below 900 px, sound and reset view.
- **Desktop (≥ 900 px):** its own sound button plus zoom in / out / reset.
- Placement: right side on desktop, top-right under the header on phones. Not in the header.

Settings (`globechan:settings`): `{ dots: false, borders: true, spin: true }` by default.

## Phones (`globe-boot.ts`)

- The page follows `visualViewport` (iOS too), so when the keyboard opens the page shrinks above it, the header slides away, the globe tools hide, and the globe slides into the space left.
- The card can fold to its status bar with the handle, to look around.
- Long press is disabled on the globe (no context menu or callout).

## Decisions

- **One mesh + state texture** instead of per-country objects: highlights are cheap, hover never rebuilds geometry.
- **Build off the main thread and cache it:** loading is the slowest part on phones.
- **Draw on demand:** saves battery.

## Never change

- The settings key `globechan:settings`: players would lose their settings.
