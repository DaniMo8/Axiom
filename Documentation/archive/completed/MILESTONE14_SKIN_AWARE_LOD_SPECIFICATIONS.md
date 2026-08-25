# Milestone 14 skin-aware LOD specifications

Status: PARTIALLY APPROVED FOUNDATIONS — PRODUCTION ADOPTION BLOCKED  
Date: 2026-08-06

## AX-GEO-003 — createSkinAwarePrimitiveLod

`createSkinAwarePrimitiveLod(source, targetTriangleRatio, maximumPasses,
minimumNormalDot, maximumUvDistance, maximumRelativeEdgeLength,
maximumInfluenceDistance): EdgeCollapsePrimitiveLod`

- Geometry inputs retain AX-GEO-002 ranges. Source must have one valid four-slot
  skin set. Influence distance is finite in `[0,2]`.
- Output owns compact geometry and matching `Uint16Array` joints and
  `Float32Array` normalized weights. It preserves material and measured bounds.
- Collapses exceeding the influence L1 threshold are forbidden. Merges are
  deterministic by descending mass then ascending joint ID.

## AX-GEO-002 amendment

The internal implementation accepts an optional seventh influence-distance
limit used only by AX-GEO-003. Existing six-argument behavior and static outputs
are unchanged. When skin attributes exist, compact ownership and influence
merging are preserved.

## AX-GEO-004 — measureSkinnedLodError

`measureSkinnedLodError(source, candidate, jointMatrices, out): Float32Array`

- Sources are skinned primitives using the same skin. Matrices contain 1–32
  affine joint matrices. `out` has at least two floats.
- Output is explicitly a retained-vertex proxy diagnostic: maximum skinned
  deviation between each candidate vertex and its recorded surviving source
  vertex, plus their maximum normal angular deviation in radians. It is not a
  nearest-surface, removed-vertex, Hausdorff, silhouette, or whole-mesh bound
  and may not approve a production LOD by itself. Cold path.

### Required replacement acceptance validator

Milestone 14 still requires a separately specified whole-surface validator that
samples source and candidate triangles in bind and extreme animated poses,
measures both directed distances, normal deviation and silhouette-sensitive
error, and cannot be substituted with AX-GEO-004.

## AX-REN-003 — selectLodWithHysteresis

`selectLodWithHysteresis(currentLevel, projectedDiameter, enterThresholds,
exitThresholds): number`

- Level is integer `[0,count]`; diameter finite `[0,1e9]`; threshold arrays have
  equal length `[1,16]`, are strictly descending, and each exit threshold is
  greater than its enter threshold.
- Returns one bounded level, changing at most one level per call. No allocation.

## AX-GEO-005 — measureSkinnedSurfaceLodError

`measureSkinnedSurfaceLodError(source, candidate, jointMatrices,
subdivisionLevel, out): Float64Array`

- Inputs: two valid skinned triangle primitives using the same joint palette;
  `Float32Array(16 * jointCount)` with `jointCount` in `[1,32]`; integer
  subdivision level `[0,6]`; caller-owned `Float64Array` length at least 6.
- Output fields: conservative bidirectional position-error upper bound, maximum
  sampled normal-angle error in radians, flipped/degenerate candidate triangle
  count, sampled source-to-candidate lower bound, sampled candidate-to-source
  lower bound, and maximum sampling-cell diameter.
- Method: CPU-skin both meshes with the same production-compatible affine
  position and normal policy; build bounded triangle acceleration; sample every
  triangle on a deterministic barycentric lattice in both directions. Because
  distance to a closed surface is 1-Lipschitz, `sampled maximum + maximum cell
  diameter` is a conservative continuous-surface position bound.
- Failure: validates complete storage, normalized weights, finite matrices,
  indices, and output before mutation. Cold validation allocation is permitted;
  intermediate ownership is released after return.
- Limitation: normal and view silhouette checks remain sampled/reference-image
  gates; they are not claimed as continuous analytic bounds.

### AX-GEO-005 orientation amendment

The sampled geometric-normal deviation is `acos(abs(dot(nSource,nTarget)))`.
This deliberately treats coincident front/back or oppositely wound shells as
the same unoriented tangent plane. It does not authorize winding changes:
AX-GEO-003's retained-triangle fold test and invalid-triangle diagnostics remain
the topology authorities. Among exactly equidistant nearest triangles, the
validator selects the greatest absolute tangent-plane alignment so shared
vertices and edges are not paired arbitrarily. Perpendicular planes still
report pi/2 radians when no aligned nearest face exists. Normal deviation is
measured at each triangle's interior centroid, never at lattice boundary
samples where several discontinuous tangent planes may be equally valid.
Boundary samples remain mandatory for the bidirectional position bound.

## AX-GEO-003 correction amendment

Before re-verification, every collapsed normal is renormalized, duplicate
positions and mesh-boundary vertices are locked, zero-area/folded output is
rejected, and influence merging retains the existing deterministic top-four
policy. These corrections do not change the public signature.

### Rejected AX-INT-GEO-010 geometric-crease experiment

A controlled variant locked endpoints of manifold edges whose incident face-
normal dot fell below `minimumNormalDot`. It reduced only 6.87%, increased build
time to 3.87 s, and retained approximately 1.56 radians maximum normal error.
The implementation and test were removed; the ID is retired and must not be
reused. This result confirms that local locking is not a substitute for the
attribute-aware accumulated-error replacement.

## 2026-08-06 human-model validation result

The first controlled run against `human-rigged.glb` is evidence, not approval.
One pass reduced 312,920 triangles to 268,750 (14.115%). Simplification took
2.037 s. Four animation poses each validated in 6.03–6.41 s after nearer-first
BVH traversal was added. No degenerate triangles were reported. The sampled
directed position error reached 0.00580 model units, while the level-zero
conservative bound reached 0.04895 because its maximum sampling cell was
0.04315. Raw nearest-face normal error reached approximately pi radians.

Production adoption remains blocked. The original oriented normal result was
not a reliable quality verdict on overlapping, double-sided, or oppositely
wound nearby surfaces, and the level-zero cell bound is too loose. The amended
unoriented tangent-plane metric must be rerun with silhouette evidence and an
adaptive refinement policy. Canonical numeric output is stored in
`../Research/MILESTONE14_SKIN_LOD_RESULTS.json`.

### Controlled rerun and decision

After orientation-invariant, equal-distance, and centroid correspondence
corrections, the source-to-source control measured `3.95e-8` radians maximum
normal error and effectively zero sampled distance. The 14.1%-reduced candidate
still measured approximately `1.57073` radians in every tested pose. Therefore
the candidate has a real sharp-feature loss; the metric is not producing that
failure on the unchanged source.

The current endpoint-retention strategy is rejected for production LOD
generation. AX-GEO-003 remains an isolated deterministic foundation only. The
replacement design must accumulate geometry, normal, UV, seam, and skinning
error—an attribute-aware quadric or equivalently justified bounded metric—and
must outperform the source-to-source control before integration is reconsidered.
