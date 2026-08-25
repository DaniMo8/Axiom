# indoor scene-products specifications

Status: APPROVED ISOLATED FOUNDATION — EDITOR ACCEPTANCE PENDING  
Version: 1.0.0  
Updated: 2026-08-07

Research: `../Research/INDOOR_SCENE_PRODUCTS_RESEARCH.md`.

## AX-GEN-004 — `createIndoorScenePlan`

Signature: `(recipe: IndoorGenerationRecipe, result: IndoorGenerationResult,
archetypePrefabs: readonly IndoorArchetypePrefab[]) => IndoorScenePlan`.

`IndoorArchetypePrefab` contains exact recipe-order `archetypeId` and a lowercase
32-hex `prefabId`. The input is a frozen dense complete mapping. `result` must be a
solved, unmodified AX-GEN-002 owner and pass AX-GEN-003.

Output is an opaque frozen owner containing independently owned room placements,
directed portal sources, navigation intents, room AABBs, conflict records, proof-link
indices, and deterministic uint32 plan hash. Coordinates are finite exact metre values
within ±262,144 m. There are exactly `V` rooms, `2E` directed portals, and `E`
navigation intents. Complexity `O(V+E)` and cold allocation only.

Rejects foreign/mutated/unverified/exhausted results, incomplete/duplicate/out-of-order
archetype mappings, malformed prefab IDs, unsafe converted coordinates, and any portal
that AX-CUL-006 would reject. Failure publishes no plan owner.

## AX-GEN-005 — `assignIndoorSceneEntityIds`

Signature: `(plan: IndoorScenePlan,
assignments: readonly IndoorProvenanceEntityAssignment[]) => IndoorAssignedScenePlan`.

Assignments contain exact plan-order provenance and lowercase RFC UUID entity IDs.
They must be complete, unique, frozen, dense, data-only, and contain no duplicate UUID.

Output is frozen and independently owns prefab placements with durable entity IDs plus
complete AX-CUL-010-compatible entity-room assignments. It retains the source plan hash
but not the caller array. Complexity `O(V)`.

Rejects foreign plans, missing/additional/reordered/stale provenance, invalid/duplicate
UUIDs, accessors, aliases, and mutation. No project, prefab, scene, portal, navigation,
or engine owner is changed.

## AX-GEN-006 — `destroyIndoorScenePlan`

Signature: `(plan: IndoorScenePlan) => void`.

Idempotently releases every private room/portal/navigation/bounds/provenance/conflict
column and makes reads/assignment fail. Foreign owners are rejected. `O(1)` reference
release; no host resources.

## AX-GEN-007 — `readIndoorScenePlanSnapshot`

Signature: `(plan: IndoorScenePlan) => IndoorScenePlanSnapshot`.

Returns an independently owned frozen snapshot containing plan hash, room placements,
directed portals, navigation intents, room bounds, and override conflicts. This is the
sole governed discovery surface for provenance keys used by AX-GEN-005. It rejects
foreign/closed plans and allocates `O(V+E)` cold storage. Caller mutation cannot alter
the plan or later assignments.

## Required evidence

Direct chain, branch, cycle, vertical, maximum-room, maximum-edge-under-degree, override,
mutation, lifecycle, identity, portal-validation, deterministic-hash, Node, and Chromium
tests are required before approval. Editor acceptance and real prefab instantiation are
later APIs and cannot be inferred from this foundation.
