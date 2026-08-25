# prefab render-residency research

Status: COMPLETE — DESIGN SELECTED, IMPLEMENTATION NOT STARTED  
Updated: 2026-08-07

## Question

How should a persisted `generated-indoor-prefab` scene become one renderable
`DecodedGltfScene` without duplicating immutable geometry, prematurely closing
decoded images, or weakening Axiom's exact teardown and context-recovery rules?

## Primary sources

- Khronos glTF 2.0.1: <https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html>.
  A glTF scene selects root nodes; nodes form the transform hierarchy; a mesh is an
  array of primitives and may be referenced by multiple nodes. Global winding is
  affected by the node transform determinant. This permits immutable mesh sharing,
  but requires explicit index remapping when independent documents are composed.
- WebGL 2.0: <https://registry.khronos.org/webgl/specs/latest/2.0/>. WebGL objects
  belong to a context, deleted objects cannot be rebound, index and other-data
  buffers have incompatible binding classes, and out-of-bounds indexed draws fail.
  A composed CPU scene therefore must not pretend that GPU owners are transferable.
- WebGL 2 instancing: <https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/vertexAttribDivisor>.
  Per-instance attributes advance independently of vertex attributes. Axiom already
  exploits this after canonical queue construction; prefab composition should expose
  shared mesh identity so that path remains available rather than baking vertices.

## Existing Axiom constraints

- `createSceneEngine` consumes one `DecodedGltfScene`, uploads its resources, and
  closes every decoded image exactly once on failure or destruction.
- Prefab compilation publishes durable descriptors and exact source provenance, not
  render resources. Asset source keys can repeat across many rooms.
- glTF node, mesh, skin, material, texture and animation indices are local to one
  source document. Blind array concatenation corrupts every cross-reference.
- Animation channels and skins are source-node-relative. Replicating an animated
  source requires an independent node hierarchy per occurrence, while meshes,
  materials, encoded bytes, and decoded pixels may remain shared.

## Alternatives

1. Bake every occurrence into new vertex buffers. Rejected: memory grows with
   occurrence count, destroys instancing identity, and turns transform edits into
   geometry rebuilds.
2. Give the renderer a heterogeneous list of source scenes. Deferred: structurally
   clean long-term, but it expands nearly every current renderer contract and makes
   this milestone inseparable from multi-scene GPU residency.
3. Compose one indexed decoded-scene facade from immutable source arrays. Selected
   for the current renderer. Mesh objects and their typed geometry are shared by
   reference; nodes are newly allocated and indices are remapped. Materials,
   samplers, images, skins, and animations are copied/remapped only where necessary.

## Selected ownership model

Each source binding supplies a live decoded scene plus an exclusive image-lease
factory. Composition never owns or closes the source scene directly. For every
distinct source image used by the result, the factory returns a new wrapper with the
same width/height/pixel source and an idempotent `close()` that releases exactly one
lease. The result owns only those wrappers. This aligns with the existing renderer's
consume-and-close behavior and makes rollback exact.

The first implementation deliberately accepts static, image-free prefab sources and
an explicit ordered local-key-to-mesh mapping. glTF nodes have no required durable
name, while prefab occurrence keys are Axiom authoring identities; inferring one from
the other would be nondeterministic and is rejected.
This is a useful vertical slice, not a hidden limitation: skins, animations, and
decoded images reject before publication until their lease/remapping contracts are
separately specified. Static source meshes and materials are shared once per distinct
source, while occurrence nodes are emitted per descriptor. This immediately enables
large indoor scenes without vertex duplication and preserves ordinary instancing.

## Novel hypotheses and gates

- **Structure-of-references composition:** copying only node transforms while sharing
  mesh primitives should make CPU geometry bytes `O(distinct sources)`, not
  `O(occurrences)`. Reject if any primitive typed array is cloned or mutated.
- **Stable source blocks:** assign mesh/material blocks in lexicographic source-key
  order, independent of room generation order. This makes the composed layout and
  hashes stable under equivalent input enumeration.
- **Affine determinant fence:** reject singular transforms; retain negative
  determinant transforms because the renderer already derives world transforms and
  glTF defines their winding implication. Pixel tests must cover mirrored instances.
- **Two-phase publication:** validate all owners, references, ranges, byte ceilings,
  and exact occurrence consumption before constructing the public owner. Any failure
  closes no upstream resource and publishes nothing.
- **Measured adoption:** at 10,000 occurrences of one cube source, primitive vertex
  and index buffer identity must remain single-instance, composition must stay under
  100 ms in Chromium reference hardware, and owned metadata must remain under 8 MiB.

## Compatibility and risks

The selected slice uses only typed arrays and ordinary WebGL2 scene ingestion, so it
adds no extension requirement. Context restoration reuploads the composed facade as
today. Principal risks are index-remap mistakes, alias mutation, duplicate source
ambiguity, stale prefab ownership, accidental image closure, and project/source
version races. Tests must inject every one of these failures.

## Decision

Specify a static prefab decoded-scene owner first. Do not integrate it until hostile
Node tests, real Chromium limits, full governance, renderer pixels, context recovery,
and exact teardown pass. Animated/image-bearing prefab residency is the next explicit
research slice; it must not be silently approximated.
