# blockout project-command specifications

Status: APPROVED TESTED FOUNDATION — SCENE GENERATOR UI PENDING  
Version: 1.1.0  
Updated: 2026-08-07

Research: `Research/BLOCKOUT_PROJECT_COMMAND_RESEARCH.md`.

## AX-GEN-017 — `createIndoorBlockoutProjectEdit`

Signature: `async (project: ProjectEnvelopeV1, assigned: IndoorAssignedScenePlan,
sceneId: string, sceneName: string, commandId: string,
sha256Adapter: ProjectSha256Adapter) => Promise<IndoorSceneProjectEdit>`.

Identity, Unicode, project, revision, assigned-owner, digest, canonical byte, async
mutation, and lifecycle requirements are identical to AX-GEN-008. Unlike AX-GEN-008,
the project need not contain prefab assets and no asset IDs enter `readIds`.

The appended scene kind is `generated-indoor-blockout`. Its canonical payload contains
`generator: "axiom.indoor.blockout.v1"`, plan hash, complete room anchors including
intended 32-hex `prefabSourceKey`, reciprocal portals, navigation, room bounds,
room assignments, and conflicts. Revision increments exactly once.

The returned authentic AX-GEN-009–011 owner contains a journal-ready command with
`add-generated-indoor-blockout-scene` forward payload and
`remove-generated-indoor-blockout-scene` inverse payload. `readIds=[]`; `writeIds`
contains the scene UUIDv7 and every room UUIDv7 in ascending order. Before/after hashes
are SHA-256 over exact canonical project bytes. Any failure publishes no owner.

Complexity O(project bytes + rooms + portals) plus two digests; maximum canonical bytes
67,108,864. Cold editor work only. Tests reuse AX-GEN-009–011 application, read, and
destroy contracts.

## Acceptance

- fresh project with zero assets; exact forward/inverse bytes and journal append;
- full payload equality to the assigned product and empty read set;
- duplicate/stale IDs, bad name/revision/adapter, mutation during await, foreign/close;
- AX-PRJ-031 portable and IndexedDB commit/recovery;
- Chromium preview then save; full suite/governance before UI import.

Acceptance completed 2026-08-07. The full 679-test suite and all TypeScript targets
pass. Chromium rendered/recovered the 128-room preview, then created and committed the
asset-free blockout command into a fresh portable workspace with exact scene kind and
revision. The cold 128-room edit plus workspace commit measured 132.4 ms. UI integration
must expose progress and remains a separate production gate.
