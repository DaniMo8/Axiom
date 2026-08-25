# Scene navigation bake-plan candidate

Status: contracted candidate; production imports are forbidden.

## Ownership

`createSceneNavigationBakePlanner(digest)` creates a pure, frozen planner. Its `plan` method reads
one exact Scene identity/revision, geometry and physics hashes, a Game-owned agent profile, an
optional Data-owned area-cost table, and Scene-owned placed navigation intents. It emits an owned
canonical bake plan and product key. It never edits authoring state, bakes a mesh, pathfinds,
publishes an Asset, or acquires runtime/editor authority.

Intent kinds are `bounds`, `surface`, `modifier`, `obstacle`, and `link`. All carry a stable
lowercase UUIDv7 intent ID and enabled state. Volumetric intents carry finite ordered AABB minima
and maxima; surfaces additionally carry an inclusion mode; modifiers carry a non-empty area key;
obstacles carry a blocking flag; links carry two distinct finite points, direction, area key, and
positive traversal cost. Disabled intents remain in the canonical authored plan because enabling
them later is an authored Scene change; a later baker decides that disabled intents contribute no
geometry.

## Cross-domain fences

The complete product identity binds Scene ID and positive safe revision, lowercase SHA-256
geometry and physics hashes, agent-profile ID/hash plus dimensions and abilities, optional Data
cost-table ID/revision/hash, every intent field, planner version, and format. Display names and
input order are excluded. The digest adapter receives canonical JSON and must return a lowercase
SHA-256 digest; its failure rejects without output.

## Failure and bounds

Unknown fields, accessors, prototypes other than ordinary frozen records, mutable or sparse
containers, duplicate IDs, noncanonical keys/hashes, invalid bounds/points, unsafe revisions,
invalid agent dimensions, invalid costs, more than 100,000 intents, or more than 4,096 area costs
reject before output. Input is copied and output deeply frozen. Complexity is O(N log N + C log C)
for cold planning. No benchmark is required before experimental status because this candidate is
not used in Play, rendering, physics stepping, AI updates, or interaction paths; verification must
still measure the declared 10,000-intent 250 ms budget.

## Downstream rules

The product key names only a requested derived product. A separately governed baker must resolve
geometry/collision snapshots, generate immutable bytes, bind its toolchain and output hash, and
publish through Asset authority. Game owns path requests/following/avoidance. Data owns reusable
area costs. A missing or mismatched product is a visible stale/unbaked Problem and may not fall
back to another profile or Scene revision.

