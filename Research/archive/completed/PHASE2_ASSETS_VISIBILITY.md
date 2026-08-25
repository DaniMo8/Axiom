# Phase 2 research: assets, textures, visibility, and collision

Status: reviewed design input  
Date: 2026-08-02

## Decisions

### Asset format

Use a self-written, restricted glTF 2.0 loader rather than OBJ. glTF is designed
for runtime delivery, explicitly defines typed accessors/buffer views, supports
indexed primitives, and has a path to materials, textures, animation, and binary
GLB without replacing the format later.

The first subset accepts one mesh primitive with:

- triangle mode;
- Float32 `POSITION`, `NORMAL`, and `TEXCOORD_0` accessors;
- unsigned-16 scalar indices;
- one embedded base64 or externally supplied buffer;
- tightly packed or valid byte-strided vertex attributes;
- no sparse accessors, morph targets, skinning, compression, or extensions.

Every offset, stride, count, component type, and buffer boundary is validated
before allocating output arrays. Unsupported valid glTF features produce an
explicit unsupported-feature error rather than malformed geometry.

### Textures and color

Color textures use `SRGB8_ALPHA8`; the sampling hardware decodes them to linear
space before lighting. Linear data textures must use `RGBA8`. WebGL 2 immutable
`texStorage2D` permits allocation to be finalized before upload. 3D color
textures receive a complete mip chain and trilinear minification; RGBA avoids
driver emulation commonly associated with three-channel formats.

### Visibility

Extract six planes from the combined view-projection matrix, normalize them once
per camera update, and test world-space bounding spheres. Sphere tests are
branch-light, transform cheaply under uniform scale, and are conservative.
An object is outside when its signed distance to any plane is less than
`-radius`. Boundary contact remains visible.

A spatial hierarchy is deferred: at small scene sizes, hierarchy traversal and
maintenance can cost more than a contiguous sphere scan. Benchmark linear scan
against a hierarchy before approval.

### Collision

Add sphere–sphere and ray–AABB queries as broad-phase foundations. They return
distances/booleans without allocating contact objects. Full collision manifolds,
continuous collision, and rigid-body response remain separate future contracts.

## Novel hypothesis

**Visibility stamps instead of visible-list clearing:** maintain an integer frame
stamp per object. Culling writes the current stamp only for visible objects;
consumers compare stamps rather than clearing a Boolean array every frame. This
removes an O(capacity) clear when the active set is sparse. It is beneficial only
when downstream consumers do not require a compact visible list, so both variants
will be benchmarked before use.

## Primary sources

- Khronos, [glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)
- Khronos, [WebGL 2 specification](https://registry.khronos.org/webgl/specs/latest/2.0/)
- Khronos/MDN, [WebGL texture best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)
- Khronos, [OpenGL clipping guidance](https://wikis.khronos.org/opengl/Clipping_FAQ)
