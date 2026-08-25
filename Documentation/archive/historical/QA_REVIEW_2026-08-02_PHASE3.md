# Full repository QA review — Phase 3 entry

Status: findings recorded; remediation in progress  
Date: 2026-08-02

## Baseline evidence

- All 59 tests pass.
- Strict TypeScript compilation passes.
- Governance reports 50 contracted exports and no unapproved application
  imports.
- Every project-owned source, test, document, research note, tool, experiment,
  HTML/CSS file, asset, generated-output policy, and package manifest was
  inventoried.

## Findings

### Must fix for the requested milestone

1. The production loader is JSON glTF-only and has no GLB chunk parser.
2. The loader supports exactly one mesh and primitive and ignores scene nodes.
3. Only unsigned-16 indices are accepted. `test.glb` correctly uses unsigned-32
   indices for 336,187 vertices.
4. Asset images, textures, samplers, and PBR material references are not loaded.
5. Approved frustum queries are not connected to a reusable render queue.
6. The current shader transforms normals with `mat3(model)`, which is only
   correct for rigid or uniform-scale transforms. Phase 3 now enforces that
   rendering boundary; inverse-transpose normal matrices remain a later contract.
7. The current application hard-codes a generated checker texture and one draw.

### Governance and maintainability

1. `textured-engine.ts` is excessively compressed, making ownership and failure
   paths unnecessarily difficult to review. Its Phase 3 replacement must use
   normal formatting and focused helpers.
2. Registry verification matches names and IDs anywhere in Markdown rather than
   parsing APPROVED rows. This can admit a false positive and needs hardening.
3. Browser application functions have no direct automated lifecycle test file;
   their evidence is manual browser verification. Phase 3 keeps the browser gate
   but adds isolated resource and queue tests.
4. `dist/` and `node_modules/` are correctly ignored generated/dependency data.
   The TypeScript package is development-only; runtime remains dependency-free.

### File disposition

- `test.glb`: retained and promoted to the default integration model.
- `assets/checker-plane.gltf`: retained as a tiny deterministic regression asset.
- The former texture probe page/module was removed after the replacement decoded-
  image upload path passed real-browser rendering and context reconstruction.
- `src/app/engine.ts`: retained as the verified untextured fallback/reference
  until the Phase 3 application supersedes it without regression.
- `experiments/optimization-lab.ts`: retained because its measured results are
  recorded and it remains the reproducible benchmark source.

## `test.glb` profile

- GLB 2.0, 21,847,308 bytes.
- One scene/root/node/mesh/primitive, identity node matrix.
- 336,187 vertices and 1,783,767 unsigned-32 indices.
- One opaque, double-sided metallic/roughness material.
- Three embedded JPEG images: base color, metallic/roughness, and normal.
- No required extensions.

The generalized multi-node/multi-primitive behavior must therefore be proved by
synthetic fixtures in addition to rendering this real asset.
