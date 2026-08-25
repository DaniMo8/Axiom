# Phase 3 scene pipeline function specifications

Status: APPROVED — see `PHASE3_VERIFICATION.md`  
Date: 2026-08-02

These contracts precede all Phase 3 code. No function in this document may be
called by the application until its isolated tests, compatibility review,
benchmark where applicable, strict build, and registry approval pass.

## Asset contracts

### AX-AST-004 — `parseGlb`

- Purpose: validate a GLB 2.0 container and expose its JSON document and BIN
  chunk without copying the binary payload.
- Input: `ArrayBuffer`, 20 bytes through 256 MiB.
- Output: `{ document, binary }`; `binary` is an `ArrayBuffer` view-compatible
  slice whose length equals the declared glTF buffer length.
- Validation: magic, version 2, declared file length, 4-byte chunk alignment,
  JSON-first ordering, exactly one JSON chunk, at most one BIN chunk, known
  chunk bounds, UTF-8 JSON, root object, and buffer length.
- Failure: `TypeError` for wrong input/JSON shape; `RangeError` for bounds and
  limits; `Error` for unsupported container structure.
- Allocation: JSON text/document and one exact BIN copy, once during loading.
- Compatibility: ECMAScript 2022 `DataView`, `TextDecoder`.

### AX-AST-005 — `parseGltfScene`

- Purpose: convert the supported glTF 2.0 scene subset into immutable CPU scene
  descriptions with multiple nodes, meshes, triangle primitives, materials,
  and embedded images.
- Inputs: validated document object and binary buffer up to 256 MiB.
- Output: meshes with interleaved position/normal/UV floats and Uint16 or Uint32
  indices; primitives; node parent/child topology and local matrices; scene root
  indices; PBR material factors and texture references; embedded JPEG/PNG byte
  views; local bounding spheres.
- Supported ranges: 1..65,535 nodes; 1..65,535 meshes; 1..262,144 primitives;
  1..1,048,575 vertices per primitive; 3..6,291,450 indices per primitive;
  0..65,535 materials and images.
- Validation: all collection references, acyclic single-parent hierarchy,
  selected scene roots, finite matrices/TRS values, accessor alignment and
  bounds, triangle mode, finite vertex data, index range, material factors,
  texture/image indirection, and image MIME/bufferView boundaries.
- Canonical accessor policy (2026-08-02 conformance hardening): one cold-load
  validator owns bufferView bounds, component alignment, stride, count, sparse
  rejection, component type, shape, and normalization. Mesh attributes require
  `ARRAY_BUFFER` when a target is declared; indices require
  `ELEMENT_ARRAY_BUFFER`. `normalized` is rejected for floating-point and
  unsigned-int accessors, and for every mesh accessor in the supported profile.
  Stride is an integer 4..252 where present, is component-aligned, and is at
  least the element byte length. Arithmetic is bounded before any decoded
  allocation. General accessor count is `[1,6,291,450]`, matching the supported
  primitive index ceiling; bufferView and 256 MiB bounds still limit actual
  ownership.
- Failure: rejects sparse accessors, required extensions, non-triangle modes,
  missing normals/UVs, and unsupported image transport explicitly.
- Allocation: cold-load only; no frame-time work.

### AX-AST-006 — `loadGlbScene`

- Purpose: bounded same-origin acquisition, parsing, and browser image decode.
- Inputs: HTTP(S) or relative URL of length 1..2048; injectable fetcher and
  image decoder; response limit 256 MiB.
- Output: parsed scene plus one decoded image source per embedded image.
- Failure: rejects unsafe schemes, unsuccessful status, oversized responses,
  parse failure, unsupported MIME, and decode failure.
- Ownership: caller owns decoded images and must call `close` when available.
- Compatibility: Fetch, Blob, and `createImageBitmap`; decoder is injectable for
  deterministic non-browser tests.

## Scene contracts

### AX-SCN-001 — `createSceneGraph`

- Purpose: allocate fixed typed-array local/world transform storage and topology
  from a validated scene asset.
- Input: 1..65,535 validated nodes.
- Output: graph with immutable parent order and mutable world matrices.
- Allocation: once; exact `nodeCount * 32 * 4` matrix bytes plus topology.
- Rendering boundary: AX-APP-013 accepts rigid or uniform-scale node matrices;
  the graph itself preserves non-uniform transforms for culling and future
  inverse-transpose normal-matrix integration.

### AX-SCN-002 — `updateSceneWorldTransforms`

- Purpose: calculate every selected node's world transform in parent-before-
  child order.
- Input: valid graph created by AX-SCN-001.
- Output: same graph; all world matrices updated.
- Hot path: O(nodes), deterministic, no intentional allocation.

## Visibility contracts

### AX-CUL-003 — `createVisibilityQueue`

- Purpose: preallocate a compact primitive-instance queue.
- Input: integer capacity 1..1,048,575.
- Output: queue with `Uint32Array` instance indices and count zero.
- Allocation: creation only.

### AX-CUL-004 — `buildVisibilityQueue`

- Purpose: conservatively cull world-space primitive spheres and write visible
  instance indices in stable input order.
- Inputs: normalized six-plane array; packed local centers/radii; packed world
  matrices; instance-to-node mapping; preallocated queue with sufficient
  capacity; count 0..capacity.
- Output: visible count 0..instanceCount and updated queue.
- Transform rule: center uses the affine matrix; radius uses the maximum length
  of its three basis columns, remaining conservative under non-uniform scale.
- Hot path: O(instances), no intentional allocation, no list clearing beyond
  replacing `count`.

## GPU contracts

### AX-GPU-012 — `createSceneIndexedMesh`

- Purpose: own one static position/normal/UV VAO, VBO, and 16- or 32-bit IBO.
- Inputs: finite interleaved `Float32Array` stride 8 and matching `Uint16Array`
  or `Uint32Array` triangle indices.
- Output: explicit owner with index count/type and exact byte estimate.
- Failure: validation precedes allocation; partial allocation is deleted.

### AX-GPU-013 — `createSrgbTextureFromSource`

- Purpose: upload a decoded color image into immutable `SRGB8_ALPHA8` storage.
- Inputs: WebGL2 context; source width/height integers 1..MAX_TEXTURE_SIZE; valid
  `TexImageSource`.
- Output: AX-GPU-007-compatible texture owner with full mip chain.
- Failure: partial texture is unbound and deleted.
- Color rule: base-color and emissive images use this function; linear data maps
  require a separate future contract.

## Approval gates

- Malformed GLB and reference-corruption tests.
- Multi-root, multi-node, multi-primitive, cycle, and shared-child tests.
- Matrix and TRS transform tests including non-uniform scale.
- Uint16/Uint32 GPU ownership and cleanup tests.
- Image indirection, MIME, and decode failure tests.
- Visibility correctness and measured linear-queue benchmark.
- Real rendering of `test.glb`, lifecycle/context reconstruction, desktop and
  mobile browser checks, and zero browser warnings.

## Application contracts

### AX-APP-013 — `createSceneEngine`

- Purpose: compose a decoded scene, graph, visibility storage, GPU primitives,
  base-color textures, controls, diagnostics, and context reconstruction.
- Inputs: canvas, diagnostics element, and AX-AST-006 scene.
- Output: stopped engine with all resources owned or a fully cleaned failure.
- Instance rule: only mesh-bearing nodes reachable from the selected glTF scene
  roots are submitted; off-scene nodes remain parsed metadata.
- Allocation: initialization only; retains CPU asset descriptions and decoded
  images for context restoration.

### AX-APP-014 — `startSceneEngine`

- Purpose: start exactly one animation-frame chain.
- Failure: rejects a destroyed engine; repeated starts are idempotent.

### AX-APP-015 — `stopSceneEngine`

- Purpose: cancel the active frame chain; repeated stops are idempotent.

### AX-APP-016 — `destroySceneEngine`

- Purpose: stop, detach listeners, destroy every GPU owner, and close decoded
  images exactly once where supported.

### AX-APP-017 — `runSceneEngineFrame`

- Purpose: update camera/transforms, build the measured visibility queue, and
  submit visible primitives in stable order.
- Hot path: no intentional allocation or synchronous GPU queries.

### AX-APP-018 — `testSceneContextRecovery`

- Purpose: invoke standardized development-only context loss/restoration.
- Input: integer restore delay 0..5000 ms.
- Output: `false` when unavailable/lost/destroyed; otherwise `true`.
