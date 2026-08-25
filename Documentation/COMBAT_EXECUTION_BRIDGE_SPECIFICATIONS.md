# Combat execution bridge specifications

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-CBT-002 — `executeCombatHitEffects`

Purpose: candidate-first handoff from an accepted AX-CBT-001 result into typed
game-data, authored events/objectives and HUD presentation without genre branches.

Input: live typed game-data store and target owner handle; health and maximum-health
numeric definition IDs; live authored event program; exact frozen
`{damagedNodeId,defeatedNodeId}` routes (nullable 32-hex node IDs); accepted frozen
AX-CBT-001 result; safe tick and uint32 starting sequence.

Before mutation the function resolves both numeric keys, reads current values,
requires current health to equal the effect's prior health, requires positive
maximum health and health not above maximum, validates signal/route cardinality,
and stages every authored event with an independently owned combat payload. Missing
routes, stale health, malformed results, sequence overflow, closed/foreign owners or
schema mismatches reject with no store mutation.

Only after complete candidate validation it begins one game-data transaction, sets
remaining health and commits. Commit failure aborts the live transaction. Output is
a frozen `{generation,tick,events,hud}` receipt. HUD is exact
`{entityId,health,maximumHealth,healthRatio,defeated}` with ratio `[0,1]`.

Mutation: exactly one typed-store commit on success. Event envelopes are immutable
staged values and mutate no event program. Complexity and allocation are `O(1)`
with at most two events. Compatibility: ES2022 only.

Tests cover damage and defeat commits, event routing, HUD ratio, stale health,
missing route, malformed/rejected result, unknown keys, sequence bounds, candidate
atomicity, frozen output and transaction lifecycle.

## Verification evidence

`tests/combat-execution-bridge.test.ts` verifies transactional health commits,
damage/defeat routing and sequence order, HUD values, stale authority, missing route,
rejected-result containment, frozen output and store lifecycle integration.
