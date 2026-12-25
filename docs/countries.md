# Countries and answer checking

The country data every mode uses, and how typed answers are checked: JetPunk/Sporcle style, exact match only, against curated accepted names.

**Files:** `scripts/build-data.mjs`, `src/data/countries.json`, `public/data/countries.topo.json`, `src/lib/countries.ts`, `src/lib/blitz.ts` (`regionOf`)

## Data (`bun run build:data`)

Built from Natural Earth 1:50m admin-0 countries (downloaded into `.cache/` if no path is given). Both outputs are committed.

- **`countries.topo.json`:** borders simplified with mapshaper (`-simplify 30% weighted keep-shapes`, quantization 1e5), about 200 KB. Loaded by the globe.
- **`countries.json`:** one entry per map feature (`CountryMeta`): `id` (ISO3), `iso2`, `name`, `aliases`, `continent`, `subregion`, `lat`/`lng` (label point), `areaKm2`, `small` (< 12,000 km²: gets an enlarged tap target), `inPool`, `tier`.
- **Pool (`inPool`):** the 193 UN members plus Vatican City and Palestine = 195. Everything else (Taiwan, Kosovo, Western Sahara, dependencies, Antarctica…) is drawn and tappable but never an answer.
- **Display names:** Natural Earth's long name, overridden in `DISPLAY_NAME` where players expect another (Czechia, Eswatini, South Korea, The Gambia…).
- **Tiers:** pool countries sorted by a familiarity score (`0.9·log pop + 0.8·log area + 0.6·log GDP` + a manual `FAMILIARITY` nudge): top 50 easy (1), next 70 medium (2), last 75 hard (3). Non-pool countries are tier 0.

## Regions (`regionOf`)

Natural Earth's continents, with two fixes to match what players expect:

- "Seven seas" island nations go by subregion: Seychelles, Mauritius → Africa; Maldives → Asia.
- Cyprus is in Europe.

Result: Europe 45, Asia 47, Africa 54, North America 23, South America 12, Oceania 14.

## Answer checking (`countries.ts`)

- **Normalising** (`normalizeName`, same as build-data): strip accents, lowercase, drop `.` `'` `’`, `&` → "and", any other non-alphanumeric run → one space, trim. A leading "the" is optional (`answerKey`).
- **Accepted names:** the display name + `aliases` from countries.json (Natural Earth's name fields, plus build-data's `EXTRA_ALIASES`) + `EXTRA_ALIASES` in countries.ts (for gaps, without regenerating data).
- **`buildIndex`** maps every name, with and without "the", to its country, and **throws if one name belongs to two countries**. A test checks it.
- **Ambiguous names are rejected:** "korea", "congo", "dr" (`AMBIGUOUS`), even if the data lists them.
- **`checkAnswer(input)`** returns:
  - `country`: an accepted name of a pool country.
  - `other`: a real place that is never an answer (Greenland, Puerto Rico…). Treated like unknown: the input just shakes.
  - `none`.

## Decisions

- **No fuzzy matching:** no typo correction and no completing partial names. This is deliberate; don't add it back.
- **Aliases are real alternative names and abbreviations only** ("czech", "ksa", "viet nam"), never misspellings.
- **Unknown names never cost a try** (daily) or anything (blitz).
- **One alias, one country**, enforced at load time.

## Never change

- **Regenerating `countries.json` / `countries.topo.json`** can change tiers, and with them every daily puzzle. Only regenerate deliberately. Adding aliases (in countries.ts) is safe.
- **Regions** (`regionOf`): blitz leaderboard scores depend on them.

## Study guide

`/countries/` renders the six regional lists from `QUIZZES`, the passport flag sprite and the Learn clues in `hints.json`. Every answer is in the initial HTML. Native disclosure controls work without JavaScript, and a button hides or reveals a whole region when scripts are available.
