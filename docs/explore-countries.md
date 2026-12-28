# Adding a country to Explore

Follow this from setup to PR. [Explore](explore.md) describes the engine and file conventions. A request to add a country authorizes the roles below, pushing its branch and `ui-proof` screenshots, and opening the PR. Merging, releasing, or pushing to `master` requires separate authorization.

## Ground rules

- Add the country's folder under `src/explore/countries/`. Share kit pieces when another country can use them. Reuse the optional atmosphere engine and keep existing defaults for countries without profiles. Flag any engine feature the country still needs. Keep shared engine work compatible across parallel country branches, with each country's data in its own folder.
- The engine takes one coastline. Use the mainland or main island, and choose exhibits on it. Keep existing exhibit IDs when improving a country.
- India is the bar for density, legibility, and the chunky pastel look. Give the country its own recognizable geography, atmosphere, and scenes.

## Roles

| Step | Owner | Handback |
| --- | --- | --- |
| Set up | Lead | Branch, starter world, exhibit shortlist |
| Research | One researcher | Verified brief and photo metadata |
| Models | Two or three artists in parallel | Models, budget, preview notes |
| World | One layout owner | Roads, scenery, atmosphere, gameplay checks |
| Check | One fresh checker | Breakage and five weakest views or models |
| Redo and finish | Owners, checker, lead | Focused fixes, proof, PR |

Use the cheapest capable model for the task. A lightweight tier such as Luna can handle routine mechanical checks. A visual tier such as Terra can handle browser comparisons. Use a general tier such as Sol for most research and implementation. Reserve a higher tier such as Astra for hard likenesses, complex rides, or world composition that needs it. Choose effort by difficulty.

Start each role with only its relevant spec, references, file ownership, budget, and expected handback. Use one checkout and dev server with separate browser sessions. Owners write complete files and stay in their scope. Run research and modeling in parallel once the exhibit identities and visual references are settled. Layout can plan roads and scale while models finish. Give the lead short findings and scratch paths instead of forwarding every screenshot. Use the existing checks and one independent visual checker.

## 1. Set up

Start `explore-<slug>` from up-to-date `master`. Add the country's `own.ts` from India and a valid `world.ts` with a rough outline, spawn, ground and empty lists. Use a tagline that reads well in the catalogue and link preview. Confirm the folder loads before the artists start.

## 2. Research

Keep the brief in scratch. Choose 12 exhibits across places, food, people, nature, and culture, with at least one of each. Spread them geographically. Include a ride people actually use, terrain, rivers, routes, vegetation, climate, and any sensitive borders, sacred sites, or disputed history.

For each exhibit give the ID, kind, title, coordinates, place, story, source, photo, real dimensions, and 3–5 recognizable features with references from several angles. Identify kit reuse. Read the source itself and support every story claim there. Prefer official, museum, encyclopedia, and UNESCO sources. Omit disputed facts and unnecessary superlatives. Give a year for facts that can change. Use historical figures and write short, friendly stories.

### Card photos

Use a real Wikimedia Commons photo that matches the model and story and reads at phone size. Food should look as served. Credit historical portraits and label replicas as such. Pick a clear crop without watermarks or identifiable bystanders up close.

- Use public domain, CC0, CC BY, or CC BY-SA. Read the file's own licence and credit instructions, and check that the uploader can grant those rights. Skip unclear licensing. Distinguish the licence of the photograph from the status of its subject. Use the photographer's requested name when specified. If no suitable file turns up, record the omission.
- Link the photo from Wikimedia. Use its published 960 px thumbnail, or 500 px for a portrait. Use Commons imageinfo with `prop=imageinfo`, `iiprop=url|size|extmetadata`, and `iiurlwidth=960` or `500`. Take the URL and dimensions from `thumburl`, `thumbwidth`, and `thumbheight`. Check the published thumbnail on its file page if the API is blocked. Throttle requests and honor rate limits. Keep the file page as `source`, use descriptive alt text and a versioned licence link. Drop tracking parameters.
- Open each card in the running world and check the actual image and credit. Tests validate metadata, while the browser checks delivery. If network policy blocks images, verify the file pages and thumbnails separately and disclose the fallback. Record any test-image checks as such.

## 3. Draw the models

Assign 3–5 models per artist, with the centrepiece counting double. Read photos from several sides, including on redraw. Build with `Builder` and kit parts. Keep silhouettes readable from about 30 units, exaggerate the defining shapes, group small details, and round edges that catch the light. Give people dignity, animals a pose, and food an open cut or filling. Judge roofs and rear walls from the road. Use reference-led terrain for a named mountain, with its summit visible on approach.

Check all angles at `/explore/preview/?model=<name>&country=<slug>`. Review landmarks in at least three rounds and other models in at least two, fixing the three most visible weaknesses in each. Check scale next to the traveller, fit the solid to the shape, and watch for floating parts and flicker. Once integrated, judge recognizable features from the player's actual approach.

Put country assets in `models/` and `rides/`, reusable ones in `kit/props/` or `kit/movers/`. Give a ride a suitable voice. The placed-model cap is 300,000 triangles and 60 model kinds, with 8,000 triangles per ride. India spends about 116,000 on its 12 exhibits. Budget enough for scenery and redraws. Prefer cheap tree, bush, and flower instances for repeated scenery.

## 4. Build the world

- **Measure relative size.** Compare the source land-area ratio to a shipped reference with the same landmass scope, mainland to mainland when islands are excluded. For playable area, take the absolute shoelace area of each playable outline after `smooth(outline, true)`, in square world units. A bounding box measures empty space as well as land. Set the target ratio and tolerance before layout. Report both ratios and the deviation. Justify any wider tolerance with a concrete need for coastline access, exhibit spacing, or routes. The contiguous USA shipped at 2.53× India's playable area against a 2.52× source ratio.
- **Give it a regional atmosphere.** Plan sky, weather, daylight, haze, and ambience from the actual terrain and climate. Use the shared opt-in `atmosphere` and a distinct base and regional profiles where the geography calls for them. Blend by location so crossing a region edge feels gradual. Reuse lighting, fog and clouds, keep nearby landmarks readable, and check comparable views for extra draw calls. Add effects or regional sounds only when the scene benefits. Honor reduced motion and keep the India defaults unchanged. See [the engine and options](explore.md#atmosphere).
- **Place and frame.** Keep real locations with reasonable nudges for crowded stops. Roads pass every exhibit and face readable approaches. Start with a whole centrepiece framed by the road and sky and a ride nearby. Put other rides farther out. Along the way use small distinct scenes and visible destinations.
- **Drive the roads.** Inspect the start, roads and coast at player height on desktop and 390 px. Fix empty stretches, cropped landmarks, and blocked views. Check overhead openings against camera height, with about 4.6 units as a starting clearance, and leave at least a ride radius beyond half the road width where possible. Check geometry by script, then drive at full speed through tight spots, turn, reverse, and watch wheel contact, seat and hand grips. Verify the current ride's actual clearance and camera in play.
- Make a full road pass, fix its three worst views, then pass again to catch remaining route or clearance problems. Reuse the route and camera checkpoints. Run layout tests as you go and report any model that needs a redraw.

## 5. Check

One fresh checker compares with India at desktop and 390 px. Play the opening, roads and tight spots. Check each ride, coast and corners, console, and discoveries list. Open every exhibit from its approach and inspect the card, photo, credit and close button. Compare model and reference from player height. Sample distinct climate regions and their transitions. Report breakage and rank the five weakest views or models with a concrete fix for each. Flag stories only when something is plainly wrong.

## 6. Redo and open the PR

Fix breakage. Send the five weakest items to their original owners for one substantial redo each. The checker revisits the affected views and fixes only. Report remaining weaknesses. Run `bun run test`, `bun run check`, and `bun run build` before opening the `feat` PR, titled `explore <slug>`.

Give each country a unique 1200×630 [share card](design.md#social-image) made from its game art using the shared template. Check the image at full size and 300 px wide, and verify the route’s preview metadata.

Follow [AGENTS.md](../AGENTS.md). Embed titled screenshots from gameplay on `ui-proof`: the 390 px start and an open card, plus a wide desktop view. Include a contrasting regional view when needed to show atmosphere. Summarize exhibits, rides, kit reuse, area ratio, the choices you made, sources or photos you could not verify, and any remaining weak views. Distinguish emulated input, real devices, measured draw calls, and measured frame rate. Have someone listen to new sounds or disclose that check as outstanding. Address substantive Codex findings, with a focused test when it catches the regression. Use CI and focused reruns for isolated fixes.

## 7. Record lessons

Keep this playbook within 2,600 words. Ground improvements in what players or checks actually found. Use a separate docs PR when parallel country branches would edit the same sections. Replace repeated advice before adding more. Record costs only when measured. The author can approve changes to the roles, quality gates, facts, licence policy, or budgets.

| Country | What the run taught us |
| --- | --- |
| India | House backs and blocked approaches needed in-game views. Opening the dosa to show its filling made it readable. |
| Japan | Long roofs and sides needed side-on checks. The torii tunnel made camera and ride clearances measurable. |
| USA | Measure playable area. Check wheel contact and grips through turns and reverse. The checker's five fixes improved recognizable shapes and the Arch approach. |
| France | Regional air helped the map feel French. Keep independent targeted QA. Verify photo licensing and the requested photographer credit on the file page. |
