# Fog and minimap projection specifications

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-FOG-001 — `projectFogVisibilityGrid`

Input: grid width/height `[1,512]` with at most 262,144 cells; finite world bounds
`{minimumX,minimumZ,maximumX,maximumZ}` in ±1,000,000 with positive extents;
prior frozen dense cell states of exact grid size (`0` unseen, `1` explored,
`2` previously visible); and frozen observers `[0,4,096]` of exact
`{entityId,x,z,radius}` records sorted by unique lowercase 32-hex entity ID.
Coordinates lie within bounds and radius is finite `[0,100,000]` metres.

Output: deeply frozen `{width,height,bounds,cells,visibleCount,exploredCount}`.
Prior visible cells decay to explored. A cell is visible when its world-space centre
is within any observer radius, inclusive. Current visibility is `2`; prior/current
exploration is `1`; unseen is `0`. Counts are exact. Output owns all records/arrays.

## AX-FOG-002 — `projectMinimapContacts`

Input: valid AX-FOG-001 projection and frozen contacts `[0,65,535]` of exact sorted
unique `{entityId,x,z,kind,alwaysVisible}` records. `kind` is a canonical dotted
name. Positions lie within bounds. Output is a frozen array of exact
`{entityId,kind,u,v,visibility}` records, where normalized `u,v` are f32 `[0,1]` and
visibility is `visible|explored`. Unseen contacts are omitted unless alwaysVisible,
which publishes `explored`; visible contacts publish `visible`. Edge coordinates
map exactly to zero/one.

Both functions reject malformed ownership, sparse/oversized collections, invalid
states, identities, ordering, Unicode/numeric values and inconsistent projection
counts before output. Mutation: none. Complexity: grid projection
`O(W*H*O)` worst-case with cheap bounded circle tests; minimap `O(C)`. This cold or
budgeted simulation foundation intentionally precedes spatial acceleration.
Compatibility: ES2022 only.

Tests cover reveal/decay/persistence, inclusive radius, empty observers, bounds,
counts, contact omission/always-visible behavior, edge normalization, malformed
states/order/ownership, deterministic frozen ownership and input non-mutation.

## Verification evidence

`tests/fog-minimap-projection.test.ts` verifies reveal/decay/persistence, inclusive
radius, exact counts, unseen omission, always-visible contacts, edge normalization,
projection consistency, ordering/ownership rejection, deterministic frozen output
and input non-mutation.
