# Typed Asset editor routing experiment results

Date: 2026-08-24  
Status: experiment passed; governance lifecycle intentionally not started

## Functional evidence

`node --experimental-strip-types --test experiments/candidates/AX-REQ-20260824-ASSETEDIT01/candidate/asset-editor-route.test.mjs`

- 6 tests passed, 0 failed.
- All eight priority editor kinds route deterministically.
- Every route retains the complete Asset ID and exposes `copy-asset-id`.
- Model/Prefab placement, typed assignment, validation blockers, and Audio/VFX runtime blockers are explicit.
- Missing sources and unknown kinds degrade honestly.
- Hostile descriptors reject, caller mutation cannot change output, and output is deeply frozen.

## Performance evidence

`node --experimental-strip-types experiments/candidates/AX-REQ-20260824-ASSETEDIT01/candidate/asset-editor-route.benchmark.mjs`

Environment: `win32-x64-node-22.21.0`; 20 warm-ups; 100 samples; 4,096 projections per sample.

| Measure | Result |
|---|---:|
| Median | 6.0188 ms |
| P95 | 6.6535 ms |
| Maximum | 6.9270 ms |
| Budget | < 25 ms P95 |
| Decision | Pass |

This is local experiment evidence, not an `AXCAPBENCH1` approval receipt.

## Repository checks

- `npm run typecheck:experiments` passed.
- `npm run experiments:verify` passed with 74 active benchmarks, 21 test oracles, 67 browser fixtures, zero rejected candidates, and two retired evidence files.

## Lifecycle boundary

No approved source, facade, catalog, evidence registry, Project lock, or game was changed. Catalog refresh remains blocked by stale AX-AST-135 evidence. After recovery, the next lawful step is a fresh discovery comparison followed by an official capability request or a recorded decision that this pure projection can be composed from an approved equivalent.

