# prefab override persistence specifications

Status: APPROVED TESTED FOUNDATION — EDITOR/RENDERER INTEGRATION PENDING  
Version: 1.1.0  
Updated: 2026-08-07

Research: `../Research/PREFAB_OVERRIDE_PERSISTENCE_RESEARCH.md`.

## Types

`IndoorPrefabInstanceOverride` is an exact frozen record `{ provenance: string,
key: string, field: "componentMask" | "translation.x" | "translation.y" |
"translation.z", value: number }`. Rows are strictly ordered by
`provenance:key:field`, unique, and total `0..400000`. Provenance must identify one
assigned room, key one occurrence in its bound plan. Component mask is integer
`0..0xffffff`; translation is finite `-100000..100000` metres and canonicalizes
negative zero through AX-ENT-010.

## AX-GEN-019 — `createIndoorPrefabSceneInstantiationWithOverrides`

Signature: `(assigned, bindings, mappings, overrides) =>
IndoorPrefabSceneInstantiation`, using the AX-GEN-012 input types.

Performs every AX-GEN-012 validation and compilation rule. It partitions the globally
sorted override input by exact room provenance, converts each row to AX-ENT-010's
local `{key,field,value}` form, and passes it to that room's nested instantiation.
Every row must be consumed exactly once. The published owner stores an independent
deeply frozen consumed ledger in addition to AX-GEN-012 state. Failures publish no
owner. Count remains `<=100000`; total descriptors, provenance, mappings, and override
ledger remain `<=67108864` bytes. Cold `O(entities + overrides)` work only.

## AX-GEN-020 — `readIndoorPrefabInstanceOverrides`

Signature: `(owner: IndoorPrefabSceneInstantiation) => readonly
IndoorPrefabInstanceOverride[]`.

Returns a new deeply frozen independent exact ordered ledger. AX-GEN-012 owners return
an empty frozen array. Foreign/closed owners reject. Output survives owner destruction
and has no aliases to compilation input or prior reads.

## AX-GEN-021 — `createIndoorPrefabProjectEdit`

Signature: `(project, assigned, compiled, sceneId, sceneName, commandId,
sha256Adapter) => Promise<IndoorSceneProjectEdit>`.

Requires authentic unmodified assigned and live compiled owners whose room anchors,
provenance, prefab sources, occurrence rows, and plan hash correspond exactly. Every
scene/room/child ID must be fresh UUIDv7 and globally unique against the project;
scene and command IDs are distinct fresh UUIDv7. Each distinct prefab source key must
resolve to exactly one project asset payload `sourceKey`, forming the sorted read set.

The new `generated-indoor-prefab` scene payload contains generator version,
plan hash, room anchors, explicit ordered `{provenance,key,entityId}` child mappings,
sparse overrides, portals, navigation, bounds, room assignments, and conflicts. The
write set is scene plus every room/child UUID. It validates the complete revision+1
envelope, hashes canonical before/after bytes with mutation detection, and publishes
the standard AX-GEN-008 project-edit owner. Payload operation is
`add-generated-indoor-prefab-scene`; inverse removes exactly `sceneId`.

AX-GEN-009–011 are reused unchanged for forward/inverse reads, journal command
discovery, and lifecycle. Any stale source, owner mismatch, non-v7 identity, project
collision, missing/ambiguous asset, adapter mutation, digest error, revision ceiling,
or canonical 64 MiB overflow rejects without publication.

## Acceptance

- zero/single/multi-room/nested overrides; all fields and negative zero;
- exact direct AX-ENT-010 descriptor oracle and independent consumed ledgers;
- stale/duplicate/order/provenance/key/value, mapping/binding mismatch and mutation;
- exact project payload, source reads, entity writes, hashes, undo/redo, journal replay;
- missing/ambiguous assets, identity collisions/version, owner mismatch, closure;
- 100,000 entities/400,000 overrides and 64 MiB boundaries with Node/Chromium budgets;
- full suite/governance, then separate editor/renderer integration.

## Verification evidence

- 22 focused generator tests cover canonical compilation, all override fields,
  stale/order/value/source/identity/owner failures, digest-time mutation, exact
  project payloads, undo/redo, ledger isolation, and lifecycle.
- The complete engine gate passes 690/690 tests with all TypeScript targets clean.
- Chromium compiled the 100,000-entity ceiling with an override in 411.7 ms and
  retained a 44,598,924-byte bounded owner.
- Chromium created the exact small prefab project transaction in 4 ms with one
  asset read, five entity writes, revision 1, and a one-row override ledger.

The three exports are approved as tested foundations. Production editor/renderer
calls remain unauthorized until an independently researched asset-residency and
decoded-scene publication contract is specified, tested, and approved.
