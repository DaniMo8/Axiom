# Phase 5 PBR research

Status: historical result superseded by Phase 5B controlled GPU timing  
Date: 2026-08-02

## Decisions

- Base-color textures remain immutable `SRGB8_ALPHA8`; hardware sampling
  converts their RGB values to linear.
- Metallic/roughness and normal textures use immutable `RGBA8`. Treating these
  maps as sRGB would corrupt material parameters and tangent normals.
- Packed metallic/roughness uses blue for metallic and green for roughness.
- Normal samples are remapped from `[0,1]` to `[-1,1]` and normalized after
  filtering.
- A derivative cotangent frame is evaluated before adding CPU tangent storage.
  It saves four floats per vertex and naturally follows the interpolated UV
  parameterization, but can be more expensive on fragment-heavy scenes.
- The first PBR tier uses one directional light and a bounded ambient term. Image
  based lighting requires separate environment-map ownership and convolution
  contracts; it is not silently approximated as a complete glTF reference look.

## Sources

- Khronos, [glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)
- Khronos, [official glTF Sample Viewer](https://github.com/KhronosGroup/glTF-Sample-Viewer)
- Khronos, [KTX material texture guidance](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_texture_basisu/README.md)
- Khronos, [WebGL 2.0 specification](https://registry.khronos.org/webgl/specs/latest/2.0/)

## Memory hypothesis

The Phase 4 LOD has 165,576 vertices. A stored tangent `vec4` would consume
2,649,216 additional bytes before alignment or duplicated LODs. Derivative
reconstruction retains the existing vertex buffer and will be adopted only if
the measured fragment cost stays inside the frame budget.

## Experiment result

The derivative reconstruction was not retained in production. It rendered
correctly and avoided the proposed 2,649,216-byte tangent buffer, but clean
repeat measurements exposed a fill-rate regression: 55–62 ms P95 at the prior
2× drawing-buffer scale and 20.90 ms at 1×. The first 7.00 ms observation was
therefore treated as an invalid inherited-session result, not selected evidence.

The experimental texture-inclusive GPU ledger rose from the Phase 4 geometry-focused estimate
to 72.0 MiB. This is intentional: it now counts the immutable mip chains for the
base-color, metallic/roughness, and normal images as well as geometry and the
fallback texture. Texture transcoding/compression is deferred until a separately
researched, specified, and measured capability exists. A later PBR attempt should
A/B stored tangents, shader term simplification, and an approved adaptive
resolution controller across fresh browser processes.

Phase 5B completed that work. Alternating 2560×1440 trials measured about
0.022 ms median incremental GPU cost for derivative normal mapping and restored
Tier 2 to production. The original rejection remains an audit record of a
measurement-method failure and context-stress warning.
