# Milestone 10 animated bounds function specifications

Status: APPROVED — see `MILESTONE10_ANIMATED_BOUNDS_VERIFICATION.md`  
Date: 2026-08-04  
Research: `../../../Research/MILESTONE10_ANIMATED_BOUNDS_RESEARCH.md`

These contracts passed the isolated reference lab and are approved for guarded
production integration.

## AX-ANI-014 — `createJointInfluenceBounds`

Purpose: cold-load preprocessing of conservative joint-local influence spheres
for one skinned primitive and its skin.

Inputs:

- `primitive: ScenePrimitive` — 1–1,048,575 vertices, interleaved position at
  components 0–2 of each eight-float vertex; exactly four validated joint and
  weight components per vertex.
- `skin: SceneSkin` — 1–32 joints and one finite affine inverse-bind matrix per
  joint.

Output: `JointInfluenceBounds` owning:

- `centers: Float32Array` — `jointCount * 3` finite joint-local coordinates.
- `radii: Float32Array` — `jointCount` finite radii in `[0, +Infinity)`.
- `used: Uint8Array` — `jointCount` entries restricted to `0` or `1`.
- `jointCount: number` — integer `[1, 32]`.

Rules:

- Every strictly positive influence includes that vertex in the corresponding
  joint volume; weight magnitude never shrinks the volume.
- Each sphere contains all of its joint's transformed source positions.
- Validation is failure-atomic. Storage is bounded to 17 bytes per joint plus
  typed-array object overhead.
- No source array is retained or mutated.

Failures: `RangeError` for invalid sizes, indices, weights, matrices, non-finite
positions, or malformed ownership.

## AX-ANI-015 — `updateJointInfluenceBound`

Purpose: hot-path conversion of precomputed influence spheres and a current
mesh-local joint palette into one conservative mesh-local visibility sphere.

Inputs:

- `outputCenter: Float32Array` — writable length at least 3; finite content not
  required because all three elements are overwritten on success.
- `bounds: JointInfluenceBounds` — valid AX-ANI-014 ownership, 1–32 joints.
- `jointMatrices: Float32Array` — exactly `jointCount * 16` finite affine,
  column-major matrices mapping joint-local positions to mesh-local positions.

Output: `number` — finite radius in `[0, +Infinity)`; `outputCenter[0..2]` is the
matching finite mesh-local center.

Rules:

- Transform each used center and expand its radius by the maximum Euclidean
  length of the matrix's three basis columns.
- Union transformed sphere AABBs and return the circumscribed sphere of that
  AABB. This conservatively contains every normalized, non-negative,
  linear-blend-skinned vertex covered by AX-ANI-014.
- Zero used joints is invalid. Aliasing with bound storage is unsupported.
- Performs no allocation and mutates output only after complete validation and
  calculation.

Failures: `RangeError` for malformed storage, non-finite/non-affine matrices,
zero used joints, or short output. Output remains unchanged on failure.

## Required approval evidence

- Canonical identity, translation, rotation, non-uniform and negative-scale
  cases.
- Multi-influence containment and malformed/failure-atomic cases.
- Brute-force CPU skin comparison for all human-rigged animation keyframes,
  midpoints, endpoints, and 1/120-second samples.
- Large-time animation sampling, randomized frustum decisions, multiple
  skinned nodes/skins, and off-origin node fixtures.
- Measured preprocessing bytes/time, hot update time, brute-force time, and
  exact-to-conservative volume ratios.
- No production import before registry approval.
