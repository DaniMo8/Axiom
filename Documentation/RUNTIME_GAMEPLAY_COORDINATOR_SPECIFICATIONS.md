# Runtime gameplay coordinator specifications

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-APP-171 — `advanceGameplayRuntimeFrame`

Input: one exact frozen frame request containing production state/tick/budget,
producer transforms and existing stable IDs, nullable navigation dispatch plus
delta/speed/arrival policy, fog dimensions/bounds/prior cells/observers, and selected
count. Output: deeply frozen production state, completion/spawn batch, navigation
dispatch, fog projection, and UI status values.

The function invokes only approved AX-ECO-002, AX-RUN-001–003 and AX-FOG-001.
Every input is validated by its owning function before publication. The function
mutates no scene, data, DOM or renderer authority and is deterministic.

## AX-APP-172 — `commitProductionSpawnsToWorld`

Input: live World scene session, accepted AX-RUN-002 spawn batch, and frozen sorted
asset templates `[1,4,096]` of exact `{assetId,name,components}`. Components are
frozen SceneComponentRecord arrays and must include the World foundation components.

Each stable 32-hex spawn ID deterministically maps to a UUIDv4-shaped scene ID by
setting required version/variant nibbles. The function builds one candidate scene
document at current revision + 1, adds root entities in spawn order with dense sibling
orders and transform positions overwritten when the template exposes numeric
`positionX/Y/Z` fields, then calls AX-WLD-027 once. Missing templates, duplicate or
colliding scene IDs, rejected batches, malformed templates, revision exhaustion or
component validation rejects before scene publication. Success is all-or-nothing.

Tests exercise a complete authored production/locomotion/fog/UI frame, stable spawn
request generation, one atomic World scene commit, transform placement, missing
template/collision containment, deterministic output and lifecycle cleanup.

## Verification evidence

`tests/runtime-gameplay-coordinator.test.ts` executes authored production through
completion, spawn request, fog/UI frame projection and one atomic persistent World
scene publication with transformed placement. It also proves missing-template
failure preserves prior scene revision and cleans all owners.
