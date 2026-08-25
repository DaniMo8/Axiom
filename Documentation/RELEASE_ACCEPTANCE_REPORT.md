# Axiom rewrite release acceptance

Status: Phase 3 software acceptance complete  
Updated: 2026-08-26

## Release boundary

The release candidate consists of the editor, native `.axiom2` Project workflow, validated four-domain capability set, Summit Rush reference Project, deterministic standalone output, Blender bridge instructions and documented fallbacks. `Documentation/ARCHITECTURE.md`, `Documentation/CREATING_A_GAME_WITH_AXIOM.md`, and `Documentation/MIGRATION_NOTES.md` are the canonical architecture, creation, and migration entry points.

## One-command acceptance

Run:

```text
npm run release:verify
```

The command is read-only with respect to approval-bound catalog and evidence files. It verifies the recoverable archive, checked-in validated catalog, governance and classified production closure, build and type checks, Assets and rigs, experiments, complete automated tests, standalone reproducibility, real-browser behavior, and focused native Project/reference/standalone golden games.

## Current evidence

- The workspace archive authority currently verifies every recorded entry and performs no deletion or overwrite.
- Generated publication-inventory formatter residue has been moved into the recoverable archive with its exact original path, size, and digest.
- Workbench route persistence reads legacy `world` layouts but version 3 writes only the creator-facing `scene` route.
- Governance verifies approved imports, public contracts, private helper contracts, reachability and source classification.
- All three roadmap phases are complete. The complete automated suite, native Project corpus, reference games and standalone runtime pass.
- Capability evidence v3 binds structural, directive, API, dependency, focused-test, compiler, TypeScript-package and Git provenance digests.
- The 2026-08-24 formatter incident is rebaselined as current semantic authority without claiming unavailable historical equality or independent review.
- Cross-platform repeat-build and accessibility-tree evidence run in `.github/workflows/phase3-platform-evidence.yml`.

## Ongoing release evidence

Windows local verification is complete. The GitHub matrix publishes repeat-build receipts for Windows, macOS and Linux after each push. Human screen-reader sessions remain optional release QA because the release gate verifies the accessibility tree, names, roles, focus, status relationships and every creator workflow automatically.

Legacy Project v1 remains read-only migration input; reachable creator writes, checkpoints, rollback and Save are v2. Compatibility readers remain until their last supported source is retired. Any future gate failure preserves the prior release candidate and must not be silently waived.
