# project/scene synchronization specifications

Status: APPROVED AND PRODUCTION-INTEGRATED  
Version: 1.2.0  
Updated: 2026-08-13

Research: `../Research/PROJECT_SCENE_SYNCHRONIZATION_RESEARCH.md`.

`ProjectUiChange` is a frozen exact-key record `{ kind: "new" | "open",
projectId: string, revision: number }`. `projectId` is lowercase UUIDv7 and revision
is a safe integer `0..Number.MAX_SAFE_INTEGER` copied from the already-published
workspace project. `ProjectUiChangePublisher` is `(change: ProjectUiChange) =>
Promise<void>`.

## AX-APP-069 — `setProjectUiChangePublisher`

Signature: `(ui: ProjectUi, publisher: ProjectUiChangePublisher | null) => void`.

Installs, atomically replaces, or removes the sole New/Open publisher on a live
AX-APP-023 owner. Foreign/closed owners, non-functions, and changes while a project
operation is busy reject before mutation. It performs no callback itself.

Before AX-PRJ-027 or AX-PRJ-028, AX-APP-023 exports an exact private rollback bundle.
After the workspace operation publishes the candidate project,
AX-APP-023 creates one frozen exact change and awaits the publisher while retaining
its existing busy fence. The event is never sent for Save, startup restore, failed
New/Open, or a removed publisher. Callback success precedes the normal success
status. Callback failure reopens the exact rollback bundle, publishes one additional
frozen `kind:"open"` restoration event, and reports the original failure only after
workspace and runtime restoration succeed. If restoration itself fails, status
reports both the synchronization and rollback failures and the operation remains
explicitly degraded rather than claiming success. The rollback bundle is private,
bounded by the existing 64 MiB export ceiling, and released after the operation.
Closing during either await prevents later DOM updates.

AX-APP-024 clears the publisher reference during teardown. Complexity `O(1)` plus
publisher work; one small cold event allocation; no frame-loop work.

## Production adapter contract

Main registers AX-APP-069 only after renderer, editor, override, and generator owners
exist. For New/Open it builds a replacement SceneEngine from the immutable embedded
default asset, binds its rig override, commits AX-APP-063 using the project first-scene
UUID as target token, replaces the editor scene, then clears generated preview
ownership. Failure destroys only the replacement and restores prior override state.

## Acceptance

- successful New and Open each publish once with exact post-operation identity/revision;
- publisher failure restores exact prior export bytes and publishes one restoration
  event; rollback-publisher failure is explicit and never reports normal success;
- Save/startup/failure/removal publish zero events;
- publisher replacement, busy reentrancy, rejection containment, close-during-await,
  foreign/closed lifecycle;
- production generated-scene → New and → Open first-frame handoff, default animation,
  editor hierarchy, context recovery, project identity, and no stale Save;
- full tests, governance, deterministic standalone, and Chromium keyboard/pointer.

Foundation evidence: exact New/Open/removal/replacement/busy/rejection/lifecycle Node
tests and Chromium post-operation UUIDv7/revision publication pass.

Production evidence: generated static blockout → New reloads a fresh immutable
`animation.glb` owner, atomically restores the three-node skinned hierarchy and all
20 clips, clears generator ownership and Save authority, publishes the new project,
and survives WebGL context recovery. The validated Open event uses the identical
publisher/adapter path; native chooser population remains a manual browser boundary.
