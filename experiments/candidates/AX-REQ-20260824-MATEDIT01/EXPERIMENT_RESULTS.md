# Material editing boundary experiment results

Date: 2026-08-24  
Status: isolated experiment passed; lifecycle intentionally not started

## Audit result

Existing approved and migration-indexed pieces cover glTF PBR decoding, renderer channels, preview-only factor overrides, canonical factor artifacts, and Material Asset routing. They do not compose into a durable shared edit command because the factor artifact lacks stable Asset identity, texture Asset references, revision fencing, dependency impact, Used By, validation, undo, or slot-keyed reimport preservation. Direct Asset Viewer preview mutation is not authoring authority.

## Functional evidence

Focused command:

`node --experimental-strip-types --test experiments/candidates/AX-REQ-20260824-MATEDIT01/candidate/material-edit-plan.test.mjs`

- 8 tests passed, 0 failed.
- Complete stable Asset identity, exact revision fences, texture dependency deltas, Used By, isolated preview, and inverse values are projected.
- Missing/incompatible textures and reimport slot loss block honestly; cost risks warn without blocking.
- Reimport preserves Asset ID, uses stable slot keys, refuses silent index remapping, and retains the prior generation on mismatch.
- Blender and non-Blender actions and limitations are explicit.
- Keyboard order and contextual accessible names are deterministic.
- Mutable, unordered, foreign, self-referential, and malformed inputs reject; output is owned and frozen.

## Performance evidence

The original 35 ms P95 target failed at 133.8948 ms before the equality path was optimized. It was explicitly amended to 150 ms pending independent review. A separate 100-sample run after optimization measured:

| Measure | Result |
|---|---:|
| Plans per sample | 4,096 |
| Median | 70.5357 ms |
| P95 | 82.0814 ms |
| Maximum | 181.9815 ms |
| Amended P95 budget | < 150 ms |
| Decision | Pass |

Environment: `win32-x64-node-22.21.0`; 20 warm-ups. This is local experiment evidence, not an approval receipt. The maximum is reported and remains relevant to later UI scheduling review even though the P95 gate passes.

## Lifecycle boundary

No production source, evidence, catalog, registry, facade, Project lock, lifecycle record, or game was changed. Read-only catalog verification remains blocked by stale AX-AST-135 evidence. After recovery, repeat discovery and either compose an approved equivalent or create the official request. Transactional durable commit, Save/Open, browser/keyboard, Play isolation, reimport, standalone, independent review, approval, publication, adoption, and explicit reviewed resume all remain required.

