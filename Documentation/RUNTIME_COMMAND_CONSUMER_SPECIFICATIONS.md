# Runtime command consumer specifications

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-RUN-001 — `advanceUnitNavigationDispatch`

Input: valid frozen AX-CMD-002 dispatch, finite delta seconds `(0,1]`, and speed
`(0,1,000]` metres/second. Output: a new deeply frozen dispatch with every pending
position moved toward its destination by at most `speed * delta`; overshoot clamps
exactly to destination. Arrival is recomputed using radius `[0.01,100]`. Entries
retain stable selected-ID order. Source dispatch is unchanged. This generic straight
segment consumer is suitable after path/corridor steering has supplied the current
segment destination; it does not claim obstacle avoidance.

## AX-RUN-002 — `composeProductionSpawnBatch`

Input: frozen AX-ECO-002 completions `[0,65,535]`; frozen producer transforms
`[1,65,535]` sorted by unique producer ID as exact `{producerEntityId,position}`;
and frozen existing entity IDs `[0,1,000,000]` sorted unique. Output:
`{accepted,diagnostics,spawns}`. Each completion becomes exact
`{entityId,assetId,producerEntityId,position}`, using job ID as stable spawned entity
ID. Missing producers, duplicate completion/entity IDs or existing-ID collisions
reject atomically with no spawns and canonical diagnostics. Output positions are
independently owned.

## AX-RUN-003 — `projectRuntimeStatusValues`

Input: canonical resource/production state, nullable navigation dispatch, selected
count `[0,4,096]`, and valid fog projection. Output is a frozen data-only UI record
containing copied resource values, queued jobs, selected count, moving/arrived unit
counts, visible/explored cells and explored ratio `[0,1]`. It mutates no simulation
authority and contains no DOM, strings intended as HTML, or genre-specific labels.

All functions reject malformed ownership, inconsistent counts, invalid identities,
coordinates and numeric ranges before output. Complexity is linear in bounded input;
allocation is cold per simulation/UI publication cadence. Compatibility: ES2022.

Tests cover movement/clamp/arrival, immutability, missing/duplicate/colliding spawn
identities, atomicity, status counts/ratio, malformed ownership and deterministic
independent output.

## Verification evidence

`tests/runtime-command-consumers.test.ts` verifies bounded movement, destination
clamping, arrival, source immutability, completion-to-spawn identity, collision and
missing-producer atomicity, status projection/counts/ratio, frozen output and invalid
step/ownership rejection.
