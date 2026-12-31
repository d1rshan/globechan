# Border Hop

**Files:** `scripts/build-borders.mjs`, `src/data/borders.json`, `src/lib/border-hop.ts`

The graph is generated from shared arcs in the committed Natural Earth topology, restricted to the existing answer pool. A shared point is not a border. Edges through French Guiana, Malaysian Borneo, Kaliningrad and Nakhchivan are excluded: one node per country cannot distinguish those territories from their country's mainland. Bridges and ferries are not borders. Enclaves such as Lesotho and Vatican City are included. Non-pool disputed areas and dependencies are excluded rather than joining their neighbours through them; this is a conservative map convention, not a political claim. India–China is added explicitly because they also share mainland borders outside the excluded Kashmir feature. Some real borders may still be absent, especially around disputed areas.

`shortestRoutesFrom` runs breadth-first search once per start and reuses it for all destinations. It returns no route for disconnected countries. Difficulty is based on the shortest crossing count: 2–3 easy, 4–5 medium, and 6 or more hard.

Choose Easy, Medium or Hard above the route. Enter a neighbouring country or tap it on the globe. The travelling dot follows a short arc on each valid hop, with an immediate update when reduced motion is enabled. Undo and reveal work while a route is in progress. On arrival, the card shows the travelled route and one shortest route.
