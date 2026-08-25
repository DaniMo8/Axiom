# generated-scene editor acceptance specifications

Status: APPROVED TESTED FOUNDATION — NOT YET APPLICATION-INTEGRATED  
Version: 1.1.0  
Updated: 2026-08-07

## AX-GEN-008 — `createIndoorSceneProjectEdit`

Signature: `async (project: ProjectEnvelopeV1, assigned: IndoorAssignedScenePlan,
sceneId: string, sceneName: string, commandId: string,
sha256Adapter: ProjectSha256Adapter) => Promise<IndoorSceneProjectEdit>`.

`sceneId` and `commandId` are distinct lowercase UUIDv7 values absent from the project;
every assigned room entity ID is also UUIDv7, unique, and absent from all project
sections. `sceneName` is valid Unicode, 1..256 code units. `assigned` must be an authentic
unmodified AX-GEN-005 result. The project is fully AX-PRJ-006-valid, revision is below
`Number.MAX_SAFE_INTEGER`, and the adapter follows AX-PRJ-005.

The operation canonicalizes the complete generated scene payload, validates all prefab
references against project asset entries whose IDs are represented by a declared
32-hex source key in their payload, appends one `generated-indoor` scene entry, increments
revision exactly once, validates the complete resulting envelope, and computes SHA-256
for before/after canonical project bytes.

Output is an opaque frozen edit owner containing a journal-ready `ProjectCommandRecord`:
one forward `add-generated-indoor-scene` payload and one inverse
`remove-generated-indoor-scene` payload. `writeIds` contains scene and room UUIDs in
ascending order; `readIds` contains referenced durable asset UUIDs. The owner retains
independent canonical before/after envelopes, not caller aliases.

Any schema, identity, prefab reference, byte, digest-adapter, revision, or async caller-
mutation failure publishes no edit. Complexity `O(project bytes + rooms + portals)` plus
two SHA-256 operations. This is cold editor work and may not run in a frame callback.

## AX-GEN-009 — `applyIndoorSceneProjectEdit`

Signature: `(edit: IndoorSceneProjectEdit, direction: "forward" | "inverse")
=> ProjectEnvelopeV1`.

Returns an independently owned, deeply frozen canonical after/before envelope. Repeated
reads are byte-identical. Rejects foreign, closed, or mutated edit owners and invalid
direction. `O(project bytes)` cold allocation.

## AX-GEN-010 — `readIndoorSceneProjectCommand`

Signature: `(edit: IndoorSceneProjectEdit) => ProjectCommandRecord`.

Returns an independent deeply frozen journal record accepted by AX-PRJ-009 at the edit's
base hash/revision. The edit is unchanged if journal append fails. `O(command bytes)`.

## AX-GEN-011 — `destroyIndoorSceneProjectEdit`

Signature: `(edit: IndoorSceneProjectEdit) => void`.

Idempotently releases before/after envelopes and command storage. Foreign owners are
rejected; reads after close fail. No project, journal, session, or scene owner changes.

## Acceptance evidence

- real validated project and maximum generated plan forward/inverse byte equality;
- exact one-revision scene addition, UUID/prefab reference sets, and journal append;
- duplicate/stale IDs, missing prefab asset, revision exhaustion, malformed Unicode,
  adapter failure, mutation during await, byte limit, foreign/closed lifecycle;
- undo then redo exact canonical bytes and hashes;
- failed journal append leaves the project/edit usable;
- Node and Chromium timing; full persistence/recovery tests before application wiring.

Acceptance completed 2026-08-07. The full 668-test suite and all TypeScript targets
pass. Chromium completed 30/30 maximum 128-room transactions with exact inverse bytes
and 129 durable writes per command; creation measured 35.1 ms median, 53.7 ms P95,
and 74.5 ms maximum. It is therefore restricted to cold editor work. Application
prefab instantiation and persistence wiring remain separate production gates.
