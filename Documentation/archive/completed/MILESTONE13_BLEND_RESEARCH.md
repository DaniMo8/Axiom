# Milestone 13 animation blending research and design review

Status: RESEARCHED — implementation not approved  
Date: 2026-08-02

## Sources and constraints

- Khronos glTF 2.0.1 defines per-channel STEP, LINEAR, and CUBICSPLINE
  interpolation but intentionally leaves playback, looping, selection, and
  transitions to the runtime:
  `https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html`.
- Khronos requires shortest-path spherical interpolation for linear quaternion
  tracks and normalization after cubic rotation interpolation. Axiom already
  enforces both rules in AX-QUA-001 and AX-ANI-003.
- Kovar and Gleicher, *Flexible Automatic Motion Blending with Registration
  Curves* (SCA 2003), identifies temporal alignment as essential when motions
  are dissimilar:
  `https://graphics.cs.wisc.edu/Papers/2003/KG03/regCurves.pdf`.
- The first Axiom transition scope is deliberately narrower than motion matching:
  deterministic short cross-fades between compatible skeletal clips. Phase or
  contact registration must be measured before being added.

## Rejected simple design

Sampling clip A, sampling clip B, and blending their current graph matrices is
compact but incorrect. Matrix interpolation can introduce shear, reflections,
and non-unit rotations. It also cannot define missing-channel behavior cleanly.
Blending must operate on local translation, unit quaternion, and scale values,
then compose matrices.

Allocating temporary pose arrays each frame is also rejected. For the current
19-joint character the absolute cost is small, but it establishes an unbounded
pattern that scales poorly with multiple instances.

## Proposed fixed-storage transition model

An engine-owned workspace contains source, target, and output TRS arrays for
every node, quaternion scratch, a copied per-node mask, transition clocks, and
two player references. Storage is allocated once from the scene node count.

At transition start:

1. Validate target clip, duration `[0,10]`, and optional mask before mutation.
2. Construct and sample the target player at time zero before publication.
3. Capture the exact currently displayed output pose as the source. This is
   crucial when interrupting an existing fade: the new transition begins from
   the visible blended pose, not either hidden clip, eliminating bind-pose pops.
4. Missing source or target channels use the immutable node base TRS.
5. Duration zero performs the already-approved immediate selection semantics.

During each frame:

- Advance target time by the bounded frame delta and playback speed.
- Use `smoothstep(0,1,t)` for transition weight. Compared with a linear ramp it
  has zero endpoint velocity without overshoot or extra state.
- Multiply transition weight by each node mask value `[0,1]`.
- Blend translation and scale component-wise; blend rotations using normalized
  shortest-path AX-QUA-001; compose local matrices with AX-MAT-006.
- Publish the target player only after weight reaches one. No allocation,
  collection growth, closures, or string creation occurs in this hot path.

## Outside-the-box optimization: sparse dirty-node union

A full-node blend is predictable but needlessly touches static scene nodes. The
workspace should precompute a fixed `Uint32Array` union of source-target channel
nodes at transition start, with a fixed `Uint8Array` membership map. Frame work
then scales with animated-node union rather than scene size while preserving
bounded storage and deterministic order. The mask remains full-node for O(1)
lookup and straightforward ownership.

For Axiom's five-track idle clip this reduces blend composition from all scene
nodes to at most five targets. This optimization will only be adopted if an A/B
benchmark confirms a benefit and identical output.

## Deferred ideas

- Phase/contact registration and inertialization require locomotion fixtures.
- Additive layers require a documented reference pose and quaternion-delta rule.
- Root motion requires explicit extraction/application order with simulation.
- Dual-quaternion skinning does not solve clip-transition interpolation and is
  outside this milestone.

## Required tests before specification approval

- Zero and maximum duration; same-clip transition; pause; speed; huge time.
- Disjoint and missing channels; all-zero, all-one, and partial masks.
- Antipodal/near-parallel rotations; negative and non-uniform local scales.
- Interruption at 0%, 50%, and completion with no pose discontinuity.
- Context loss during transition; selection after completion; exact storage
  bounds; allocation tripwire around at least 10,000 transition samples.
- Sparse-union output comparison against a brute-force all-node reference.
