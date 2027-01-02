# Design

Soft pastel, clean, slightly 3D: chunky white cards and buttons with a thicker bottom edge. Friendly but **not girly**: no pink, no hearts.

**Files:** `src/styles/global.css` (tokens, header, buttons, reading pages), `src/components/GameShell.astro` (shared game CSS), `src/lib/icons.ts`, `src/lib/sound.ts`

## Colours

| Token                | Value                                       |
| -------------------- | ------------------------------------------- |
| Background           | off-white `#f7f5ef`                         |
| Ink                  | `#34405a`                                   |
| Primary              | teal `#3fbfae`                              |
| Secondary            | periwinkle `#7f93ff`                        |
| Highlighted country  | tangerine `#ff9a3d`                         |
| Land                 | soft mint / sage / lavender / sand pastels  |

Globe state colours are in [globe.md](globe.md). Each quiz region has its own colour pair (`REGION_COLORS` in icons.ts).

## Type and copy

- **Fonts:** Fredoka (headings), Nunito (body), self-hosted via `@fontsource-variable`.
- **Copy:** short and friendly. No filler hints, no explanations in dialogs.

## Layout (mobile first: most players are on phones)

- **Same elements on every screen size;** desktop is just roomier. The breakpoint is 900 px.
- **The answer card** sits at the bottom on phones and on the left on desktop. Its top row is the status bar (learn timer and passport count / round pips / quiz clock, score).
- **The whole globe always fits** above the card when zoomed out. Phones can fold the card to its status bar with the handle.
- **Keyboard:** the page follows `visualViewport` (iOS too). While typing, the header slides away and the globe tools hide. Name rounds focus the input inside the tap that starts them, so the keyboard opens at once. Daily and timed quiz buttons never take focus from a click or tap (no leftover focus ring, the keyboard stays up); Enter presses the card's main button (`data-enter`), via `gameButtons` in `src/scripts/ui.ts`.
- **Header:** logo, Home / Daily / Learn / Explore / Leaderboard tabs, account button. The wordmark goes at 900 px and under, the tab names on phones: logo, icon tabs truly centred, account. Five tabs only just fit a 320 px phone; a sixth would not. A tab stays lit on the pages inside it (Home in a game, Explore in a country). Profile, Friends and Admin (owners and admins only) live in the account menu, not the tabs, and those pages (like the reading pages) drop the tabs and keep the full wordmark (`tabs={false}`).
- **Home:** Home stays active on the catalogue and individual game pages. Add modes to `src/lib/games.ts` for a responsive grid. Mode cards show the artwork, title, description and Play action. Daily, Learn, and Explore have separate shortcuts above the grid, alongside the 3D globe mascot (a lightweight transparent WebP with a gentle floating animation and a one-time hop on hover; stays still for reduced motion). Those shortcuts show status hints on desktop and use compact icon-and-label buttons on narrow screens. Use the shared `.wordmark` and `.btn` styles, with pastel tints on white cards.
- **Card pages** (leaderboard, profile, friends, admin) share the pieces in global.css: `.page`, `.page-head`, `.box` cards, `.seg` toggles, `.search` fields, quiz chips, `.tiles`, `.people` rows, `.empty` states, `.btn.small`.
- **Footer:** `src/components/SiteFooter.astro` uses a playful soft mint wave divider above two rows: brand and a compact GitHub icon button and a larger labelled Buy Me a Coffee button (icon-only on phones), then reading links with icons and author credit. On phones the reading links use two aligned columns and the credit sits last. The coffee cup and yellow are based on the Buy Me a Coffee brand style; both action links have accessible labels and titles. The credit heart is a shaded pastel inline SVG. Full-viewport game pages hide the footer.
- **Quiz chips** (leaderboard, profile) show only the region's silhouette; the chosen one opens out to show its name. On phones the closed chips share the row, so all seven fit without scrolling, and a two-word name wraps.
- **Loading:** each card page shows a skeleton shaped like its content (`src/scripts/skeleton.ts`): grey shapes under one shimmer, faded in after a beat so fast loads don't flash.
- **Charts** are hand-written SVG (`src/scripts/charts.ts`), sharing one frame (light gridlines, a few labelled values): daily bars in the share-square colours with a lilac average line; timed runs as a line with a soft area fill in the region colour, a dashed best-so-far line and filled dots on new bests, on a y-axis fitted to the data. Details go in a card under the chart; taps snap to the nearest mark. The learn chart has teal minute bars with an indigo unlocked line.
- **Phones have no zoom buttons:** pinch to zoom; reset and sound are in the settings popover.
- **Inputs ≥ 16 px** (stops iOS zooming). **Tap targets ≥ 40 px.**
- **No page zoom or long-press selection** on the game.

## Learn and the passport

- **Levels** are coloured on a bar (`.lv-*` in global.css): Learning coral, Shaky yellow, Known teal, Mastered gold.
- **Flags** are flag-icons SVGs in a rounded card with a soft shadow. Not yet unlocked: greyed and faded. Stamped cards get a stamp badge, gold ones a gold rim.
- **Big moments** (unlocked, stamped, gold) are a flag card in the middle of the globe's space, not a toast: a springy pop, the hit (colour in / stamp thump), pastel confetti, then it flies into the passport button. Level ups stay small: a chip on the card. A new country's card has an orange _New country_ badge.
- **Pastel confetti** (`PASTEL` in ui.ts: the palette's tints) for learn; the games keep the brighter set.

## Motion

- Animate only `transform` and `opacity` (Web Animations or CSS), never sizes or positions: no layout per frame. Bars fill with a transform.
- No `backdrop-filter` or CSS `filter` on things over the live globe or repeated many times.
- Springy entrances (`--spring`), quick exits. Moments and chips never hold up play: they go on a tap or the next round.
- `prefers-reduced-motion`: fades only, no confetti.

## Icons

Line icons and region silhouettes are SVG strings from `src/lib/icons.ts`. **Use these, not emoji.** Emoji only where they are the content (the share text's squares).

Region silhouettes (`regionIcon`) are drawn from the real map by `scripts/build-icons.mjs` into `src/data/region-icons.json`. World is the land on one face of the globe (orthographic, clipped to a disc), with the sea drawn behind it by `regionIcon`.

## Sound (`sound.ts`)

All synthesized with Web Audio; there are no audio files. Mute is saved in `globechan:muted` and toggled from the globe tools.

| Effect           | When                                                 |
| ---------------- | ---------------------------------------------------- |
| `tap`            | Any button press in the card                         |
| `swoosh`         | A round or menu flies in                             |
| `pin`            | Tap on the globe in a find round                     |
| `hm`             | Unknown name / repeat guess                          |
| `wrong`          | Wrong guess                                          |
| `correct`, `close`, `miss` | Round results                              |
| `ding(combo)`    | Name It and Find It answer; climbs a scale with the combo          |
| `nope`           | Already named, outside the quiz or a wrong tap              |
| `count`, `go`    | Name It and Find It countdown: three beeps on one note, then a higher, longer Go |
| `correct(streak)` | Learn: the right-answer arpeggio, a pentatonic step higher per right answer in a row (up to six) |
| `levelUp`        | Learn: a skill goes up a level (a glide into two bells) |
| `swell`          | Learn: a big moment's card pops in (the build-up)    |
| `unlock`, `stamp`, `gold` | Learn's big moments, at the hit: a soft pop and a rising sparkle; a papery thump (filtered noise) and a warm chord; the thump, a two-octave shimmer and a wobbly held chord |
| `collect`        | Learn: a moment's card lands in the passport button  |
| `near`           | Explore: something new comes in reach, once each     |
| `cardOpen`, `cardClose` | Explore: a story already found opens; a card or the list closes |
| `allFound`       | Explore: the last thing in a country is found        |
| `tick`           | Name It and Find It last 10 s                        |
| `fanfare`        | Results                                              |

Explore's worlds have sounds that go on (feet, engines, wind, birds, music), made in `src/explore/engine/sounds/` and played through `soundOutput()`: same mute, same volume. How they work, and the table to mix them: [explore.md](explore.md#sound). New sounds stay soft: what goes on or repeats peaks below `correct`, the big moments below `fanfare`, hardly anything above 4 kHz, no clicks at the ends.

## Social image

Link preview cards (1200×630), drawn by `bun run build:og` from SVGs in `scripts/og/`, with the wordmark, a short tagline and a picture of the site or page. The game cards include a status row and a teal button. The homepage and Explore catalogue cards share the brand-first layout: the logo and wordmark, a short tagline, and the 3D mascot (the traveller for Explore). Cards show no real player. The leaderboard and profile cards also show no players, numbers or game mode at all, so they fit every mode to come.

| Card                   | From          | Used by                          |
| ---------------------- | ------------- | -------------------------------- |
| `public/og-home.png` | `og-brand.svg`, `mascot.png` (the globe character’s face and sprout), `public/favicon.svg` | Homepage |
| `public/og.png`        | `og.svg`      | Daily                            |
| `public/og-learn.png`  | `og.svg`      | Learn and default preview        |
| `public/og-{name,find}-it.png`  | `og-quiz.svg`| Name It and Find It     |
| `public/og-neighbours.png` | `og.svg` | Neighbours with France highlighted and two discoveries |
| `public/og-flag-it.png` | `og-brand.svg`, `flag-it.png` | Flag It with the sprout mascot and a teal pennant |
| `public/og-leaderboard.png` | `og-leaderboard.svg` | Leaderboard (an empty podium under a trophy) |
| `public/og-explore.png` | `og-brand.svg`, `traveller.png`, `public/favicon.svg` | Explore catalogue and fallback for future worlds without art |
| `public/og-explore-<country>.png` | `og-explore-country.svg`, country island art | India, USA, Japan, France, and China |
| `public/og-profile.png` | `og-profile.svg` | Every profile (a player card: a big avatar, icon tiles, a rising line) |

Flag It uses a live articulated traveller holding a cloth mesh and one input. The hoist follows the mitten and only the free edge flutters at full amplitude. Keep the flag legible with the phone keyboard raised. The catalogue uses a lilac swallowtail pennant with a gold question mark (`public/flag-it.svg`) with the same white outline, soft shadow and sparkles as the other game cards. `node scripts/build-flag-art.mjs` uses the Explore traveller model to render share art only. Use the same optional Playwright and Chromium setup as the traveller tool, then run `bun run build:og`.

**Adding a route?** If people would share it, it needs all of these in the same change:

- **A card of its own:** an SVG in `scripts/og/`, its entry in `CARDS` (`scripts/build-og.mjs`) and in `OG_CARDS` (with alt text), and a row above. Look at it at full size and at 300 px wide, as chats show it. Commit only the cards you changed: the script redraws them all.
- **A title and description** that make sense in a chat, to someone who has never seen the site.

Explore country cards share one SVG template. Edit the island arrangement in `scripts/og/countries/scene.ts`, then run `node scripts/build-explore-art.mjs` with the same optional Playwright and Chromium setup as the traveller tool. It bakes the WebP art from the game assets. `src/lib/explore-og.json` supplies each country’s card label and image alt text. Rebuild the cards with `bun run build:og`. India uses its existing `public/explore-india.webp`.

Private and utility pages (settings, friends, admin, about) keep the default card.

A page picks one with `Base`'s `og` prop (`OG_CARDS` in `src/lib/og.ts`). Profiles also get the player's own title and description ([profiles.md](profiles.md#link-previews)). `public/apple-touch-icon.png` is made by the same script.

## Never change

- The mute key `globechan:muted`.
