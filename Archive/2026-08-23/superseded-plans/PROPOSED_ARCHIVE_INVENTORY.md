# Proposed final archive inventory

Status: PROPOSAL ONLY — NO FILES MOVED OR DELETED  
Updated: 2026-08-13

## Safety rules

1. Generate a path, byte-length and SHA-256 inventory before moving anything.
2. Preserve source, tests, tools, manifests, lockfiles, fixtures, user projects and
   current release artifacts in operational locations.
3. Move evidence; do not rewrite or delete dated measurements.
4. Update explicit Markdown references in the same transaction as each move.
5. Run reference, governance, type, test, build and standalone reproducibility gates
   before and after each batch. Roll back the complete batch on any difference.

## Proposed structure

- A future Documentation “current” group: routing index, charter, architecture, registries,
  testing policy, budgets, compatibility matrix, completed summary, final audit and
  external-certification roadmap. This is a future layout; current paths remain
  authoritative until a separately verified move.
- Documentation archive milestone groups M01 through M36: completed detailed specifications
  and verification records, grouped by milestone.
- A Documentation archive audit group: dated QA and audit snapshots.
- A Documentation archive rejected group: rejected or superseded designs.
- Research archive milestone groups M01 through M36: research and experiment results consumed
  by completed milestones.
- The existing Research historical archive: superseded broad reports and dated snapshots.
- A future quarantined-orphans group: unreferenced assets with provenance and hashes;
  the former Hub title model was removed when the test GLB set was retired.
- A future generated-output group: optional home for reproducible `dist/` and
  `dist-experiments/`, only after build/test paths are updated and verified.

## Must remain operational

`src/`, `tests/`, `tools/`, `types/`, `experiments/`, `projects/`, package and
TypeScript files, `production-modules.json`, `assets.manifest.json`, all six governed
regression fixtures, `index.html`, `styles.css`, `OPEN_ENGINE.cmd`, and the current
standalone HTML/manifest/SHA witness.

The two `MILESTONE10_ANIMATED_BOUNDS_RESULTS.json` files are distinct benchmark
runs, not duplicates. Preserve both with provenance labels when reorganizing them.
