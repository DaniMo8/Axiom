# indoor prefab integration specifications

Status: AX-GEN-012–014/018 APPROVED TESTED FOUNDATIONS  
Version: 1.3.0  
Updated: 2026-08-07

Research: `Research/INDOOR_PREFAB_INTEGRATION_RESEARCH.md`.

## Types

`IndoorPrefabPlanBinding` is a frozen exact record `{ prefabId: string,
plan: NestedPrefabPlan }`; `prefabId` is 32 lowercase hex and equals the authentic live
plan root identity. Bindings are strictly ascending and unique.

`IndoorPrefabEntityMapping` is a frozen exact record `{ provenance: string, key: string,
entityId: string }`. `provenance` exactly identifies one assigned room, `key` exactly
matches one AX-ENT-011 occurrence key for that room's bound plan, and `entityId` is a
unique lowercase RFC 9562-layout UUID accepted by AX-ENT-010.

`IndoorPrefabSceneInstantiation` is an opaque frozen owner exposing `roomCount [1,128]`,
`entityCount [2,100000]`, `byteLength [1,67108864]`, and `closed: boolean`.

`IndoorPrefabSceneSnapshot` contains independent frozen `EntityDescriptor[]`, room
assignment rows, prefab source rows, and provenance occurrence rows. Room anchor
descriptors precede their compiled children in deterministic room order; each anchor
has `parentId=null`, mask zero, and the generated room translation.

## AX-GEN-012 — `createIndoorPrefabSceneInstantiation`

Signature: `(assigned: IndoorAssignedScenePlan, bindings: readonly
IndoorPrefabPlanBinding[], mappings: readonly IndoorPrefabEntityMapping[])
=> IndoorPrefabSceneInstantiation`.

The assigned product is an authentic unmodified AX-GEN-005 owner. Inputs are dense,
frozen, exact data. For every room, the function resolves exactly one matching live
AX-ENT-009 plan, reads its occurrences, consumes exactly one ordered mapping per
occurrence, and calls AX-ENT-010 with the room UUID as scene parent and no overrides.
All room and child UUIDs are globally unique. Every parent resolves within the output;
all masks/translations and total bounds are valid.

The function privately builds the complete output, verifies count and 64 MiB ceilings,
then publishes one opaque owner. Any foreign/mutated plan, missing/extra/stale mapping,
duplicate identity, invalid parent, numeric, count, or byte failure publishes nothing.
Time O(bindings log bindings + mappings + entities); cold editor allocation only.

## AX-GEN-013 — `readIndoorPrefabSceneSnapshot`

Signature: `(owner: IndoorPrefabSceneInstantiation) => IndoorPrefabSceneSnapshot`.

Returns an independent deeply frozen snapshot with no aliases to owner, templates,
assigned plan, mappings, or prior snapshots. Rejects foreign and closed owners. Time and
allocation O(entities + provenance bytes).

## AX-GEN-014 — `destroyIndoorPrefabSceneInstantiation`

Signature: `(owner: IndoorPrefabSceneInstantiation) => void`.

Idempotently releases all descriptor, assignment, source, and provenance storage and
zeros public counts. Rejects foreign facades. It never closes caller-owned assigned or
prefab-plan owners.

## AX-GEN-018 — `createIndoorPrefabEntityMappings`

Signature: `(assigned: IndoorAssignedScenePlan, bindings: readonly
IndoorPrefabPlanBinding[], factory: IndoorPrefabEntityIdFactory) => readonly
IndoorPrefabEntityMapping[]` where the factory is `(provenance: string, key: string,
ordinal: number) => string`.

Requires an authentic unmodified assigned plan and frozen exact bindings in strictly
ascending unique prefab-ID order. Every assigned room source must resolve to exactly
one live binding and every binding must be used. In assigned room order and AX-ENT-011
occurrence order, calls the factory exactly once with ordinal `0..N-1`, where rooms
plus children total at most `100000`. Factory output must be a lowercase RFC UUID accepted by
AX-ENT-010, globally unique, and distinct from every room anchor UUID.

All rows are staged privately and deeply frozen only after completion. Callback throw,
invalid/duplicate identity, missing/unused/closed binding, excessive count, or mutation
of the assigned product or any occurrence snapshot during callbacks rejects without a
partial output. The function retains no input, callback, or plan. Time/allocation
`O(rooms + occurrences + provenance/key bytes)`; cold authoring path only.

Acceptance: single/repeated prefab, nested/multi-room ordering, exact AX-GEN-012
consumption, factory arguments/count, duplicate/room collision, missing/unused/order,
throw, assigned and plan close/mutation attempts, 100,000 ceiling, Node/Chromium time,
full suite and governance before approval.

## Acceptance gates

- single, repeated, nested, and multi-room prefab controls with exact parent trees;
- missing/extra/stale/out-of-order mappings, duplicate UUIDs, closed/foreign/mutated
  owners, cycles/depth inherited from AX-ENT-009, numeric and 64 MiB ceilings;
- caller mutation and snapshot aliasing; close idempotence and upstream survival;
- exact descriptor control against direct AX-ENT-010 calls;
- maximum 128-room/100,000-total-entity Node and Chromium timings and memory accounting;
- full typecheck/test/governance before approval; no application import until a
  separate atomic project/session persistence integration gate passes.

Acceptance completed 2026-08-07. The full 671-test suite and every TypeScript target
pass. Exact 100,000-entity compilation and 100,010-entity rejection pass in Node.
Chromium compiled 100,000 entities in 325.5 ms with an audited 44,398,700-byte owner.
The compiler is approved only for cold editor/open/Play preparation; atomic project and
editor-session adoption remains a separate production gate.

AX-GEN-018 additionally passes exact compiler consumption, callback order/count,
duplicate/room collision, closure during callbacks, missing/unused binding, and the
99,990-child/100,000-total ceiling. Chromium allocated that ceiling in 92.2 ms.
Persistence of mappings and sparse overrides remains a separate transaction gate.
