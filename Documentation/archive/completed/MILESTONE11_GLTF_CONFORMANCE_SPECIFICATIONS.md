# Milestone 11 glTF conformance contract amendments

Status: APPROVED — see `MILESTONE11_GLTF_CONFORMANCE_VERIFICATION.md`  
Date: 2026-08-04  
Research: `../../../Research/MILESTONE11_GLTF_CONFORMANCE_RESEARCH.md`

No new exported function is introduced. This document tightens AX-AST-005
`parseGltfScene`, AX-AST-009 `parseGltfAnimationData`, and their private
canonical accessor validation without broadening decoded ownership.

## AX-AST-005 amendment

Inputs and outputs remain unchanged.

New required rejection rules:

- All bufferView/accessor offsets, lengths, strides, and counts are safe
  integers in their existing documented ranges.
- Vertex attributes have component alignment and four-byte total alignment.
- Accessors and buffer views cannot be reused across incompatible vertex,
  index, animation, inverse-bind, or image roles; same-role sharing is legal.
- Index accessors have no `byteStride`; animation and inverse-bind accessors
  reject `byteStride` through AX-AST-009.
- POSITION has finite ordered VEC3 `min`/`max` matching decoded extrema within
  `1e-5 * max(1, abs(actual), abs(declared))` per component.
- NORMAL vectors have length within `1e-4` of one.
- A node cannot define `matrix` together with translation, rotation, or scale.
- Recognized unsupported geometry attributes/features are rejected: TANGENT,
  COLOR_n, TEXCOORD_n except TEXCOORD_0, JOINTS/WEIGHTS sets beyond zero, morph
  targets, mesh/node weights, and non-triangle modes.
- Recognized unsupported appearance features are rejected: alpha modes other
  than OPAQUE, alphaCutoff, emissive/occlusion data, normal scale, explicit
  texture sampler states differing from Axiom's linear/trilinear/repeat state,
  texture coordinates other than zero, and required
  extensions.
- Failure occurs before returned ownership can escape; input remains immutable.

## AX-AST-009 amendment

Inputs and outputs remain unchanged.

- Animation input/output and inverse-bind buffer views must not define
  `byteStride` or vertex/index targets.
- MAT4 inverse-bind data requires four-byte total alignment.
- Existing finite, count, duration, channel uniqueness, normalized quaternion,
  and decoded-byte limits remain mandatory.

## Mutation corpus requirements

- Fixed seed `0xA711F00D` appears in every generated case label.
- Cover fractional offsets/lengths, stride misuse, alignment, POSITION bounds,
  non-unit normals, matrix/TRS collision, unsupported attributes, morphs,
  sampler/material features, and representative integer-overflow boundaries.
- Each mutation must reject deterministically without mutating the fixture.
- Canonical fixture and all shipped assets must continue to pass.

Production approval requires strict compilation, full unit/integration tests,
asset/rig verification, and the real Chrome gate.
