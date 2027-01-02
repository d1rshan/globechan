# Explore

A little 3D world per country to walk and ride around, with its places, food, people and nature to find. Pages: `/explore/` (the list, with its own tab) and `/explore/<country>/`. Playable worlds are India, the contiguous USA, Honshu in Japan, mainland France, and mainland China.

**Files:** `src/explore/` (below), `src/components/ExploreGame.astro` + `src/scripts/explore-game.ts` (page and cards), `src/scripts/exhibit-card.ts`, `src/lib/explore-storage.ts`, `src/pages/explore/`, `tests/explore*.test.ts`

## The list

`/explore/` (`src/pages/explore/index.astro`) has every country with a world, big and playable, and under them "Coming soon": grey flags with names, nothing to press. Those are the ids in `src/explore/coming-soon.ts`, in that order. A country that gets a world leaves it by itself. The page loads no three.js, and the flags come from the passport's grey sheet ([learn.md](learn.md#performance)).

The Explore index header shows the traveller in its scarf and backpack, with a little head tilt and blink baked into a WebP from the real Explore model. It hops once on hover, and reduced motion gets a still. Both assets can be regenerated with `node scripts/build-traveller.mjs` (optional local Playwright, Chromium and FFmpeg with libwebp; set `PLAYWRIGHT_MODULE` or `CHROMIUM` for custom installations). India’s [social card](design.md#social-image) shows the traveller with India’s Taj Mahal, Hawa Mahal, peacock and elephant, rendered from the Explore models. The index has a country-neutral card. Each playable country has a dedicated [share card](design.md#social-image) with a miniature scene made from its game assets. Each country route’s preview title and description use its own name and `tagline`.

## How it's split

| Path | Role |
| --- | --- |
| `types.ts` | `CountryWorld`: what a country's data can say |
| `countries/<slug>/world.ts` | A country's data: coast, ground, exhibits, rides, props, scatter. No three.js |
| `countries/<slug>/models/`, `rides/`, `own.ts` | Models and rides only that country has, one file each, and what finds them (optional) |
| `countries/index.ts` | Finds every country folder; loads one on demand |
| `kit/` | Shared by all: `builder.ts` (shapes), `palette.ts`, `props/` (trees, houses, a tiger…), `movers/` (rides), `traveller.ts`, `parts/` (pieces models share: a stall, a wheel, statues), `registry.ts` (finds the files) |
| `engine/` | Runs any world, knows no country: `world.ts` (scene, loop), `layout.ts` (placing, solids), `movement.ts`, `mover.ts` (animation), `camera.ts`, `controls.ts`, `effects.ts` (dust, sparkles), `pins.ts`, `setting.ts` (sky, land, sea) with `ground.ts` (painted land, minimap), `water.ts`, `horizon.ts`, `atmosphere.ts` (regional blending), and `weather.ts` (authored effects) |
| `engine/sounds.ts`, `sounds/` | What a world [sounds like](#sound) |
| `engine/light.ts` | The light, shadows, haze and model material, shared by the worlds and the previewer |
| `preview/` | The model [previewer](#previewer), dev only: `integration.mjs` (route, build guard), `Preview.astro` + `preview.ts` (page), `stage.ts` (drawing), `catalogue.ts` (what there is) |

## Adding a country

1. Make `countries/<slug>/world.ts` with a default-exported `CountryWorld`; the folder has the same name as its `slug`. The list, page and tests pick the folder up.
2. `projection(lat, lng, units)` turns real latitudes and longitudes into positions. The coast is a loose drawing of the landmass. Measure its smoothed playable area against a reference world as described in the [country playbook](explore-countries.md#4-build-the-world).
3. Use the kit's models by name. Draw what's missing in the country's own `models/` and `rides/`, with a copy of India's `own.ts`; once a second country wants one, move its file to `kit/props/` (a model) or `kit/movers/` (a ride).
4. Run the tests: they check that every file is found and every name exists, every exhibit can be walked to and seen from its front, every ride has room to drive off, and the world is light enough.

**An exhibit's approach** (`APPROACH` in `engine/layout.ts`) is the ground in front of it, the way its `facing` points: 9 wide, up to 24 from its middle. Scattered things keep out of it by themselves unless they're low; a test fails for anything over 2.5 tall placed by hand in the first 18.

**Models and rides:** one file each, found by itself: no list to edit. The default export is a `Model` (a `Mover` for a ride), named after its file: `kit/props/tiger.ts` is `tiger`. A file can hold variants instead, by full name: `export default { tree: …, 'tree-deep': … }`. A name used twice, in a folder or by a country and the kit, throws, and so does a ride among the models or a model among the rides.

They are found only in `kit/props/` and a country's `models/` (models), and `kit/movers/` and a country's `rides/` (rides), not in subfolders. Pieces that several models share go in `kit/parts/`. A test fails for a file anywhere else.

**Exhibits:** two or three short sentences (≤ 260 characters) and a source that says so. Where sources disagree, leave the number out. People are historical figures, shown as painted figurines on a plinth (`statue()`), told apart by dress, hair and what they hold.

**Photos:** an exhibit's optional `photo` puts a real picture and its credit at the top of the card. It loads straight from Wikimedia Commons; we host none. Which photos, and what the data says, are in [explore-countries.md](explore-countries.md#card-photos).

- **Shape:** the data has the image's size, so its space is kept while it loads. Wide photos fill the card; upright ones are shown whole, on a band of the kind's colour.
- **Loading:** only when its card, or its found row in the list, is opened. A photo that can't load goes, credit included. China requests licensed thumbnails for named Commons files on demand and keeps the file link if the thumbnail or its credit is unavailable.
- **Privacy:** loading one shows Wikimedia the player's IP address (the about page says so), but not the page they're on (`referrerpolicy="no-referrer"`).
- **On phones** a card with a photo can be taller, and its button stays in sight while the story scrolls.

## Playing

- Each country's world opens with a centered Start exploring button. On desktop it sits in a compact card with keys and actions in two left-aligned columns.
- **Move:** WASD / arrows, or the thumb stick on touch screens. Shift (or a full push of the stick) runs; Space, or its button, hops. On a ride, Space is the horn, and S brakes, then backs up.
- **Look:** the mouse is captured while you play and turns the camera; cards and Esc free it, a click takes it back. Where a browser never allows that, moving the mouse still turns the camera, as far as the edge of the screen. Touch drags to look. Wheel or pinch to zoom.
- **Action button (E):** opens the exhibit in reach, gets on a ride, or hops off. An exhibit already found gives way to a ride. On touch screens the action is centred above the thumb controls, or between them on a wide screen. The stick sits low on the left, the hop/horn on the right, and the sound toggle beside the country’s progress.
- **Pins** float over exhibits: tangerine to find, green once found; far ones are drawn bigger. The minimap shows the same dots.
- **Movement is one function** (`step`) for walking and every ride; they differ only in `Handling` (speed, turn, grip…). How each one is animated is its own `pose` (`kit/mover.ts`), on top of simple rolling wheels and swinging legs. Solids push out, and the coast can't be crossed.
- **Against something:** a mover slides along it, or turns on the spot; a ride wedged in a corner backs out by itself when steered elsewhere. A ride only backs up when pulled back; pushed towards what's behind it, it comes round.
- **Feet** are placed with `footfall` (`kit/parts/gait.ts`): on the ground they stay put while the body goes over them, at any speed. A ride's parts `grip1` and `grip-1` are where the rider's hands go; `astride` puts a leg down each side.
- **Camera:** out of tall buildings quickly, and gently away from the leaves of trees (found from the models' shapes). It ignores low and thin things.
- If the 3D can't load, the list of things to find opens every story.

## Look

The globe's rules ([globe.md](globe.md), [design.md](design.md)): flat pastel sRGB colours, rounded chunky shapes, no textures or model files. The traveller is the logo's globe: a big head with the lands on it, on a small body (drawn in `kit/parts/globechan.ts`, moved in `kit/traveller.ts`). It's mostly seen from behind, so its back has the sprout, the scarf's tail, the backpack and the pinwheel. Left alone it turns round to wave, flies a toy plane or stretches; not with reduced motion. The island has a thick edge, like the cards.

## Atmosphere

`atmosphere` is optional country data. Each profile sets a base sky, fog distances, cloud height and spread, and sunlight. Circular regions blend their own values into the base as the player moves. The engine updates existing lights, fog, cloud meshes, and sky uniforms, with the same draw calls. India uses the shared defaults. The USA, Japan, France, and China use regional profiles. The smoothed playable area of mainland China is about 31,740 square world units, roughly 2.96 times India’s 10,721.

France also supplies `scenery` for fixed sun direction and themed horizon art. Its optional `weather` adds authored local snow, showers, rainbows, and petals. China adds local drizzle in its humid southern regions. Falling effects use fewer particles on phones and stop in reduced motion. The normal regional sky still follows the player's position with reduced motion enabled, while periodic cloud motion stays still. These are authored scenes.

## Sound

All made in code, like the site's ([design.md](design.md#sound-soundts)). `engine/sounds.ts` is told what happens (`update` every frame, `event` for a hop, bump, horn…) and decides how it sounds; `engine/sounds/` has the parts: `rig.ts` (channels, echo, notes that clean up after themselves), `steps.ts`, `engine.ts`, `hooves.ts`, `place.ts` (wind, sea, birds), `music.ts`. One-off moments (a card, something found) are in `sfx`.

- **Mixing:** `LEVELS` at the top of `engine/sounds.ts` has one number per channel: 1 is as made, 0.5 half, 0 off. Music, engine, wind and sea go down behind a card.
- **A ride picks its sound** with one line, `voice: 'engine'` or `voice: 'hooves'`: how it moves, gets started, stops and answers the horn. A ride without one is silent. A new voice is a file in `engine/sounds/`, a name in `Voice` (`kit/mover.ts`) and a line in `VOICES`.
- **A country picks its music** with `music: { scale, root, tempo }`: semitones above the root, the home note (MIDI, 60 is middle C) and beats a minute. The tune writes itself: a phrase, its answer, a long rest. Without it, a bright pentatonic. Keep the root on C if you can: the chimes for finding things are in C. India has the raga Hamsadhwani (Sa Re Ga Pa Ni). France uses `bar: 3` and `voice: 'accordion'` for its waltz.
- **Timing** is the audio clock's, never the frame's: steps are scheduled a little ahead, from `motion.phase`, for when each foot lands (every half turn).
- **Silence:** nothing plays before the first click. Muting, or hiding the tab, fades everything out and lets go of it all; it is made again afterwards.

## Previewer

Every model from all sides, in a world's own light, to compare with photos while drawing. Dev only (`bun run dev`).

- `/explore/preview/`: a picture of every model and ride. `?model=<name>` shows one on a single 1200×800 screen: six views, the traveller for scale, size, triangles and footprint. `&country=<slug>` looks in that country and the kit, on the country's land. A name the kit and a country share shows the error a world would throw; one that several countries have asks for `&country=`. `&ride=1` asks for a ride where a model has the same name.
- **Water:** a model that reaches below the sea with a broad bottom (a hull) is shown on water, with a bit of shore; a dune, sunk but round, on land. That is a guess from its shape: `&water=1` or `0` overrules it.
- **Options:** `&footprint=0` hides the solid outline (red). Rides: `&run=1` runs them on the spot, `&run=still` holds them mid-stride.
- **Screenshots:** wait for `data-ready="true"` on `<html>`: it comes after an error too, with the message on the page. A country whose files don't load is named on the grid and the rest still shows; a kit file that doesn't load stops everything.
- **Never ships:** `preview/integration.mjs` adds the route for `astro dev` only, and fails any build that reads a file in `preview/` or has an `/explore/preview/` page. So no country can have the slug `preview`.

## Performance

- One `InstancedMesh` per kind of model and 45-unit cell of the map, so what's behind the camera isn't drawn; low things (flowers, grass) are left out far away. In India that is about 120,000 triangles in a typical view.
- Tests cap a world’s placed models at 300,000 triangles and 60 kinds; India is about 280,000.
- The sea makes a coast-distance texture at startup. The nearest-point search skips full distance calculations when one axis already exceeds the best distance, so the texture and collision logic keep the same distances.
- Shadows are drawn once: nothing that casts one moves. Movers get a round blob.
- The loop stops while the tab is hidden. Touch devices get a smaller ground painting, shadow map and pixel ratio.

## Never change

- `globechan:explore`, a country's `id` and exhibit `id`s: players lose what they've found.
