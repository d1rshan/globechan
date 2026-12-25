# Adding a country to explore

What to do when the author says "add usa in explore" (or "for explore", "to explore mode"…). How explore works, and the file conventions, are in [explore.md](explore.md); this is the process.

**Run it start to finish without stopping to ask.** Make the call and list it in the PR. Asking for a country is the author's OK to use the subagents below, push the country's branch and `ui-proof` files, and open the PR. It is never an OK to merge, release or push to `master`.

## Ground rules

- **A country only adds things:** its folder in `src/explore/countries/`, and models or rides in `kit/` that other countries will reuse. If it seems to need an engine change, work around it and say so in the PR.
- **One landmass:** the engine has one coastline per country. Use the mainland (USA: no Alaska or Hawaii) or the main island (Japan: Honshu), and pick only exhibits that are on it.
- **India is the bar** for detail, density and tone.
- **Already there?** Improve it instead of starting over. Never rename its exhibit `id`s.

## Who does what

| Step | Who | Hands back |
| --- | --- | --- |
| 1. Set up | Main agent | Branch `explore-<slug>` from an up-to-date `master`, and the country's folder |
| 2. Research | 1 subagent | The brief |
| 3. Models | 2–3 subagents at once | One file per model, and a short report |
| 4. Build the world | Main agent | `world.ts`, tests passing |
| 5. Check | 1 fresh subagent | A list of problems, worst first |
| 6. Fix, finish | Main agent | The PR |

Subagents start with no context: give each the links to this doc and explore.md, its part of the brief, the files it owns, and what to hand back. They share one checkout and dev server, each in its own browser tab. They never commit, and never edit another's files. Screenshots stay with the subagent that took them; only a short report comes back.

## 1. Set up

Make `src/explore/countries/<slug>/` (the folder is named after the slug) with a copy of India's `own.ts` and a small `world.ts` that is valid but empty: id, slug, tagline, a rough coast, ground and spawn, and empty lists. The previewer and the tests only know a country once it has both, so the model subagents need them first.

## 2. Research

The brief is the only check on the facts, so it has to be solid. It lives in the scratchpad, not the repo, and has:

- **12 exhibits:** a mix of places, food, people, nature and culture (at least one of each), spread over the map, and what people from there would be proud of, not only what tourists know.
- **For each exhibit:** `id`, kind, title, place, latitude and longitude, the story, source, photo, and how to model it: its shape, 3–5 features that make it recognisable, its real size, and links to photos from several sides.
- **The land:** coast points, patches of terrain, rivers and mountains worth showing, main roads, trees and plants for each part.
- **A ride** people really use there.
- **Models:** which kit ones to reuse (see them at `/explore/preview/`) and which to draw.
- **Anything sensitive:** borders, disputed history, religion, living people.

**Facts**

- Open and read the source page itself. A search result's summary is not a source.
- Every claim in a story is on the page it links to. Prefer official, museum, encyclopedia and UNESCO pages.
- Where sources disagree, leave the detail out. Avoid "first", "biggest" and "oldest" unless a strong source says so.
- Avoid facts that go out of date; when one is worth it, give its year.
- People are historical figures: no living people, no current politicians.
- Stories follow [explore.md](explore.md): short, friendly, for someone who knows nothing about it.

## Photos

Every exhibit has one real photo, shown on its story card, so players see the real thing after finding the little one.

- **Licence:** public domain, CC0, CC BY or CC BY-SA only, from Wikimedia Commons. Read the licence on the file's own page. No fair use, "free for personal use", GODL-India or unclear ones, and no agency's or company's picture that someone else uploaded as their own. If none exists, leave the photo out and say so in the PR.
- **Pick:** the subject is clear at phone size, in daylight, landscape if possible, with no watermark and no recognisable bystanders up close. Food as it's really served; a person in a well-known portrait. It must show the same thing the story and the model do.
- **Linked, never hosted:** the card loads the picture from Wikimedia. Don't download one or put one in the repo; look at candidates in the browser.
- **Size:** Wikimedia only serves other sites [certain widths](https://www.mediawiki.org/wiki/Common_thumbnail_sizes). Use 960 px, or 500 px for an upright picture. Never the original: it can be many megabytes.
- **Get it from the API**, don't put the link together yourself: `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=960&titles=File:…`. Send a plain User-Agent with no name, email or project in it, and go slowly: it answers 429 when rushed, and its search is often busy (categories and Wikipedia articles list files too).
- **Data:** the exhibit's `photo`:
  - `src`: the API's `thumburl`, without its `?utm_…` part. It's on `thumb.wikimedia.org`; `upload.wikimedia.org` works too.
  - `width`, `height`: its `thumbwidth` and `thumbheight`.
  - `alt`: what it shows. Say so if it's a model or a replica.
  - `author`, `licence` (name and link): from `extmetadata`, checked on the file's page. Some authors say there how they want to be credited; the card adds "via Wikimedia Commons".
  - `source`: the file's page (`descriptionurl`).
- **Licence names:** `Public domain`, `CC0`, `CC BY 4.0`, `CC BY-SA 3.0 DE`…: with the version, linking to that licence on creativecommons.org. Public domain can link to any page that explains it.
- **The tests** check the data, the host, the width and the licence, but never the network: open every card to see that its photo loads. How the card shows it is in [explore.md](explore.md).

## 3. Models

Split the models so each subagent has 3–5, with the centrepiece counting double. For every model:

1. Look at the real photos from several sides. Write down what makes it recognisable from a distance.
2. Draw it with the `Builder`, in the kit's palette: chunky, rounded, simple. Exaggerate the features that matter and drop the rest.
3. Open it in the previewer, look at every angle next to the photos, and fix it. **At least three rounds for a landmark, two for the rest.**

Done means: recognisable without its name, no gaps, floating or flickering parts, looks right from behind and above, a sensible size next to the traveller, a solid that matches its shape, and under about 15,000 triangles (4,000 for anything placed many times).

- **Where it goes:** the country's `models/` or `rides/`. Only if other countries will really use it: `kit/props/` for a model, `kit/movers/` for a ride. Nothing is found anywhere else, subfolders included.
- **A new ride needs a `voice`**, or it's silent. A country can also set its own `music` ([explore.md](explore.md)).
- Pick a name the kit doesn't have, and open the preview with `&country=<slug>`.
- **Write each file whole.** A half-written one can break the previewer and the tests for the others. An import error in someone else's file: wait a minute and retry, don't fix it.
- People use `statue()`: told apart by dress, hair and what they hold. Real, often revered people: warm and dignified, never a caricature.
- After each round, write down the three worst things you see, and fix those next. "Correct" isn't the bar: each model should be good enough for a sticker.

## 4. Build the world

- Place landmarks where they really are, nudged apart where it's crowded, with 15–30 units between exhibits. Face them towards the road.
- Start the player looking at the centrepiece, with a ride beside them. Put another ride or two far from the start.
- Every part of the map has its own look, and there's something in sight from everywhere.
- Roads pass every exhibit. Nothing tall stands between a landmark's front and a player walking up to it, or right in front of a parked ride.
- Compose the first view like a picture: a path, trees to frame it, the centrepiece whole, sky above.
- Small scenes that tell something (a market corner, an animal by the road) beat things strewn evenly.
- Run the tests as you go: they catch exhibits you can't reach and worlds that are too heavy.

## 5. Check

One fresh subagent plays it, on a phone size (390 px) and desktop. It fixes nothing. It looks at:

- every exhibit from where a player walks up to it, and its card: the text fits, and the photo loads, matches the exhibit and has its credit
- the model next to its photo: would you know what it is?
- every ride, the coast, tight spots, and the view from the start and from each corner of the map
- the console, and the list of things to find

It isn't a second round of research: it flags a story only if something looks plainly wrong.

## 6. Fix and finish

Fix what it found and have the same subagent look again, **up to three rounds**. What's left goes in the PR.

Then `test`, `check` and `build` pass, and open the PR (label `feat`, conventions in [CLAUDE.md](../CLAUDE.md)) with:

- **A few screenshots**, just enough to show it works: the start and one open card on a phone, and one wide view of the country on desktop. No recording, and no picture of every exhibit.
- **What's in it:** the exhibits, the ride, new kit models.
- **Choices to look at:** what was left out and why, anything sensitive, missing photos, and problems not fixed.

The author plays it and merges.
