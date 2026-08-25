# Local GLB asset import specifications

Status: LOADER APPROVED; APPLICATION TRANSACTION APPROVED; NATIVE CHOOSER MANUAL  
Date: 2026-08-03

Research basis: Khronos glTF 2.0.1 assigns Binary glTF the `.glb` extension and
`model/gltf-binary` media type. The W3C File API exposes user-selected file
metadata before asynchronous byte acquisition, allowing the engine to enforce
its memory ceiling before calling `arrayBuffer()`.

## AX-AST-011 — `loadGlbFile`

- Signature: `(file: File, decoder?: SceneImageDecoder) => Promise<DecodedGltfScene>`.
- Input: a user-selected `.glb` file, 20 bytes through 256 MiB. MIME may be
  `model/gltf-binary`, `application/octet-stream`, or empty because local file
  type reporting varies by platform.
- Validation occurs before reading: File instance/shape, bounded UTF-16 name,
  case-insensitive `.glb` suffix, integer size, and permitted MIME.
- The returned `ArrayBuffer` length must equal the previously validated file
  size and remain within the same limit, preventing metadata/read races from
  silently widening ownership.
- Output and parser behavior match AX-AST-006, including one decoded image owner
  for every supported embedded PNG/JPEG.
- Decode failure closes every image decoded earlier in the same attempt.
- No object URL is created, no path is exposed, no upload/network request occurs,
  and the browser-selected `File` is never mutated.
- Allocation: one file buffer, canonical parser ownership, and decoded images;
  cold user interaction only.

## Application replacement transaction

- Calling AX-APP-013 transfers decoded-image ownership immediately. Every
  construction failure, including validation and platform acquisition before a
  complete engine object exists, closes each transferred image exactly once.
- Build and validate the new CPU scene, optional LOD, WebGL engine, and UI clip
  metadata before destroying the current engine.
- A failed read, parse, decode, LOD, shader, texture, or mesh allocation leaves
  the current engine running and reports the error in the status region.
- Once the replacement engine is fully created, stop/destroy the old owner,
  publish the new owner, start it, then refresh clip controls.
- Repeated imports must not accumulate DOM listeners, decoded images, animation
  frames, GPU buffers, programs, or textures.

## Approval gates

- Valid file, empty MIME, octet-stream MIME, upper/lowercase suffix, malformed
  extension/type, zero/oversize length, length race, parse failure, partial image
  decode failure, and real `human-rigged.glb` tests.
- Browser file-control semantics, successful replacement, failed-import rollback,
  animation UI refresh, rendering, and lifecycle recovery.

## Approval evidence

- Real `human-rigged.glb` passes with registered, octet-stream, and empty MIME
  types; uppercase suffix compatibility passes.
- Invalid extension, MIME, empty size, read-length race, and partial image decode
  rollback pass. Three decoded images and the `Idle` clip survive valid import.
- Production integration compiles a transactional replacement path: candidate
  parse/LOD/GPU ownership completes before the current engine is destroyed.
- The real browser exposes a labelled native Import GLB control and retains the
  animated default scene. The available automation sandbox cannot set native
  chooser files, so operating-system chooser selection remains an explicit
  manual compatibility step rather than claimed automated evidence.
- Current repository gate: 83 governed exported functions, deterministic asset
  verification, all TypeScript targets clean, and 110/110 tests passing.
- Automated file-input selection remains the next Milestone 12 task. It will use
  a self-written CDP harness to assign files directly to the native input; the
  operating-system dialog's appearance remains a manual compatibility check.
