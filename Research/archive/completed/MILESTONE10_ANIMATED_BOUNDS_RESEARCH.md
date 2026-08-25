# Milestone 10 animated bounds research

Status: RESEARCH VALIDATED — EXPERIMENT PASSED 2026-08-04  
Date: 2026-08-03

## Problem

Production currently assigns skinned instances radius `1e12`, guaranteeing no
false culling but making visibility and future spatial systems ineffective.
Brute-force CPU skinning would produce tight bounds but duplicates the GPU's
most expensive vertex work every frame.

## Primary-source constraints

glTF uses linear blend skinning: each vertex is the weighted sum of joint
transforms after inverse-bind matrices, with non-negative normalized weights.
NVIDIA's reference explanation uses the same weighted-sum formulation. GPU Gems
also identifies the usual alternatives—per-frame bounds or one clip-wide
bound—and notes the CPU cost versus looseness tradeoff.

## Selected experimental method: joint-local influence spheres

Cold preprocessing for each primitive/skin pair:

1. For every vertex and every positive joint influence, transform the bind-pose
   vertex by that joint's inverse-bind matrix.
2. Accumulate a conservative sphere in that joint-local space containing all
   vertices influenced by the joint. Weight magnitude does not shrink this
   sphere; any positive contribution is included.
3. Store one center/radius per used joint plus a used-joint mask.

Per frame:

1. Transform each used sphere by its current joint world matrix, scaling radius
   by the maximum basis-column length.
2. Union their world AABBs.
3. Convert the union AABB to the existing visibility sphere representation.

## Containment argument

For a skinned vertex, each joint contribution point lies inside its transformed
joint volume. The union AABB contains every contribution point. Because an AABB
is convex and glTF weights are non-negative and sum to one, their weighted sum
also lies inside the AABB. Therefore the derived sphere is conservative under
linear blend skinning, including vertices influenced by multiple joints.

This proof requires validated normalized non-negative weights, affine finite
joint transforms, and no morph targets. Those are current Axiom constraints.

## Expected properties

- Cold memory: at most 16 bytes per used joint per primitive plus a bit/byte
  mask; current 32-joint ceiling bounds this tightly.
- Hot cost: O(used joints per skinned primitive), independent of vertex count.
- No frame allocation; caller-owned arrays only.
- Handles translation, rotation, uniform/non-uniform/negative joint scale using
  the maximum absolute basis scale.
- More responsive than a clip-wide bound and dramatically tighter than `1e12`.

## Required experiment

Build a non-production reference lab that samples every animation at endpoints,
keyframes, midpoints, and fixed 1/120-second intervals. CPU-skin every vertex,
compare the exact AABB against the proposed bound, and fail on any containment
error above `1e-5` relative tolerance. Record:

- maximum and percentile volume ratio versus exact bounds;
- preprocessing bytes/time;
- per-frame joint-bound time versus brute-force CPU skin time;
- frustum decisions across randomized cameras;
- negative/non-uniform scale, off-origin mesh node, multiple skins/nodes, zero
  weights after normalization, and very large animation time cases.

Only if containment is perfect and median volume ratio is materially below the
clip-wide baseline should exported functions be specified.

## Alternatives retained

- Clip-wide sampled bounds: cheapest runtime fallback, but potentially loose.
- Per-frame precomputed clip bounds: tight for fixed clips but memory-heavy and
  difficult for blending/root motion.
- GPU reduction/readback: rejected for the main path because synchronization and
  delayed results complicate visibility; may become an optional diagnostics lab.
