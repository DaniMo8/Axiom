# Milestone 11 glTF loader conformance research

Status: RESEARCH COMPLETE — CONTRACT AMENDMENT AUTHORIZED  
Date: 2026-08-04

## Primary sources

- [Khronos glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)
- [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator)
- [Khronos validator issue catalogue](https://github.com/KhronosGroup/glTF-Validator/blob/main/ISSUES.md)

The specification is the normative source. The validator catalogue is used as
a test-taxonomy cross-check, not as a runtime dependency. Axiom remains fully
self-written and does not embed or invoke the Khronos validator.

## Current profile

Axiom intentionally loads a bounded GLB-only subset:

- glTF 2.x, one embedded BIN buffer, one selected scene;
- indexed TRIANGLES only;
- FLOAT POSITION/NORMAL/TEXCOORD_0;
- optional JOINTS_0 and WEIGHTS_0 using the existing four-influence profile;
- Uint16/Uint32 indices;
- embedded PNG/JPEG images;
- metallic-roughness base color, metallic/roughness, normal texture and
  double-sided state;
- TRS nodes, validated hierarchy, skins, and TRS animation;
- no sparse accessors, morph targets, compression, required extensions, or
  external resources.

Valid glTF outside this supported profile must fail with an actionable
unsupported-feature error instead of rendering with silently missing behavior.

## Audit findings

1. Buffer-view offset and length validation checked finiteness/range but not
   integerness. JavaScript binary APIs may coerce fractional offsets, so the
   loader must reject them before any read.
2. `byteStride` is a vertex-attribute facility. Index, animation, inverse-bind,
   and image buffer views must reject it. Vertex attributes need four-byte total
   alignment in addition to component alignment.
3. POSITION accessors require finite three-component `min` and `max`; their
   declared values must match decoded data. NORMAL values must be approximately
   unit length.
4. Axiom currently ignores recognized appearance/geometry features including
   alpha modes, emissive/occlusion data, morph targets, vertex colors, tangents,
   secondary UVs, and sampler states Axiom cannot reproduce. That is unsafe because the
   output can look materially different while appearing to load successfully.
5. Node `matrix` and TRS are mutually exclusive. The existing code accepted a
   matrix while silently ignoring co-present TRS values.
6. Deterministic mutation tests are preferable to random fuzzing for the merge
   gate: every seed and mutation label is reproducible, minimized, and directly
   tied to a conformance rule. A fixed-seed structural/binary corpus can later
   expand coverage without nondeterministic failures.

## Selected approach

- Harden the private canonical accessor validator rather than add another
  parser generation.
- Add explicit usage modes (`vertex`, `index`, `animation`, `inverseBind`) to
  internal validation so stride/alignment rules cannot be inferred loosely.
- Make AST-005 reject unsupported recognized features at the object where they
  occur.
- Build a deterministic table-driven mutation corpus around the smallest valid
  fixture and log the fixed seed in every failure label.
- Keep external official validation as optional development comparison only;
  no external library enters production or the required test path.

## Deferred profile expansions

Sparse accessors, alpha rendering, samplers, emissive/occlusion, tangents,
colors, secondary UVs, morph targets, and extensions remain Milestone 15 or
later research. Rejection now preserves correctness and makes future support an
explicit contract change.
