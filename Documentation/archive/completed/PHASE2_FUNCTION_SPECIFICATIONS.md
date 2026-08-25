# Phase 2 function specifications

Status: mixed; each function heading records its current state  
Date: 2026-08-02

## AX-AST-001 `parseGltfMesh(document, binary)` — APPROVED

- Inputs: parsed unknown JSON value and an `ArrayBuffer` no larger than 256 MiB.
- Supported document: glTF 2.x, one selected triangle primitive; Float32 VEC3
  positions/normals, Float32 VEC2 UVs, Uint16 scalar indices.
- Output: newly owned interleaved Float32 vertices with eight floats per vertex,
  Uint16 indices, and local bounding-sphere center/radius.
- Ranges: 1–1,048,575 vertices; 3–6,291,450 indices divisible by three; every
  numeric attribute finite; every index in range.
- Failure: `TypeError` for structural invalidity, `RangeError` for bounds/ranges,
  `Error` with `unsupported` prefix for valid features outside the subset.
- Allocation: load-time output and parsing metadata only; O(vertices+indices).

## AX-GPU-007 `createSrgbTexture2D(gl,width,height,pixels)` — APPROVED

- Inputs: dimensions integers `[1,MAX_TEXTURE_SIZE]`; RGBA Uint8 pixels exactly
  `width*height*4` bytes.
- Output: owned texture, dimensions, mip count, exact estimated byte count.
- Behavior: immutable SRGB8_ALPHA8 storage, complete mip chain, linear magnification,
  trilinear minification, repeat wrap, mip generation.
- Failure: validates before allocation; deletes partial resource before throwing.

## AX-GPU-008 `destroyTexture2D(gl,texture)` — APPROVED

- Idempotently deletes its non-null WebGL texture.

## AX-CUL-001 `extractFrustumPlanes(output,viewProjection)` — APPROVED

- Inputs: Float32 output length >=24 and finite matrix length >=16.
- Output: six normalized planes `[a,b,c,d]`: left, right, bottom, top, near, far.
- Failure: `RangeError` before mutation for short/non-finite/degenerate inputs.
- Allocation: none; O(1).

## AX-CUL-002 `sphereIntersectsFrustum(planes,x,y,z,radius)` — APPROVED

- Inputs: normalized finite plane array; finite center; radius `[0,1e12]`.
- Output: false only when wholly outside at least one plane; boundary is true.
- Allocation: none; at most six plane tests.

## AX-COL-001 `spheresOverlap(ax,ay,az,ar,bx,by,bz,br)` — APPROVED

- Finite centers; radii `[0,1e12]`; returns true for overlap or contact.
- Guards squared-distance overflow by rejecting non-finite intermediate results.
- Allocation: none; O(1).

## AX-COL-002 `intersectRayAabb(origin,direction,minimum,maximum)` — APPROVED

- Arrays length >=3 and finite; direction normalized within `1e-4`; componentwise
  minimum <= maximum.
- Output: nearest non-negative entry distance, zero when origin is inside, or
  Infinity for a miss. Parallel slab components are handled without division.
- Allocation: none; O(1).
