# Milestone 11 glTF conformance verification

Status: APPROVED AND PRODUCTION VERIFIED  
Date: 2026-08-04

## Contract result

AX-AST-005 `parseGltfScene` and AX-AST-009 `parseGltfAnimationData` retain their
signatures and decoded ownership. Their input contracts are tightened according
to `MILESTONE11_GLTF_CONFORMANCE_SPECIFICATIONS.md`.

## Verified behavior

- Safe-integer validation covers offsets, lengths, strides, counts, and binary
  boundaries before reads.
- Usage-aware validation enforces vertex alignment and rejects stride/target
  misuse for indices, animation data, inverse-bind matrices, and images.
- Accessors and buffer views cannot cross incompatible vertex, index,
  animation, inverse-bind, or image roles.
- POSITION min/max are required and checked against decoded extrema; NORMAL
  vectors are checked for unit length.
- Matrix/TRS collisions and recognized unsupported geometry, morph, material,
  UV, sampler, and animation features fail explicitly.
- Default-equivalent linear/trilinear/repeat sampler declarations used by the
  shipped human assets remain accepted.

## Deterministic corruption corpus

Fixed seed `0xA711F00D` covers 23 labeled mutations across structural and binary
fixtures, including fractional and unsafe storage fields, role reuse, stride,
alignment, bounds, normals, matrix/TRS, morphs, colors, alpha, emissive,
samplers, images, animation, and inverse-bind data. Every mutation rejects and
fixture immutability is checked.

## Gates

- 90 governed exports; production imports approved.
- 119/119 automated tests passed.
- All production, test, tool, and experiment TypeScript targets passed.
- Four asset hashes and the 18,587,688-byte deterministic rig passed.
- Chrome 150 passed default animation, `test.glb`, `human-rigged.glb`, visible
  pixels, input, playback, lifecycle, context restoration, clean logs, and zero
  WebGL errors. P95 remained 7.00–7.10 ms; GPU time was 0.13–0.16 ms.

Milestone 11 is complete. Profile expansions remain explicitly deferred to
Milestone 15.
