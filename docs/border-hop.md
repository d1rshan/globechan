# Border Hop

**Files:** `scripts/build-borders.mjs`, `src/data/borders.json`, `src/lib/border-hop.ts`

The graph is generated from shared arcs in the committed Natural Earth topology, restricted to the existing answer pool. A shared point is not a border. Edges through French Guiana, Malaysian Borneo, Kaliningrad and Nakhchivan are excluded: one node per country cannot distinguish those territories from their country's mainland. Bridges and ferries are not borders. Enclaves such as Lesotho and Vatican City are included. Non-pool disputed areas and dependencies are excluded rather than joining their neighbours through them; this is a conservative map convention, not a political claim. India–China is added explicitly because they also share mainland borders outside the excluded Kashmir feature. Some real borders may still be absent, especially around disputed areas.

`shortestRoutesFrom` runs breadth-first search once per start and reuses it for all destinations. It returns no route for disconnected countries. Difficulty is based on the shortest crossing count: 2–3 easy, 4–5 medium, and 6 or more hard.

Choose Easy, Medium or Hard above the route. Enter a neighbouring country or tap it on the globe. A travelling dot follows each hop and the globe marks completed hops with a trail of cream dots. Reduced motion places the dot immediately. The card shows country flag stamps in travel order. Show route reveals a separate shortest-route trail. On arrival, compare your crossing count with the minimum and choose Next route to keep playing.

The globe stays still when idle during a route, regardless of the saved idle-spin setting; players can still rotate and zoom it.

The card uses soft mint for the active journey and lilac for the destination and revealed route, echoing the home game art. The globe uses mint for the current and visited countries and lilac for the destination, scoped to this game. Action buttons retain the shared tactile styling, with a keyboard-only focus indication.
