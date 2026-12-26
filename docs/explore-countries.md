# Adding a country to explore

What to do when the author says "add usa in explore" (or "for explore", "to explore mode"…). How explore works, and the file conventions, are in [explore.md](explore.md); this is the process.

**Run it start to finish without stopping to ask.** Make the call and list it in the PR. Asking for a country is the author's OK to use the subagents below, push the country's branch and `ui-proof` files, and open the PR. It is never an OK to merge, release or push to `master`.

## Ground rules

- **A country only adds things:** its folder in `src/explore/countries/`, models or rides in `kit/` that other countries will reuse, and [what it taught us](#7-improve-this-playbook) here. If it seems to need an engine change, work around it and say so in the PR.
- **One landmass:** the engine has one coastline per country. Use the mainland (USA: no Alaska or Hawaii) or the main island (Japan: Honshu), and pick only exhibits that are on it.
- **India is the bar** for detail, density and tone: nothing should look worse than it, side by side. Spend the effort on what players see, not on checking the same thing twice.
- **Already there?** Improve it instead of starting over. Never rename its exhibit `id`s.

## Who does what

| Step | Who | Hands back |
| --- | --- | --- |
| 1. Set up | Main agent | Branch `explore-<slug>` from an up-to-date `master`, the country's folder, and the list of exhibits |
| 2. Research | 1 Sonnet | Stories, sources and photos, ready to paste |
| 3. Models | 2 Opus, 1–2 Sonnet, at once with step 2 | One file per model, and a short report |
| 4. Build the world | 1 fresh Opus, once the models are done | `world.ts`, tests passing, and a short report |
| 5. Check | 1 fresh Sonnet | What's broken, and the five weakest-looking things |
| 6. Redo and finish | Main agent, and whoever made the weak ones | The PR |
| 7. Improve this playbook | Main agent | A few edits here, in the same PR |

The main agent only orchestrates. Opus gets landmarks, animals, rides and plants seen in whole fields; Sonnet food, figurines and houses. No other subagents. They start with no context: give each only the sections it needs, its part of the brief, the files it owns, its triangle budget, and what to hand back, the weakest thing left included. They share one checkout and dev server, each in its own browser tab. They never commit, and never edit another's files. Only a short report comes back.

## 1. Set up

Make `src/explore/countries/<slug>/` (the folder is named after the slug) with a copy of India's `own.ts` and a small `world.ts` that is valid but empty: id, slug, tagline, a rough coast, ground and spawn, and empty lists. The list, "coming soon" and link previews need nothing else: they show the name and tagline, so that must read well alone. The previewer and the tests only know a country once it has both, so the model subagents need them first.

## 2. Research

The brief lives in the scratchpad, not the repo. The main agent writes the list and the models; research fills in the facts, their only check. It has:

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

- **Licence:** public domain, CC0, CC BY or CC BY-SA only, from Wikimedia Commons. Read the licence on the file's own page. No fair use, "free for personal use", GODL-India or unclear ones, and no agency's or company's picture that someone else uploaded as their own. If a good one doesn't turn up quickly, leave the photo out and say so in the PR.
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

1. Look at real photos from several sides, also when redrawing. Write down what makes it recognisable from a distance.
2. Draw it with the `Builder`, in the kit's palette: chunky, rounded, simple. Exaggerate the features that matter and drop the rest.
3. Open it in the previewer, look at every angle next to the photos, and fix it. **At least three rounds for a landmark, two for the rest.**

Done means: recognisable without its name, no gaps, floating or flickering parts, looks right from behind and above, a sensible size next to the traveller, a solid that matches its shape, and within its budget.

**Budget:** a world has 300,000 triangles and 60 kinds of model for everything. India's 12 exhibits take about 116,000: 19,000 for the Taj Mahal, 7,000–13,000 for most others. The rest is scenery, and what's placed many times is light: a tree or bush 250–500, a flower 150–200, a house 1,200–1,700. A ride has 8,000 of its own.

- **Where it goes:** the country's `models/` or `rides/`. Only if other countries will really use it: `kit/props/` for a model, `kit/movers/` for a ride. Nothing is found anywhere else, subfolders included.
- **A new ride needs a `voice`**, or it's silent. A country can also set its own `music` ([explore.md](explore.md)).
- Pick a name the kit doesn't have, and open the preview with `&country=<slug>`.
- **Write each file whole.** A half-written one can break the previewer and the tests for the others. An import error in someone else's file: wait and retry.
- People use `statue()`: told apart by dress, hair and what they hold. Real, often revered people: warm and dignified, never a caricature.
- After each round, fix the three worst things you see. "Correct" isn't the bar: each model should be good enough for a sticker.

### Making it look good

Think vinyl toys and Animal Crossing: cute, soft, chunky, full of little touches. Not realistic, not plain low-poly.

- **Silhouette first:** it should read from 30 units away. Exaggerate the one or two features that make it what it is.
- **Big shapes, then medium, then a few small details** in clusters, not spread evenly.
- **Colour:** a few tones of one colour (lighter tops, warmer or darker undersides) and one accent. Yellow-greens turn olive in the shade.
- **Round what catches light.** No bare spikes, sticks or plain balls: give things thickness, taper, overlap and tilt.
- **No blank sides:** big plain walls and house backs looked weakest in India. Windows, a vine, washing or a back door fix them.
- **Food** is easily mistaken for something else: show its texture and what's inside, cut or open (India's dosa was a baguette until its filling showed).
- **A mountain** is a wall of slope up close: keep its peak in view from where the player stands. The kit's is only scenery.
- **Animals** do something: look at you, lie down, have a young one by them.
- **Reuse** `kit/parts/` (arches, domes, roofs, stalls, flags, hulls, food, statues) and open the India model closest to yours before starting.

## 4. Build the world

Its subagent gets the brief and the list of models, and owns `world.ts`. It builds the map, then twice: goes along every road at the player's height, writes down the three worst views, and fixes them. A model that needs changing goes in its report.

- Place landmarks where they really are, nudged apart where it's crowded, with 15–30 units between exhibits. Face them towards the road.
- Start the player looking at the centrepiece, with a ride beside them. Put another ride or two far from the start.
- The country has its own sky, weather and sounds (`air`, `weather`, `ambience`, `music`), and every part its own look, with something always in sight.
- Roads pass every exhibit. Nothing tall stands between a landmark's front and a player walking up to it, or right in front of a parked ride.
- Compose the first view like a picture: a path, trees to frame it, the centrepiece whole, sky above.
- Small scenes beat things strewn evenly.
- Look at it from the player's height, at the start, on every road and on a phone.
- Gates and flag strings are tall enough for the camera to pass under. Pools and lamps leave a ride a wide way past: drive it at full speed.
- Run the tests as you go.

## 5. Check

One fresh subagent plays it once, on a phone size (390 px) and desktop, with India open to compare. It fixes nothing. It looks at:

- every exhibit from where a player walks up to it, and its card: the text fits, and the photo loads, matches the exhibit and has its credit
- the model next to its photo: would you know what it is?
- every ride, the coast, tight spots, and the view from the start and from each corner of the map
- the console, and the list of things to find

It hands back two lists: **what's broken**, and **the five weakest-looking things** next to India (models, views or empty parts of the map), worst first, each with what would make it better.

It flags a story only if something looks plainly wrong.

## 6. Redo and finish

1. Fix everything that's broken.
2. Redo the five weakest, once: a redraw, not a tweak. Each goes back to the subagent that made it, as it still knows it: models to whoever drew them, views and empty parts to the one that built the map.
3. Whoever fixed it looks again. What's still weak goes in the PR.

Then `test`, `check` and `build` pass, and open the PR (label `feat`, conventions in [CLAUDE.md](../CLAUDE.md)). **Its title is `explore <country>`**, with the slug: `explore usa`. Players read it in the changelog. Later changes to a country: `explore usa: new golden gate bridge`, labelled `impr` or `fix`. The body has:

- **A few screenshots**, just enough to show it works: the start and one open card on a phone, and one wide view of the country on desktop. No recording, and no picture of every exhibit.
- **What's in it:** the exhibits, the ride, new kit models.
- **Choices to look at:** what was left out and why, anything sensitive, missing photos, and what still looks weaker than India.
- **Not checked:** say so plainly. New sounds need someone to listen to them.

Codex reviews the PR by itself, and that is the code review: check each comment against the code, and fix the real ones with a test.

The author plays it and merges. When they name something weak, redo only that, and see step 7.

## 7. Improve this playbook

Every country should make the next one better or cheaper. Before opening the PR, and again when the author has played it, look back: what came out weak, what had to be redone, what took a lot of tokens and changed nothing? Then edit this doc in the country's PR.

- **Only what happened in this run,** never a guess. What the author says counts most.
- **At most three edits.** Sharpen, replace or delete a line before adding one. The doc stays under 2,600 words: at the limit, something goes for each thing that comes in.
- **Write it for any country,** not about this one.
- **Cut what doesn't earn its place:** a check that found nothing in two countries running gets smaller or goes.
- **Ask first** (propose it in the PR, don't edit) to add or drop a step or a subagent, change the number of rounds, or touch the ground rules, facts, licences or budget.
- **List the edits in the PR** with the reason for each, and add a row here. Tokens are the subagents' total, if known.

| Country | Subagents | Tokens | Weakest, and what the author said | Changed here |
| --- | --- | --- | --- | --- |
| India | Before this playbook, two full rounds | – | Dosa, house backs, empty meadows, blocked views. "Awesome, I like it" | The design tips, the budget, one redo instead of a second round |
| France | 7, four again for the redo | About 1.6 million | Mont Blanc, lavender, Roquefort. Author: the playbook overdoes it; the sky must feel French | Who gets which model, research beside the models, no second check |
