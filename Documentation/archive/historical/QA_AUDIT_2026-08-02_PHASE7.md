# Full repository QA audit — Phase 7 baseline

Status: FINDINGS RECORDED — REMEDIATION NOT STARTED  
Date: 2026-08-02

## Scope and baseline

Every project-owned file was inventoried: source, tests, tools, HTML/CSS,
configuration, assets, experiments, documentation, research, generated build
output, and installed dependencies. `dist` and `node_modules` were classified as
generated/dependency state rather than authored source.

| Measurement | Result |
|---|---:|
| Authored/non-generated files | 126 |
| TypeScript files | 58 |
| Documentation/research files | 47 |
| Automated tests | 104 passing |
| Governed exports | 91 |
| Production dependency vulnerabilities | 0 reported |
| Generated `dist` files | 32 |

## Production path

The live entry point is `index.html` -> `dist/src/app/main.js` ->
`src/app/main.ts` -> `glb-scene`, `scene-lod`, and `scene-engine`, with their
math, animation, scene, render, diagnostics, GPU, and platform dependencies.

The following source families are not reachable from the production entry:

- `src/app/engine.ts`: Milestone 1 cube engine.
- `src/app/textured-engine.ts`: Phase 2 single-mesh textured engine.
- `src/assets/gltf-load.ts` and `src/assets/gltf-mesh.ts`: Phase 2 embedded-gltf
  loader superseded by the GLB scene loader.
- `src/geometry/cube.ts`: Milestone 1 asset.
- Basic/textured program and mesh functions retained in
  `gpu/webgl-resources.ts` and `gpu/textured-resources.ts` for historical tests.
- Several core, fixed-clock, ray, and collision foundations are tested but not
  composed by the current application.

These are not all worthless, but their status is ambiguous. Historical engine
implementations should not remain indistinguishable from live production code.

## Priority findings

### Critical process and truthfulness

1. `tsconfig.json` includes only `src/**/*.ts`. Tools and tests execute with
   Node's type stripping but are not type-checked. Type errors in the rigging
   pipeline or tests can pass `npm run check`.
2. `ARCHITECTURE.md` describes a fixed-step simulation as current behavior.
   Production currently advances animation directly from clamped render elapsed
   time; `fixed-clock.ts` is not used.
3. `PERFORMANCE_BUDGETS.md` remains version 0.1/provisional despite multiple
   measured approvals.
4. `APPROVED_FUNCTIONS.md` says registry version 6.0.0 although Phase 7 and 91
   exports are recorded.
5. Phase 6 parser/runtime/rig documents still say provisional or not approved
   after production playback approval. The Phase 6 human amendment says
   `test.glb` remains the production default, contradicting `main.ts`.
6. The previous completed audit claims every authored file has a distinct live
   role; the current reachability review disproves that claim.

### Rendering and animation correctness

1. Frustum culling uses bind-pose primitive spheres. General animations can move
   vertices outside those bounds and be culled while visible. The current idle
   clip is small enough to hide the defect.
2. The skinned normal path uses `mat3(model * skin)` rather than an inverse
   transpose. Animated/non-uniform scale can produce incorrect lighting.
3. Skinned LOD is disabled because edge collapse does not remap joint influences.
   The active model therefore renders 312,920 triangles instead of using the
   static LOD reduction.
4. Only the first animation clip is used; the UI labels `Human · Idle` and the
   duration statically. Clip selection, transitions, blending, and root motion
   are not implemented.
5. Seek value 1.0 maps to exact clip duration, which the looping sampler maps to
   frame zero. This is mathematically consistent for a loop but surprising for
   a timeline endpoint and is not documented in the UI.
6. Timeline synchronization uses the CSS `:active` state to avoid overwriting a
   drag. Keyboard manipulation and some pointer states need explicit scrubbing
   ownership.

### Loader, material, and resource gaps

1. A response without `Content-Length` is fully buffered before the 256 MiB
   check. The fetch path needs a bounded streaming reader and abort behavior.
2. The documented combined decoded-animation payload ceiling is not explicitly
   accumulated or enforced.
3. glTF texture samplers are ignored. Wrap and filter modes therefore do not
   follow asset intent.
4. Alpha modes/cutoff, occlusion, emissive, vertex colors, tangents, morph
   targets, and secondary UVs/influences are unsupported. Unsupported properties
   are not always rejected, so some assets may render incorrectly rather than
   fail clearly.
5. The loader rejects every required extension and external resource. This is a
   valid restricted subset but conflicts with the stated maximum-compatibility
   goal unless capability tiers are documented.
6. The fixed 32-joint uniform palette fails otherwise valid larger skins only
   during engine construction. Loader capability reporting is absent.
7. Image decode is sequential. Parallel bounded decoding has not been measured.
8. Additional joint/weight buffers were added to the generic indexed-mesh
   destructor, but exact-once destruction of those optional owners lacks a
   dedicated test.

### Maintainability and redundancy

1. Several core production files are compressed into extremely long physical
   lines: `textured-engine.ts` reaches 2,284 characters; `glb-scene.ts` 1,669;
   `pbr-resources.ts` 1,373; `scene-engine.ts` 1,218. This conflicts with the
   extreme-documentation/readability goal and makes reviews error-prone.
2. GLB accessor validation is duplicated between mesh and general animation/
   skin readers. The old glTF reader contains a third implementation.
3. There are three application engines and three shader generations in `src`.
4. Forty-seven documentation/research files preserve valuable evidence but lack
   a current index separating canonical truth from historical records.
5. Experiment pages are retained without a manifest identifying reproducible,
   superseded, or removable experiments.
6. Asset hashes were measured but are not stored in a machine-checked manifest.
   `human-rigged.glb` reproducibility is not checked byte-for-byte against the
   rigging tool output.

## Testing gaps

- No automated DOM/pointer/lifecycle test is part of `npm run check`.
- `createSceneEngine` and `runSceneEngineFrame` have no fake-WebGL unit harness.
- Real shader compile/link and context recovery are manual browser gates.
- No mutation/fuzz corpus for GLB offsets, accessors, animation graphs, or image
  references beyond hand-selected fixtures.
- No allocation tripwire verifies the zero-allocation frame claim.
- No automated performance runner records browser/GPU/viewport/sample metadata.
- Mobile/touch, high-DPI extremes, reduced motion, keyboard-only control, and
  WebGL capability floors are not part of a repeatable matrix.

## Asset integrity observed

| Asset | SHA-256 |
|---|---|
| `human.glb` | `C1D1E01398E7E36045AC3B1E301B66E7BA16088063B0D474AB2B2E1A4C8D976B` |
| `human-rigged.glb` | `11DE525D1B6ED64C16AC1F074AC3DD4F1723FA58664A6F9955D1F4DE797177A4` |
| `test.glb` | `46581F898E5DB3998DF3C0BB06D4A6085AF21C69C391888D7B091AF24C208014` |
| `assets/checker-plane.gltf` | `66C00F436E6E9CF86F11BEFE5797F22CB43F547C12E678D3A29EC78870B3539B` |

## Disposition recommendation

Do not delete historical code blindly. First create a production reachability
manifest, migrate any unique tests, then either remove superseded engines or move
them to a clearly excluded `archive/` tree. Canonical documents should stay at
top level; superseded evidence should be indexed as historical. The prioritized
execution order is maintained in the repository root `TODO.md`.

