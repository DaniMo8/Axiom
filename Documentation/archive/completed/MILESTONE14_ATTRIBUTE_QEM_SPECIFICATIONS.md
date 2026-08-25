# Milestone 14 attribute-aware pose LOD specification

Status: APPROVED FOR ISOLATED IMPLEMENTATION — PRODUCTION BLOCKED  
Date: 2026-08-06

## Design decision

Greedy endpoint retention and geometric crease locking both failed the measured
`human-rigged.glb` gate. The replacement uses accumulated quadrics for surface
geometry and explicit bounded attribute/deformation penalties. It is a cold
asset-compilation function; the game loop may never invoke it.

## Proposed AX-GEO-006 — createPoseAwareAttributeLod

`createPoseAwareAttributeLod(source, poseJointMatrices, poseCount,
targetTriangleRatio, maximumPositionError, maximumNormalRadians,
maximumUvDistance, maximumInfluenceDistance): EdgeCollapsePrimitiveLod`

Inputs:

- `source`: one validated indexed triangle `ScenePrimitive` with exactly one
  four-slot skin set, finite unit normals, and finite UV0.
- `poseJointMatrices`: contiguous `Float32Array` of affine matrices ordered
  pose, joint, 16 components. Joint count is inferred from the largest used
  joint plus one. Every pose contains the same joint count.
- `poseCount`: integer `[1,32]`; pose zero must be bind pose.
- `targetTriangleRatio`: finite `[0.1,0.95]`.
- `maximumPositionError`: finite model-space distance `(0,1e6]`.
- `maximumNormalRadians`: finite `[0,pi/2]`.
- `maximumUvDistance`: finite `[0,4]`.
- `maximumInfluenceDistance`: finite L1 distance `[0,2]`.

Output:

- Owned compact `EdgeCollapsePrimitiveLod` with deterministic topology,
  normalized normals, four normalized influences, preserved material, bounds,
  source mapping, and conservative accumulated position metadata.
- Source, pose storage, and all caller ownership remain unchanged.

## Required algorithm

1. Accumulate one symmetric, area-weighted face-plane quadric per source vertex.
   Add boundary and crease-line constraint planes at ten times the incident edge
   length. Each plane contains its feature edge and is perpendicular to the
   first valid incident reference face, permitting motion along the feature but
   strongly penalizing drift away from it.
2. Build unique manifold edges. Non-manifold edges, material/UV discontinuities,
   duplicate-position seams, and incompatible skin palettes are non-collapsible.
   Geometric creases below the normal threshold in bind or any supplied pose
   become constraint chains. Degree-two chain vertices may collapse only along
   their constraint edge; endpoints and junctions remain locked. This preserves
   features without freezing their full tessellation.
3. Score both endpoints and the finite quadric optimum. Cost combines geometry
   with normalized UV, normal, influence, and maximum sampled pose deformation.
4. Use a bounded binary min-heap ordered by cost, retained vertex, then removed
   vertex. Each batch accepts only one-ring-disjoint edges; topology and
   quadrics are rebuilt between batches, so stale candidates cannot survive.
5. Recheck topology, local fold/area, attributes, every supplied pose, and the
   cumulative position bound before committing an edge. Every retained triangle
   carries an immutable source-triangle ID; pose normal limits are evaluated
   against that original face so permitted changes cannot accumulate by batch.
6. Stop at the ratio, an empty heap, or the first global limit. Compact after
   each accepted batch so every rebuilt candidate addresses canonical storage.

No hash-map or typed-array allocation is permitted inside the accepted-collapse
loop. Cold setup and final compaction allocations are permitted and measured.

## Mandatory isolated tests before approval

- Plane, cube crease, UV seam, duplicate seam, boundary, and non-manifold cases.
- Singular quadric fallback and deterministic equal-cost ordering.
- Four-influence merge, reordered influences, discarded fifth influence, and
  malformed or unnormalized skin data.
- Bind plus opposing joint poses that are indistinguishable in bind space.
- Fold, zero-area, index-width transition, exhaustion, and atomic failure.
- Repeatability by byte comparison, source immutability, and AX-GEO-005 checks.

## Human-model approval gates

- At least 25% triangle reduction for the first useful LOD.
- Zero invalid triangles in bind and selected extreme poses.
- Maximum centroid tangent-plane error at most 15 degrees.
- Sampled bidirectional position error at most 0.5% of animated bounding-box
  diagonal; adaptive conservative bound at most 1%.
- No visible silhouette, joint seam, clothing separation, or texture seam
  regression in the reference-image suite.
- Measured GPU frame improvement at the intended projected size.

This specification authorizes isolated implementation and tests. Only after
all isolated tests and human-model gates pass may AX-GEO-006 be entered as
APPROVED or imported by production scene construction.

## Current implementation evidence

AX-GEO-006 is IMPLEMENTED as an isolated foundation, not VERIFIED or APPROVED.
It passes deterministic grid ownership and malformed-pose atomicity tests. Seven
human-model iterations show that local locks and commit thresholds cannot
simultaneously reach 25% reduction and 15° whole-surface normal error. The next
implementation requires feature-line quadrics and source-relative face-normal
provenance. See `../Research/MILESTONE14_ATTRIBUTE_QEM_ITERATIONS.md`.

## Production decision

Milestone 14 is closed with non-adoption. The quality-safe measured candidate
removed 16.62% of triangles, saved approximately 2 MiB of mesh storage, and
required about 47 seconds of cold preprocessing. The full production human mesh
already measures roughly 0.14–0.18 ms GPU; proportional savings would be about
0.03 ms and do not justify build cost, added ownership, or visual risk.
AX-GEO-006 remains IMPLEMENTED and unreachable from production. AX-REN-003
remains an approved reusable foundation but is not invoked without approved LOD
levels. Full-resolution rendering is the explicit production fallback.
