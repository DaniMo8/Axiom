# Milestone 15 material and render-pass specifications

Status: APPROVED AND PRODUCTION-INTEGRATED  
Date: 2026-08-06

## Scope and decisions

Milestone 15 implements the glTF 2.0 core material subset needed by ordinary
game assets: all core sampler filters and wrap modes, `OPAQUE`, `MASK`, and
`BLEND`, normal scale, occlusion strength, and emissive factor/texture.
Tangents remain derivative-generated because the measured Tier 2 shader already
does so without another vertex stream. Vertex colors and `TEXCOORD_1` remain
explicitly rejected until their mesh-layout cost and asset need are measured.

Opaque and masked instances use the existing stable visibility order and write
depth. Blended instances are rendered afterward, far-to-near by world-space
bounding-center camera distance, with depth testing enabled and depth writes
disabled. Equal distances retain stable instance order. This is deterministic
object sorting; intersecting transparent triangles remain a documented core
alpha limitation.

Textures retain immutable storage. Sampler behavior is a separate immutable
WebGL sampler owner, deduplicated by its four-value descriptor. This correctly
supports one image referenced through different glTF samplers without cloning
image storage.

## AX-GPU-023 — `createTextureSampler`

- Input: live `WebGL2RenderingContext`; immutable `TextureSamplerDescriptor`.
- Descriptor fields: `magFilter` is `9728|9729`; `minFilter` is one of
  `9728,9729,9984,9985,9986,9987`; `wrapS` and `wrapT` are each
  `33071|33648|10497`.
- Output: `OwnedTextureSampler` containing the WebGL owner or `null` only after
  destruction, plus the copied descriptor values.
- Failure: validates every enum before allocation; allocation/configuration
  failure deletes any partial owner and rethrows.
- Ownership: one sampler object; no texture ownership; cold-path allocation.
- Compatibility: WebGL 2 core `createSampler`/`samplerParameteri` only.

## AX-GPU-024 — `destroyTextureSampler`

- Input: the creating context and an `OwnedTextureSampler`.
- Output: `void`.
- Effect: deletes a live sampler exactly once and writes `null`; idempotent.

## AX-REN-004 — `createMaterialPassQueues`

- Input: integer capacity `[1,1,048,575]`.
- Output: fixed `MaterialPassQueues` ownership containing opaque/masked and
  blended indices plus blend distance keys and merge-sort scratch storage.
- Failure: rejects invalid capacity before allocation.
- Complexity: `O(capacity)` memory/time initialization; cold-path allocation.

## AX-REN-005 — `buildMaterialPassQueues`

- Inputs: caller-owned opaque/masked and blended `VisibilityQueue` outputs;
  source visibility queue; per-instance material modes (`Uint8Array`, values
  `0=OPAQUE`, `1=MASK`, `2=BLEND`); finite world centers; finite camera position.
- Ranges: all instance collections must cover the source queue; each output
  capacity must be at least the source count; at most 1,048,575 instances.
- Output: `void`; replaces both output counts. Opaque/masked order is stable.
  Blend order is descending squared camera distance, stable by instance ID.
- Failure: rejects malformed storage or non-finite data before changing output
  counts (failure atomicity).
- Complexity: `O(visible + blend log blend)` time; no intentional allocation
  after queue creation. Sorting uses queue-owned reusable key/scratch storage.
- Compatibility: ECMAScript typed arrays only.

## Amendments to existing approved contracts

AX-AST-005 will preserve normalized sampler descriptors and the material fields
listed above, while continuing to reject unsupported texture coordinates,
vertex colors, morph targets, extensions, and external image URIs. All numeric
fields use glTF defaults and finite specification ranges.

AX-GPU-015 adds uniforms for alpha cutoff, normal scale, occlusion strength,
emissive factor and presence flags/samplers. `MASK` discards fragments below
cutoff. Linear lighting adds emissive after occlusion-modulated indirect light.

AX-APP-013/016/017/018 will own sampler deduplication, context reconstruction,
two pass queues, and exact GL blend/depth state restoration. Production
integration is prohibited until isolated tests, full core checks, browser image
checks, context recovery, and performance gates pass.

## Acceptance gates

- Parser fixtures cover all enum/default/boundary and malformed cases.
- Sampler lifecycle tests cover validation, every legal enum, allocation and
  configuration failure, and exact-once destruction.
- Queue tests cover empty/all/mixed queues, ties, non-finite input, insufficient
  capacity, stable order, and a 100,000-instance benchmark.
- Khronos core alpha-mask, alpha-blend, sampler, emissive, and occlusion samples
  are used as reference/conformance targets where their GLB profile is otherwise
  supported.
- Warm browser P95 remains <=16.67 ms and estimated GPU ownership stays within
  the existing 256 MiB budget on the default and `human.glb` assets.
