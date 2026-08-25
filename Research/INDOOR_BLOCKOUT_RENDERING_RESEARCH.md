# indoor blockout rendering research

Status: RESEARCH COMPLETE — IMPLEMENTATION NOT STARTED  
Updated: 2026-08-07

## Goal and ownership problem

The generated project and prefab products are renderer-neutral. A Scene Generator still
needs immediate visual feedback, but the active imported GLB owns decoded images and GPU
resources. Sharing those image owners between the active and replacement SceneEngine is
forbidden: either engine could close the same image during teardown/context recovery.

## Evidence and selected design

- glTF 2.0 separates a reusable mesh from transformed node instances. Axiom can use one
  24-vertex indexed cube mesh for every room instead of duplicating geometry.
- WebGL buffer ownership is per context/resource, while CPU typed data may feed a fresh
  upload. A generated scene with no images, skins, or animations therefore has no shared
  closeable external owners.
- Existing Axiom scene runtime already creates one instance per node and computes bounds
  from the primitive sphere and node transform. A normal `DecodedGltfScene` blockout can
  reuse the proven renderer without a special preview renderer or frame-loop branch.

Selected: one self-contained image-free PBR blockout scene, one shared cube primitive,
one transformed node per room, and one immutable owner retaining the CPU scene until its
SceneEngine is destroyed.

## Novel choices and rejected alternatives

- **Same representation as the final renderer:** previewing through SceneEngine exposes
  real culling, camera, context-loss, and GPU ownership failures. A separate Canvas/SVG
  floor-plan preview was rejected because it would not validate the production path.
- **Geometry sharing, transform-only growth:** room dimensions are baked once into the
  shared mesh and node scale remains identity, satisfying SceneEngine's uniform-scale
  invariant. CPU/GPU mesh bytes stay constant from one to 128 rooms.
- **Image-free ownership island:** generated previews cannot alias or close imported
  textures. Later prefab rendering must acquire independent asset residency leases.
- **Intentional blockout fidelity:** solid room volumes are diagnostic geometry, not the
  claimed final indoor art. Door carving, nav overlays, and prefab rendering remain
  explicit subsequent layers rather than hidden complexity in this ownership gate.
- Generating a complete GLB byte stream and re-parsing it was rejected: it adds encoding,
  parsing, and temporary-buffer cost without increasing validation coverage.

## Acceptance and budget

The scene supports 1..128 rooms, exactly one mesh/primitive/material, 24 vertices and 36
`Uint16` indices, zero images/skins/animations, and no closeable aliases. CPU ownership is
bounded below 128 KiB. Creation is cold work with a 5 ms Chromium P95 target for 128 rooms.
The rendered result must survive context loss and show non-background pixels with zero
WebGL or console errors. Mutation, foreign ownership, closed lifecycle, exact transforms,
primitive winding/normals/indices, and upstream-plan survival are mandatory gates.
