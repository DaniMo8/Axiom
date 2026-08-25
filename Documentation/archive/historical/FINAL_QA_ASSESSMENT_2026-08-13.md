# Axiom final QA assessment

Status: REMEDIATION IN PROGRESS — HISTORICAL FINDINGS RETAINED  
Date: 2026-08-13

This assessment consolidates independent read-only reviews of production runtime,
tests/tooling/release artifacts, documentation/research, and the root filesystem.
No folder was moved or deleted during review.

## Release verdict

Archival is not yet safe. The rebuilt standalone is 45,010,464 bytes across 162
modules, SHA-256
`03f67c46dcc505d2d0e107698bbc6440b481bb528e5f64a3e7036af841b0407a`;
all 165 witness inputs match and governance passes with 796 exports. Release-set
rollback, root verification, documentation reconciliation, bfcache ownership, and
bounded thumbnail remediation are complete. Authored-scene round-trip and complete
subsystem failure atomicity remain release blockers; the findings below are retained
as the discovery record and are tracked by current status in `TODO.md`.

## P1 — must fix before archival

1. **New/Open can publish split project/runtime authority.**
   `src/app/project-ui.ts` publishes a changed workspace before the scene-change
   callback completes. `src/app/main.ts` resets game-data, trigger, AI, physics,
   flow, terrain, and asset ownership before default decode/GPU replacement, while
   its failure path restores only renderer/asset-override portions. A later failure
   can leave the old visible scene paired with new project subsystems. Candidate-
   first preparation or an exact rollback owner is required and must be failure-
   injected at every stage.

2. **Portable projects do not round-trip the authored scene.**
   Save persists game data and triggers, but not the active scene/model, editor
   transforms, camera/world state, terrain, animation overrides, or AI/physics
   authoring. Open always reconstructs the embedded default scene and uses only the
   first scene ID. A portable Save is valid but cannot restore the authored visual
   project. A versioned bounded scene-authority schema, migration, transactional
   Save/Open integration, and exact round-trip tests are required.

3. **Standalone HTML/hash/manifest publication is not set-atomic.**
   `tools/build-standalone.mjs` publishes hash and manifest before HTML. Cancellation
   or final rename failure can leave sidecars describing an unpublished artifact.
   Publish a versioned release directory behind one atomic pointer or implement
   backup/rollback across all three outputs, with failure injection after every
   publication step.

4. **The canonical release gate does not verify the root standalone.**
   `npm run check` tests disposable standalone outputs but neither rebuilds nor
   verifies the checked-in root HTML/hash/manifest set. Add a read-only release gate
   that independently composes expected bytes, checks the root HTML, sidecars,
   witness inputs and input digest, and fails on stale or tampered release files.

## P2 — fix during remediation

- Add generated standalone-over-HTTP browser verification, including New/Open,
  animation transition, rendering and clean logs; the legacy browser gate currently
  targets only the modular page.
- Handle `pagehide` with `PageTransitionEvent.persisted` or reinitialize on
  `pageshow`; current teardown can return from back-forward cache into closed owners.
- Make thumbnail capture non-fatal after scene publication, or move it before the
  irreversible commit. A thumbnail error currently reports activation failure while
  leaving the new scene active.
- Bound thumbnail readback to preview dimensions. Full drawing-buffer RGBA readback
  can allocate heavily and stall high-DPI/large viewports.
- Move teardown authority earlier or make startup globally transactional so an
  initialization exception cannot strand already-created owners/listeners.

## Documentation blockers

- `README.md` describes Milestone 19 as current and does not clearly route direct-
  file users to the generated standalone.
- `Documentation/AUDIT.md` is labelled authoritative but reports an obsolete
  122-module/9,733,254-byte/690-test state and obsolete document counts.
- `Documentation/PENDING_FUNCTIONS.md` classifies several production M24–M36
  systems as pending/research-only.
- `Documentation/INDEX.md` calls approved production M25 trigger work unapproved.
- Status headers in M21, M22, M25, M27 completion, multiple M28 specifications,
  M35, and M36 research are stale.
- `TODO.md` correctly says local work is complete but retains historical `[~]`
  research and “implementation blocked” language. The active TODO should contain
  only remediation and external certification; preserve the old roadmap as archive.
- Active Research contains consumed milestone material still labelled as pre-
  implementation. It requires immutable archival/provenance labels.

## Filesystem disposition

Do not delete or move in the remediation pass:

- `src`, `tests`, `tools`, `types`, manifests, package/TypeScript files;
- root release HTML, manifest and SHA sidecar;
- the historical animation, checker, human, test and material regression fixtures;
- `projects/`, which is user-owned.

Potential archival items requiring an inventory first:

- completed milestone specifications and consumed research;
- dated/superseded audits and rejected experiments;
- reproducible `dist` and `dist-experiments`, only after build paths are updated;
- the former unmanifested Hub title model (26,100,452 bytes), quarantined
  with provenance rather than deleted.

The two `MILESTONE10_ANIMATED_BOUNDS_RESULTS.json` files are not duplicates; they
contain different measured reruns and require dates/provenance before archival.

## Required archive procedure

1. Complete and verify P1/P2 remediation.
2. Rewrite current canonical documents and reduce active TODO to external targets.
3. Produce a source→destination archive plan and SHA-256 inventory.
4. Validate every documentation link, manifest reference, test fixture, build path,
   and package command against the proposed moves.
5. Move files without deleting them; keep rollback inventory.
6. Rerun governance, typecheck, assets, rig, 984+ tests, modular browser, standalone
   browser, release verification, and direct-file manual gates.
7. Publish the final archive manifest and only then consider removing generated or
   quarantined material in a separately approved cleanup.
