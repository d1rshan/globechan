# Neighbours

A casual round on the 3D globe at `/neighbours/`. Choose any country in the standard answer pool and name its land neighbours. France is the starting selection.

**Files:** `src/components/NeighboursGame.astro`, `src/scripts/neighbours-game.ts`, `src/lib/neighbours.ts`, `src/data/neighbours-borders.json`, `scripts/build-neighbours-borders.mjs`

## How it works

- All country aliases follow [the shared answer rules](countries.md#answer-checking-countriests). Suggestions match the whole pool. Wrong, unknown and duplicate guesses leave progress alone.
- Correct discoveries earn a green highlight, a chime and one entry in the list. A hint highlights one remaining country in lilac and gives its first letter. Reveal highlights the remaining answers in lilac and ends the round.
- Countries with zero eligible borders show an explanation. Next country picks a different country with at least one eligible neighbour. Choose a country returns to the picker.
- Rounds run entirely in the browser, with no clock, score, save or leaderboard.

## Border data

- `bun run build:neighbours-borders` extracts shared arcs from the committed Natural Earth topology. A shared point is insufficient. International boundaries in rivers and lakes count. Maritime boundaries and bridges do not count.
- The graph is symmetric and uses the same country pool as the other modes. It counts any direct land boundary between those countries, including enclaves and detached regions mapped as part of a country. Malaysia borders Thailand on the peninsula and Indonesia and Brunei on Borneo. [Malaysia Ministry of Health](https://www.moh.gov.my/images/04-penerbitan/laporan-registri-kanser/Malaysia%20National%20Cancer%20Registry%20Report%202017-2021%203.pdf#page=20)
- Separately mapped dependencies and out-of-pool disputed features stay separate. Greenland is a separate map entry, so its border with Canada on Hans Island does not count for Denmark. [Global Affairs Canada](https://www.canada.ca/en/global-affairs/news/2022/06/boundary-dispute.html)
- India–China is retained even though the map separates Kashmir. Overrides restore the short Botswana–Zambia river boundary and the Spain–Morocco border through Spain’s autonomous cities in North Africa. [University of Botswana](https://journals.ub.bw/index.php/bnr/article/view/2479), [European Parliament Research Service](https://research.europarl.europa.eu/EPRS_BRI%282026%29791481?locale=EN)
