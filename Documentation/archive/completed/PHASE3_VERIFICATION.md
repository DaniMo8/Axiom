# Phase 3 scene pipeline verification

Status: PASSED with recorded performance limitation  
Date: 2026-08-02

## Delivered

- Strict bounded GLB 2.0 container validation.
- Multiple scene nodes, mesh primitives, and material/image references.
- Matrix and TRS node transforms with cycle/single-parent validation.
- Uint16 and Uint32 indexed geometry without forced expansion.
- Embedded PNG/JPEG decoding with explicit decoded-image ownership.
- Base-color-only immutable sRGB uploads; linear PBR data remains CPU-owned.
- Fixed scene graph storage and allocation-free world-transform updates.
- Stable reusable visibility queue with conservative non-uniform-scale spheres.
- `test.glb` as the production default model.
- Full GPU destruction and standardized context reconstruction.

## Automated evidence

- 72 tests pass after adding GLB corruption, multi-node/multi-primitive,
  hierarchy, material/image, decode ownership, Uint32 GPU, transform, culling,
  and partial-resource failure coverage.
- Strict TypeScript compilation passes.
- `test.glb` parses to 336,187 vertices, 1,783,767 Uint32 indices, one material,
  and three embedded JPEGs.
- Visibility measurement is recorded in
  `../../../Research/PHASE3_SCENES_VISIBILITY.md`.

## Browser evidence

- The default model renders with its embedded base-color image as 594,589
  triangles and reports approximately 38.4 MiB owned GPU storage.
- One of one instances is visible through the new queue.
- Stop produces byte-identical frames; start changes output.
- Standardized context loss/restoration rebuilds program, mesh, and texture and
  resumes rendering.
- The available browser automation viewport remained fixed at 1280x720 during
  this gate, so a new phone-size Phase 3 measurement is not claimed. The CSS is
  unchanged from the previously passed 390x844 gate, but that is regression
  evidence rather than a new measurement.

## Performance limitation

The automation browser sustained roughly 55–70 ms P95 while drawing the full
594,589-triangle asset. Correctness and lifecycle gates pass, but the provisional
60 Hz target does not. No false claim of 60 Hz readiness is made. Required
follow-up is measured LOD/meshlet generation or a dynamic-resolution contract;
resolution alone may not help if the workload is vertex-bound.

Phase 4 subsequently addressed this measured limitation with an approved
seam-locked load-time LOD. See `PHASE4_LOD_VERIFICATION.md`.

## Compatibility boundary

- WebGL 2 is required.
- Rendered nodes are restricted to rigid or uniform scale so `mat3(model)` is a
  correct normal transform. Scene graph and visibility math retain non-uniform
  transforms for a later precomputed normal-matrix contract.
- Required glTF extensions, sparse accessors, external images, animation,
  skinning, morph targets, and non-triangle primitives remain explicit errors.
