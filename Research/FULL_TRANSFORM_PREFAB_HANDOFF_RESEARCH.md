# full-transform prefab handoff research

Status: COMPLETE — DESIGN SELECTED, IMPLEMENTATION NOT STARTED  
Updated: 2026-08-07

## Finding

The approved static residency foundation proves shared geometry and explicit durable
identity, but it is not yet a faithful arbitrary-asset handoff. A glTF node may carry
translation, quaternion rotation, non-uniform or negative scale, or a decomposable
matrix. The current prefab descriptor stores translation only. Mapping all generated
rooms to mesh zero would discard source hierarchy and transforms and is rejected.

## Primary authority

- Khronos glTF 2.0.1: <https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html>.
  Node hierarchies are disjoint strict trees. Local transforms are either a matrix or
  TRS, with `T * R * S` composition; global transforms are parent-global multiplied by
  local. A node may reference one mesh, and meshes contain one or more primitives.
- The same specification requires animated nodes to use TRS, defines skins through
  source-node joint indices and inverse-bind order, and connects animation channels to
  exact source node indices. Therefore animations and skins cannot be copied once and
  shared across multiple prefab occurrences without complete per-occurrence remapping.
- WebGL 2.0: <https://registry.khronos.org/webgl/specs/latest/2.0/>. GPU objects remain
  context-owned. Handoff composes CPU scene authority and lets the existing renderer
  upload/rebuild it; it does not transfer WebGL resources between sources.

## Selected model

1. Derive one immutable source-plan owner from a freshly decoded static glTF scene.
   Every source node becomes one prefab local entity using a deterministic 32-hex
   local ID derived from its node index. Parent links copy the validated glTF forest.
   The source-plan retains an explicit durable key → source-node map.
2. Nested-prefab compilation remains authoritative for generated durable IDs and
   translation overrides. Full-transform composition copies each mapped source node's
   local matrix, rotation, and scale, replacing only local translation with the
   compiled descriptor translation. This preserves rotation, negative/non-uniform
   scale, matrix orientation, multi-root structure, and all mesh nodes.
3. Distinct source meshes and primitive typed geometry remain shared once. Materials,
   samplers, embedded image records, and decoded-image owners are concatenated once per
   distinct source and every local index is explicitly remapped.
4. Source scenes are exclusive fresh decode owners. Successful composition transfers
   their decoded-image responsibility to one resident-scene owner. A separate `take`
   operation performs a one-time renderer handoff; before take, destroy closes images;
   after take, the renderer is the sole image closer. Failure closes every untransferred
   candidate exactly once.

## Rejected shortcuts

- Mesh-zero-per-room loses most imported assets.
- glTF node names are optional and non-unique, so they are not durable identity.
- Flattening world matrices destroys editable hierarchy and animation compatibility.
- Sharing one animated node hierarchy between rooms couples independent poses.
- Reusing a scene already owned by the viewport causes double-close and context-loss
  ambiguity. Generator sources must be freshly decoded from immutable catalog bytes.

## Novel improvement

The durable key is generated from `(source content identity, node index)` while the
render map retains source-node authority. Reimport can later compare a structural node
signature and repair keys explicitly, rather than letting display names silently
retarget overrides. Because geometry is shared per distinct source but node state is
per occurrence, memory becomes `O(source geometry + occurrences × transforms)`—the
minimum compatible with independently editable instances.

## Gates

- Exact pixels against direct loading for translated, rotated, negative-scale,
  multi-root, multi-mesh, multi-primitive, textured static fixtures.
- Source-node order, hierarchy, matrix/TRS, material/image/sampler remap oracle.
- Missing/duplicate/stale owners; unsupported skin/animation; close-before/after-take;
  failure at every allocation and renderer step; context loss/restore.
- At 10,000 occurrences, no geometry or decoded-image duplication, metadata <=64 MiB,
  composition <=100 ms on reference Chromium, and ordinary instancing remains active.

## Separate project requirement

The asset catalog is not presently synchronized into `ProjectEnvelope.assets`.
Prefab-scene saving must not invent an asset reference. A subsequent researched
transaction must commit imported asset metadata/source identity into the project
before prefab scene persistence can be production-authoritative.
