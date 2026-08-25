# Scene Generator integration specifications

Status: APPROVED AND PRODUCTION-INTEGRATED  
Version: 1.3.0  
Updated: 2026-08-07

Research: `../Research/SCENE_GENERATOR_INTEGRATION_RESEARCH.md`.

`IndoorGeneratorPreviewPublisher` receives an immutable decoded scene and UUIDv7
scene identity and returns `Promise<void>`. Resolution guarantees that the new
renderer is live and no former renderer reads the former generated owner. Rejection
guarantees that the candidate was not published.

## AX-APP-066 — `initializeIndoorGeneratorIntegration`

Signature: `(root: Document, workspace: ProjectWorkspace,
publishPreview: IndoorGeneratorPreviewPublisher) => IndoorGeneratorIntegration`.

Creates AX-APP-064/065 UI ownership, one private UUIDv7 generator, and no preview.
Preview accepts seed uint32, room count `2..128`, and scene name `1..256`; it builds
a frozen linear mission DAG, one all-socket archetype, a deterministic verified
layout, proof-linked plan, exact UUIDv7 assignments, and AX-GEN-015 blockout. It
awaits the publisher before replacing retained ownership. Failure destroys only the
candidate and preserves the former retained preview. Success returns room count,
finite elapsed milliseconds `0..60000`, and a bounded status message.

Save requires the exact retained settings, creates fresh scene/command UUIDv7 IDs,
AX-GEN-017 edit, forward envelope and command, then calls AX-PRJ-031. The edit is
always destroyed. Workspace or durability failure leaves the retained preview and
workspace publication unchanged. The owner exposes frozen `ui`, `hasPreview`,
`roomCount`, and `closed` state. Reentrancy is fenced by AX-APP-064.

Dependencies: AX-APP-064/065, AX-GEN-001/002/004/005/006/007/010/011/015/016/017,
AX-PRJ-001/002/031. Complexity is bounded by the approved solver and workspace
commit. No timer, network, external library, focus change, or render-loop work.

## AX-APP-067 — `destroyIndoorGeneratorIntegration`

Signature: `(owner: IndoorGeneratorIntegration) => void`.

Idempotently closes the UI, releases retained blockout and plan, clears settings,
and zeroes facade metrics. Foreign owners reject. Caller must first destroy or
replace any SceneEngine using the retained preview. An in-flight callback may settle,
but closed state cannot publish retained ownership or UI state.

## AX-APP-068 — `clearIndoorGeneratorPreview`

Signature: `(owner: IndoorGeneratorIntegration) => void`.

Releases the retained blockout and plan, clears assigned/settings state, and sets
`hasPreview=false`/`roomCount=0` without closing the UI. It is idempotent for an
empty preview and rejects foreign or closed owners. The caller must first replace
or destroy any SceneEngine using the retained scene. Used after successful asset or
project scene handoff; never used on a failed handoff. It invokes AX-APP-070 so Save
authority and retained ownership are invalidated together.

## Acceptance

- deterministic 2/128-room preview and exact settings/identity publication;
- publisher rejection, save rejection, close-during-await, foreign/idempotent release;
- real workspace commit and exact generated scene payload;
- no candidate/prior owner leak across repeated preview;
- full tests and governance while isolated;
- production first-frame handoff, asset-import regression, context recovery,
  keyboard/pointer use, no console errors, standalone deterministic rebuild.

Isolated evidence: exact 2/8/12/128-room Node lifecycle and real workspace tests;
Chromium 128-room immutable publication in 23.2 ms and portable workspace commit in
145.5 ms with revision 1, one primitive, zero images, and exact scene kind.
AX-APP-068 passes repeated clear, closed/foreign rejection, and zeroed facade tests.
Production Chromium publishes all 128 editor nodes, renders 94/128 visible with
1,128 submitted triangles, saves the exact project command, remains static-mode safe,
and survives WebGL context recovery. The current 122-module standalone rebuild is deterministic.
