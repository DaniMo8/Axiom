# Phase 3 release cleanup audit

Status: Active audit  
Updated: 2026-08-26

## Completed foundations

- The creator model and current guides use Game, Scene, Asset, and Data. `World` remains permitted only for internal implementation identifiers, historical evidence, and compatibility contracts.
- Recoverable cleanup is append-only and no-overwrite through `AXWORKSPACEARCHIVE1`; `npm run archive:verify` checks every recorded byte inventory.
- The publication-inventory formatter probe was moved from the workspace root to `Archive/2026-08-26/generated-residue/pubinv-formatter-probe.ts`; its original path, 16,463-byte size, and exact SHA-256 are recoverable from the canonical manifest.
- Migration adapters have an explicit retention rule in `MIGRATION_NOTES.md`; none are removed while their source remains supported.
- Production source and tooling classification is enforced by governance. The documentation routing index distinguishes canonical documents from archived evidence.
- Canonical architecture, game-creation, migration, and acceptance documents exist and are linked below.
- `npm run release:verify` names the complete catalog, governance, core, browser, standalone, archive, and golden-game acceptance path.

## Outstanding cleanup

- Internal filenames and public contracts containing `world` cannot be mechanically renamed without a versioned compatibility migration. Creator-facing occurrences must be reviewed independently from those stable implementation identifiers.
- Dated research and experiments that still supply capability evidence cannot be bulk-archived merely because of age. Each must first be classified as active evidence, completed evidence, rejected candidate, or generated residue and receive a verified recovery manifest.
- Final acceptance remains blocked by the unchecked Phase 3 sections preceding Release cleanup and by any unavailable browser or cross-platform gate.

## Canonical release documents

- `ARCHITECTURE.md`
- `CREATING_A_GAME_WITH_AXIOM.md`
- `MIGRATION_NOTES.md`
- `RELEASE_ACCEPTANCE_REPORT.md`
- `WORKSPACE_ARCHIVE_SPECIFICATION.md`
