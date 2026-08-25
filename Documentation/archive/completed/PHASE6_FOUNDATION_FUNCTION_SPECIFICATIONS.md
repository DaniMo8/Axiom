# Phase 6 animation foundation function specifications

Status: APPROVED AS ISOLATED FOUNDATIONS  
Date: 2026-08-02

## AX-QUA-001 — `quatSlerp`

- Signature: `(out, left, right, alpha) => Float32Array`.
- Buffers: `out`, `left`, `right` length `>=4`; input components finite.
- `alpha`: finite `[0,1]`.
- Output: normalized quaternion in `out[0..3]`, shortest-path spherical
  interpolation; near-parallel inputs use normalized linear interpolation.
- Invalid input: zero-length/non-finite quaternion, short buffer, or invalid alpha
  throws `RangeError` before output mutation.
- Aliasing: `out` may equal either or both inputs.
- Allocation/complexity: none; O(1).

## AX-MAT-006 — `mat4FromTrs`

- Signature: `(out, translation, rotation, scale) => Float32Array`.
- Buffers: output length `>=16`; translation/scale length `>=3`; rotation `>=4`.
- Values: all finite; rotation length `>1e-12`; scale components finite in
  `[-1e12,1e12]`, including zero and negative glTF scales.
- Output: column-major affine matrix `T * R * S` with normalized quaternion.
- Invalid input: throws `RangeError` before output mutation.
- Aliasing: output must not share storage with component inputs.
- Allocation/complexity: none; O(1).

## AX-MAT-007 — `mat4InvertAffine`

- Signature: `(out, matrix) => Float32Array`.
- Buffers: length `>=16`, finite column-major affine input whose last row is
  approximately `[0,0,0,1]` within `1e-6`.
- Input determinant: absolute 3×3 determinant `>1e-12`.
- Output: affine inverse; `out` may alias `matrix`.
- Invalid input: throws `RangeError` before output mutation.
- Allocation/complexity: none; O(1).

## AX-ANI-001 — `findAnimationInterval`

- Signature: `(times, timeSeconds, intervalOut) => number`.
- `times`: `Float32Array` length `[1,1_048_576]`, finite, non-negative, strictly
  increasing values.
- `timeSeconds`: finite `[0,600000]`.
- `intervalOut`: `Uint32Array` length `>=2`.
- Output: interpolation alpha `[0,1]`; writes lower/upper indices. Before the
  first key or after the last key, both indices clamp to the endpoint and alpha
  is zero. A one-key channel always returns `[0,0]`, alpha zero.
- Invalid input: throws `RangeError` before output mutation.
- Complexity: O(keyCount) validation followed by O(log keyCount) binary search;
  no allocation. A future validated-track owner may amortize validation.

## Approval gates

- Canonical, antipodal, near-parallel, aliasing, zero, non-finite, boundary,
  negative-scale, singular, non-affine, one-key, clamped-time, and million-key
  tests.
- Matrix round-trip within combined tolerance `1e-5`.
- One million small-track interval lookups benchmarked without intentional allocation.
- Strict build and governance pass before application import.

## Approval result

All functions passed the 93-test suite. One million five-key interval lookups
completed in 27.23 ms (27.23 ns/lookup). Registry 6.0.0 records isolated
approval; production skinning remains disabled.
