# blockout project-command research

Status: RESEARCH COMPLETE — IMPLEMENTATION NOT STARTED  
Updated: 2026-08-07

## Gap

AX-GEN-008 correctly requires every generated room prefab source key to resolve to a
durable project asset. A fresh Axiom project has no such asset. Weakening that invariant
would create scenes whose references cannot reopen. Injecting a hidden fake prefab asset
would misrepresent diagnostic geometry as authored content and complicate later rebase.

## Selected model

A blockout is a first-class generated scene kind with the same verified mission/layout,
room anchors, portals, navigation, bounds, conflicts, exact hashes, inverse command, and
workspace durability as a prefab scene, but with no asset read set. The project payload
declares `generator: "axiom.indoor.blockout.v1"` and retains each room's intended
`prefabSourceKey` as unresolved design intent. Promotion to a prefab scene is a later
explicit command that validates assets and preserves room provenance/UUIDs.

This keeps three states honest:

1. preview-only blockout — renderer state, not project state;
2. saved blockout — durable generated geometry intent with no false asset reference;
3. prefab-resolved scene — all source keys resolve and full prefab hierarchies compile.

## Transaction boundary

The command uses the already approved AX-GEN-009–011 edit owner and AX-PRJ-031 workspace
commit. Renderer preview is intentionally separate: the user may preview before saving.
If persistence fails, the preview remains explicitly unsaved; no project rollback is
needed. If preview engine creation fails, no project command is attempted.

## Gates

Exact undo/redo and hashes, empty read set, scene/room write set, missing project assets,
duplicate identities, mutation during digest, lifecycle, journal acceptance, workspace
checkpoint/recovery, and Chromium preview→save are mandatory. The function remains cold
editor work and may not run from the frame callback.

