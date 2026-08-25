# Phase 4 measured LOD function specifications

Status: AX-GEO-002 and AX-AST-008 APPROVED; clustering candidates REJECTED  
Date: 2026-08-02

## AX-GEO-001 — `createClusteredPrimitiveLod`

Status: REJECTED after browser visual testing; not exported or callable by the
application. Retained here as negative research evidence.

- Purpose: generate a deterministic lower-detail triangle primitive by grouping
  vertices only when position, normal, and UV quantization cells all match.
- Inputs: validated `ScenePrimitive`; integer position resolution `[4,256]`,
  normal resolution `[2,8]`, and UV resolution `[4,256]`.
- Output: a new primitive with interleaved averaged position/normal/UV vertices,
  normalized normals, valid Uint16 or Uint32 indices, unchanged material index,
  recomputed sphere, source/output counts, removed-degenerate count, and maximum
  positional cell-diagonal error bound.
- Topology: triangles whose remapped indices repeat are removed. Stable source
  vertex and triangle order is preserved. The function does not promise manifold
  preservation, so production integration requires visual and numeric gates.
- UV rule: UV bounds are quantized independently and participate in the cluster
  key, preventing unrelated texture coordinates from merging.
- Normal rule: three signed normal components participate in the cluster key;
  output averaged normals are renormalized. A near-zero average falls back to
  the first cluster normal.
- Failure: invalid parameters/data throw before returning; source is unchanged.
- Allocation: cold load only, O(vertices + indices) temporary and output memory.
- Complexity: expected O(vertices + indices) using a hash map.
- Compatibility: ECMAScript 2022.

## AX-AST-007 — `createSceneLod`

Status: REJECTED with AX-GEO-001 and removed from the callable source surface.

- Purpose: apply AX-GEO-001 independently to every scene primitive while sharing
  immutable nodes, materials, embedded/decoded images, and ownership metadata.
- Inputs: validated decoded scene; same three resolutions; minimum reduction
  ratio finite in `[0,0.95]`.
- Output: decoded scene with each candidate adopted only when its triangle count
  is at most `(1 - minimumReductionRatio)` times the source. Otherwise the exact
  original primitive is retained.
- Ownership: decoded images are shared, not duplicated or closed. The returned
  scene becomes their single application owner.
- Failure: any primitive failure aborts without closing source images.
- Allocation: load-time only.

## AX-GEO-002 — `createEdgeCollapsePrimitiveLod`

Status: APPROVED.

- Purpose: experiment with topology-local simplification by collapsing disjoint
  triangle edges in deterministic batches.
- Inputs: validated primitive; target triangle ratio finite `[0.1,0.95]`;
  maximum passes integer `[1,8]`; minimum endpoint normal dot `[0,1]`;
  maximum UV endpoint distance `[0,4]`; maximum edge length as a fraction of the
  primitive bounding-box diagonal `(0,0.25]`.
- Selection: each triangle proposes its shortest eligible edge. A vertex may
  participate in at most one collapse per pass. Only indexed neighboring
  vertices can merge; arbitrary spatially coincident surfaces cannot merge.
- Seam rule: every vertex whose exact position is shared by another vertex is
  locked. This preserves independently indexed UV and hard-normal boundaries.
- Attribute rule: endpoints must pass normal-dot and UV-distance gates. The
  survivor receives averaged position/UV and a normalized averaged normal.
- Topology rule: every index is remapped; resulting repeated-index triangles are
  removed; unused vertices are compacted after each pass.
- Output: same metadata as AX-GEO-001 plus pass count and maximum individual
  collapse distance. It may stop above the target when constraints prevent safe
  progress.
- Allocation/complexity: cold load only; O(passes × (vertices + indices)); no
  global edge heap or adjacency object graph.
- Verification: seam locking removed the pinholes seen in both clustering
  candidates; numeric, deterministic, ownership, and real-browser gates passed.

## AX-AST-008 — `createEdgeCollapsedSceneLod`

Status: APPROVED.

- Purpose: apply AX-GEO-002 to every primitive while preserving scene topology,
  material/image references, and decoded-image ownership.
- Inputs: decoded scene; all AX-GEO-002 parameters; minimum accepted triangle
  reduction ratio finite `[0,0.95]`.
- Output: scene sharing nodes/materials/images with source. A simplified
  primitive is adopted only when it meets the minimum reduction; otherwise the
  exact source primitive is retained.
- Ownership: decoded images have one continuing application owner and are never
  duplicated or closed by this function.
- Allocation: cold load only; failed/rolled-back candidate temporaries become
  unreachable before production GPU creation.

## Approval gates

- Empty/invalid parameters, Uint16/Uint32, deterministic output, source
  preservation, degenerate removal, normal normalization, UV-seam separation,
  bounds, and rollback tests.
- Real `test.glb` generation time, peak/output byte estimates, reduction ratio,
  error bound, and browser frame-time comparison.
- No production integration unless triangle reduction is material and the model
  remains visually recognizable without obvious holes or texture collapse.
