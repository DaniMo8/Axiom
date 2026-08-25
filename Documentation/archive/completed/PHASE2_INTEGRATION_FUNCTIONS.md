# Phase 2 integration function specifications

Status: APPROVED  
Date: 2026-08-02

## AX-AST-002 `decodeGltfBufferDataUri(document)`

- Input: unknown parsed glTF document containing exactly one buffer with a base64
  data URI using `application/octet-stream` or `application/gltf-buffer`.
- Output: newly owned `ArrayBuffer` whose byte length exactly equals the buffer's
  declared `byteLength`, range `[1,268435456]`.
- Rejects malformed structure, unsupported media/encoding, invalid base64,
  whitespace, noncanonical padding, and length mismatch.
- Allocation: decoded load-time bytes; O(encoded length).

## AX-AST-003 `loadEmbeddedGltf(url, fetcher)`

- Inputs: same-origin relative or HTTP(S) URL string length `[1,2048]`; fetch-like
  function returning a Response. Credentials are `same-origin`; response size is
  limited to 16 MiB by content length and final text length.
- Output: Promise resolving to `LoadedGltfMesh` by JSON parsing, AX-AST-002, and
  AX-AST-001.
- Failure: network/status/size/JSON/asset errors reject with bounded diagnostics.
- This is initialization-only and may allocate/promote promises.

## AX-GPU-009 `createTexturedIndexedMesh(gl,vertices,indices)`

- Inputs: finite Float32 vertices with stride 8 floats: position3, normal3, UV2;
  Uint16 triangle indices, positive count divisible by 3, each in range.
- Output: owned static VAO/VBO/IBO, index count, and exact byte estimate.
- Attribute locations: position 0, normal 1, UV 2; byte stride 32.
- Failure: validation precedes allocation; partial resources are deleted.

## AX-GPU-010 `createTexturedProgram(gl)`

- Creates a GLSL ES 3.00 program using position, normal, UV, model/view-projection,
  base-color sRGB texture, color factor, and directional light.
- Texture samples are already linear because storage is SRGB8_ALPHA8. Shader
  lighting operates in linear space, then RGB is encoded for the standard canvas
  output; alpha remains linear.
- Required uniform locations are validated. Temporary shaders are always deleted.

## AX-GPU-011 `destroyTexturedProgram(gl,program)`

- Idempotently deletes the owned program exactly once.

## AX-APP-007 `createTexturedEngine(canvas,diagnostics,meshData)`

- Creates the textured program, eight-float mesh, immutable checker texture,
  camera/picking/diagnostic storage, and lifecycle listeners.
- Retains CPU mesh descriptions and texture pixels for context restoration.
- Failure cleans every resource and listener created by the call.

## AX-APP-008 `startTexturedEngine(engine)`

- Idempotently schedules the stable animation callback; rejects destroyed state.

## AX-APP-009 `stopTexturedEngine(engine)`

- Idempotently cancels animation scheduling.

## AX-APP-010 `destroyTexturedEngine(engine)`

- Idempotently stops, unregisters listeners, and destroys all owned GPU resources.

## AX-APP-011 `runTexturedEngineFrame(engine,timestampMs)`

- Renders only through approved dependencies, performs no synchronous GPU query,
  and intentionally allocates only its throttled diagnostic string.

## AX-APP-012 `testTexturedContextRecovery(engine,delayMs)`

- Development-only standardized context-loss diagnostic with integer delay
  `[0,5000]`; returns false when unavailable/destroyed/already lost.
- Successful restoration must rebuild program, mesh, and texture from retained
  CPU descriptions.
