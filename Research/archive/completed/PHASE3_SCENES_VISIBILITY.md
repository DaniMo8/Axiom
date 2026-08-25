# Phase 3 research: scene delivery and measured visibility

Status: reviewed and applied  
Date: 2026-08-02

## Primary-source findings

- glTF 2.0 defines `.gltf` as a scene description containing node hierarchy,
  meshes, materials, cameras, and related descriptors. GLB packages JSON and a
  binary chunk in one file. The GLB header and every chunk are length-delimited
  and four-byte aligned.
- A glTF scene selects root nodes; nodes form a strict hierarchy and use either
  a matrix or decomposable translation/rotation/scale properties.
- Images may be stored in bufferViews when their MIME type is supplied. Textures
  resolve through texture-to-image indirection; materials resolve through
  texture indices.
- Base-color data is sRGB and must be converted to linear before lighting.
  Metallic/roughness and normal maps are linear data and must not share the sRGB
  upload path.
- WebGL guidance continues to favor immutable texture allocation, eager resource
  deletion, batching, no blocking production queries, and measured per-pixel
  memory budgets.

Sources:

- Khronos, [glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)
- Khronos, [WebGL 2.0 specification](https://registry.khronos.org/webgl/specs/latest/2.0/)
- MDN, [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

## Applied design

1. GLB is bounded at 256 MiB and structurally validated before scene parsing.
2. Uint32 indices remain Uint32. Splitting `test.glb` into Uint16 batches would
   duplicate vertices and increase submissions without evidence of a net win.
3. Mesh primitive GPU owners are unique per source primitive; node instances
   reference them rather than duplicating GPU buffers.
4. Only images referenced as base color enter immutable sRGB GPU storage.
   Metallic/roughness and normal images are parsed and decoded but deliberately
   await a linear-texture/PBR contract.
5. The scene graph uses packed local/world matrices and a precomputed
   parent-before-child order.
6. The visibility queue replaces its count instead of clearing its backing
   array. Stable source order makes results deterministic and avoids sorting
   until material/depth sorting has its own measured contract.

## Measurements

Local Node measurements, 30 warmed samples where applicable:

| Workload | Result |
|---|---:|
| Validate/split 21,847,308-byte `test.glb` | 8.38 ms |
| Convert real scene, 336,187 vertices / 1,783,767 indices | 48.35 ms |
| Visibility queue, 100,000 instances, median | 15.154 ms |
| Visibility queue, 100,000 instances, P95 | 17.364 ms |
| Visibility queue, median cost | 151.5 ns/instance |

The provisional 2 ms visibility budget therefore supports roughly 10,000 to
12,000 instances on this CPU, not 100,000. A hierarchy is still deferred until
a representative spatial distribution demonstrates that traversal and update
cost beat the linear queue.

## Outside-the-box conclusion

The useful breakthrough here is not a novel hierarchy. It is preserving a
single immutable primitive owner while separating cheap node instances and a
compact, overwrite-only visibility queue. This attacks memory duplication and
draw preparation simultaneously, remains easy to reconstruct after context
loss, and leaves spatial acceleration as an evidence-driven replacement rather
than an architectural dependency.
