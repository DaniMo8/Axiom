# Axiom archive inventory — 2026-08-23

This is a recoverable archive, not a deletion set. Paths were moved only after a reference audit. Restore an entry by moving it back to its `Original path`.

The machine-readable authority is `archive.manifest.json`; verify it with `node tools/workspace-archive.mjs verify`. Archive and restore commands are dry-run by default and require an explicit `--apply`. Entries whose original path was never recorded are evidence-only and cannot be restored.

| Original path | Archived path | Files | Bytes | Aggregate SHA-256 | Reason |
|---|---|---:|---:|---|---|
| `.tmp-light-corpus/` | `generated-residue/browser-profile-corpus/` | 147 | 6,496,138 | `4e1fbc78e06baabb5bae3a6d7f1e70be9f9e36fbf85ccacbef4f5169a5c68ae5` | Abandoned browser automation profile; no production, test, or tool reference. |
| `.uv-cache/` | `generated-residue/uv-download-cache/` | 1,766 | 48,320,673 | `68503371ec55d2194c90399233d463e0797703a250596eeb58ce90de79cfeb3b` | Regenerable package-download cache; installed Blender bridge remains in `.uv-tools/`. |
| three malformed-name root directories | `empty-test-residue/empty-01..03/` | 0 | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | Empty thumbnail-test residue. Directory shells are retained for recovery evidence. |
| `Documentation/PROPOSED_ARCHIVE_INVENTORY.md` | `superseded-plans/PROPOSED_ARCHIVE_INVENTORY.md` | 1 | 2,277 | `3a0c9635f5dcf069377e52147871187cfc3eecf3e6c175f0d2a27ac8cb7c136f` | Superseded proposal after this audited archive was executed. |

The aggregate directory hashes were calculated from each file's relative path, byte length, and SHA-256 in ordinal path order before the move.

## Deliberately retained

- `src/demo/` is production-classified and supplies templates, scoring, readiness, and conformance behavior.
- `experiments/` contains test oracles, package-script targets, browser fixtures, and performance evidence.
- Top-level Research documents remain linked validation evidence. Existing `Research/archive/` and `Documentation/archive/` are already archived in place.
- Root GLBs and `assets/workbench/` are governed test, browser, Blender, and standalone fixtures.
- Stale manifest references to the already-absent prototype inputs `assets/game1.glb` and `assets/game2.glb` were removed; governed pool-workbench outputs remain.
- `dist/`, `dist-experiments/`, `node_modules/`, and `.uv-tools/` remain operational. They are generated or installed, but are currently referenced by normal workflows.
- Current standalone HTML, manifest, and SHA files remain release witnesses.
