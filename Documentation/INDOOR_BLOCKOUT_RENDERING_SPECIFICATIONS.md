# indoor blockout rendering specifications

Status: APPROVED TESTED FOUNDATION — SCENE GENERATOR UI PENDING  
Version: 1.1.0  
Updated: 2026-08-07

Research: `Research/INDOOR_BLOCKOUT_RENDERING_RESEARCH.md`.

## `IndoorBlockoutScene`

Opaque frozen owner exposing `scene: DecodedGltfScene | null`, `roomCount [0,128]`,
`byteLength [0,131072]`, and `closed`. While live, `scene` is one independently owned,
image-free decoded scene: one mesh/primitive/material, one root node per assigned room,
24 interleaved position/normal/UV vertices, 36 `Uint16` indices, and no images, decoded
images, samplers, skins, or animations.

## AX-GEN-015 — `createIndoorBlockoutScene`

Signature: `(assigned: IndoorAssignedScenePlan) => IndoorBlockoutScene`.

Input must be the authentic unmodified AX-GEN-005 result. Each room translation is
finite within the renderer's ±100,000 m authoring range; orientation is integer `0..3`.
The function creates one shared `(±3.9,±1.9,±3.9)` metre cuboid primitive with outward
unit face normals and CCW triangles, then creates one root node per room with identity
scale, the room translation, and a +Y quarter-turn quaternion matching orientation.
`localMatrix` is computed with AX-MAT-006. Bounds are center `(0,0,0)`, radius
`hypot(3.9,1.9,3.9)`. Baking dimensions into shared geometry is mandatory because the
production SceneEngine rejects non-uniform rendered node scale.

The sole material is opaque, double-sided false, image/sampler indices `-1`, normal scale
and occlusion strength `1`, neutral emissive, metallic `0.05`, roughness `0.72`, and a
finite diagnostic blue-grey base color. Output is published only after complete count,
index, finite, ownership, and byte validation. Any error publishes nothing. Complexity
O(rooms), CPU allocation below 131,072 bytes; cold editor work only.

## AX-GEN-016 — `destroyIndoorBlockoutScene`

Signature: `(owner: IndoorBlockoutScene) => void`.

Idempotently releases the owner's scene reference and zeros counts/bytes. Foreign owners
are rejected. The caller must first destroy every SceneEngine retaining `owner.scene`;
destroying this CPU owner never closes or changes the upstream assigned scene product.

## Acceptance

- exact 24/36 cube control, normals, winding, bounds, UVs and material fields;
- all four orientations, negative/positive boundaries, 1 and 128 rooms;
- foreign/mutated assigned input, over-range translation, foreign/closed owner;
- deterministic byte-identical typed columns, no source aliases, upstream survival;
- real Chromium render, non-background pixels, context recovery, GPU ledger, no errors;
- Node/Chromium timing, full suite, governance, then Scene Generator integration.

Acceptance completed 2026-08-07. The full 677-test suite and all TypeScript targets
pass. Chromium rendered 128 rooms/960 triangles with 131,653 non-background pixels,
WebGL error zero, successful forced context recovery, and no console warnings. The owner
uses 14,704 CPU bytes; 200 creations measured 0.9 ms median, 1.3 ms P95, and 3.9 ms
maximum. Scene Generator UI invocation remains a separate production integration gate.
