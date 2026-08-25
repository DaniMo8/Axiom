# Milestones 8–11 cleanup tranche verification

Status: PASSED — REMAINING ROADMAP ITEMS RETAINED IN TODO  
Date: 2026-08-02

## Completed in this tranche

- Strict production, test, tooling, and experiment TypeScript checks using
  self-written Node declarations.
- Canonical documentation, registry version, architecture, performance, and
  Phase 6 status corrections.
- Documentation routing index and production-module manifest.
- Removal of the Phase 1/2 application engines, embedded-gltf loader, single-mesh
  parser, cube source, and their obsolete loader tests.
- Conservative always-visible policy for skinned instances until measured
  animated bounds are implemented.
- Inverse-transpose skinned normal transformation.
- Explicit timeline endpoint and keyboard-focus ownership behavior.
- Exact-once optional skin-buffer destruction test.
- Bounded streaming GLB response reader and cumulative animation payload limit.
- SHA-256 asset manifest verified by every complete check.

## Result

| Gate | Result |
|---|---:|
| Live governed exports | 77 |
| Automated tests | 95 passing |
| Shipped assets verified | 4 |
| Authored TypeScript configurations | 4 passing |
| Browser frame P95 | 7.10 ms |
| Browser GPU time | 0.17 ms |

The removed functions remain as historical `RETIRED` records, not callable
approvals. Remaining work—optimized animated bounds, consolidated accessors,
automated browser CI, multi-clip animation, skin-aware LOD, broader materials,
simulation, scene scale, and compatibility—is not falsely marked complete.
## 2026-08-02 continuation

- Retired AX-GPU-003/005/006/009/010/011 and removed their unused production
  implementations; retained shader compilation/linking, scene mesh ownership,
  and exact-once destruction.
- Consolidated mesh, skin, and animation accessors behind one bounds/alignment/
  stride/normalization validator. Added incompatible bufferView-target and
  illegal normalization rejection fixtures.
- Approved AX-TOOL-RIG-003 and added a constant-scratch byte-for-byte rebuild of
  `human-rigged.glb` to the mandatory `npm run check` gate.
- Khronos glTF 2.0.1 conformance basis:
  `https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html`. The consolidated
  validator follows its component alignment, stride, normalization, sparse,
  and bufferView target rules for Axiom's explicitly supported subset.
- Final gate: 71 governed exports, four verified assets, 18,587,688 generated
  rig bytes identical, all TypeScript targets clean, 90/90 tests passing.

## Production browser smoke evidence

- Real WebGL2 shader compile and visible animated pixels passed at the desktop
  viewport using `human-rigged.glb`.
- Playback pause, normalized seek to 0.75, 2.0x speed selection, stop/start,
  and forced WebGL context loss/restoration passed in the production UI.
- Post-restoration diagnostics: 1/1 visible, 312,920 triangles, 77.0 MiB GPU
  estimate, 200% scale, 7.00 ms frame P95, 0.19 ms GPU.
- This is current browser evidence, not yet the repository-owned repeatable
  automation required to close Milestone 12.
