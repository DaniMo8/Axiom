# Milestones 15–18 residual closure specifications

Status: APPROVED FOR ISOLATED IMPLEMENTATION  
Date: 2026-08-06

These amendments change existing approved owners. They add no production export.

## AX-AST-006 / AX-AST-011 image-budget amendment

- Embedded input is declared `image/png` or `image/jpeg`, bytes `[1,256 MiB]`.
- Before decode, inspect a complete PNG `IHDR` or JPEG Start-of-Frame header.
- Width/height are integers `[1,16384]`; pixels are `[1,67108864]` individually
  and cumulatively across the scene.
- The decoded owner must report the exact inspected dimensions.
- Malformed/truncated/unsupported headers reject before decoder invocation.
- Decode/dimension/budget failure closes the current decoded owner when one exists
  and all earlier decoded owners exactly once; no scene owner is published.

Private helpers:

- AX-INT-AST-017 `inspectImageDimensions(bytes,mimeType)` returns frozen integer
  `{width,height,pixels}` within the limits; read-only O(header scan), no retained
  ownership, and throws before decode on malformed, unsupported, or excessive data.
- AX-INT-AST-018 `decodeSceneImages(images,decoder)` returns owned decoded images;
  cold asynchronous O(image count + inspected header bytes), enforces the cumulative
  limit and exact decoded sizes, and closes all partial ownership on failure.

## AX-APP-013 sampler and instance amendments

- Equal `(magFilter,minFilter,wrapS,wrapT)` descriptors share one immutable sampler
  owner. `textureSamplers` retains per-glTF-index lookup aliases.
- GPU cleanup deletes each unique sampler owner once, including partial creation and
  context restoration failure.
- Selected-scene instance count is integer `[1,4096]`; larger input rejects before
  instance-array or GPU allocation and closes transferred decoded images.

Private helpers:

- AX-INT-APP-009 `samplerDescriptorKey(descriptor)` returns a collision-free
  colon-delimited key for the four already-validated integer enums; allocation is
  cold-path only.
- AX-INT-APP-010 `sampleScenePoseAtCurrentTime(engine)` publishes the current base
  and additive pose, transforms, palettes, and skinned bounds without advancing
  time or accumulated root motion; no intentional steady-state allocation.

## AX-ANI-008 paused-seek amendment

- Input remains finite normalized time `[0,1]`; `1` maps immediately below duration
  for looping continuity.
- Clears an active cross-fade and samples the base/additive pose immediately whether
  playback is paused or running.
- Resets root-motion sampling history without altering accumulated displacement.
- Failure validation occurs before mutation.

## Verification gates

- PNG/JPEG boundaries, truncation, oversized and cumulative bombs, decoder-not-called,
  decoded-size mismatch, and exact-close tests.
- Duplicate/non-duplicate sampler ownership, failure rollback, context reconstruction,
  and exact-once destruction tests.
- Paused/running seek pose, additive pose, transition cancellation, root-motion jump
  prevention, endpoint, and atomic failure tests.
- Exactly 4,096 instances accepted and 4,097 rejected before GPU allocation.
- Full governance, type checks, assets, rig reproducibility, unit/integration tests,
  Chrome lifecycle/context/visual/performance gate, then available browser families.

## AX-TOOL-CDP-005 fallback-tier amendment

- The full Chrome scope temporarily selects production quality tiers `0`, `1`, and
  `2` on the live engine, waits for a rendered frame, and captures visible-pixel,
  WebGL-error, diagnostics, frame, and GPU evidence for each.
- The tool restores the detected tier before later lifecycle checks. Test-only
  selection never enters production UI or runtime policy.
- Every tier must render at least one non-background pixel with `NO_ERROR`; Tier 0
  and Tier 1 must identify their selected tier in diagnostics.

## AX-TOOL-BLD-001 — `buildStandaloneAxiom`

- Inputs: workspace directory, output HTML path, and optional hash-sidecar path;
  each is a non-empty absolute or workspace-relative filesystem string.
- Reads only the compiled production modules named by `production-modules.json`,
  `index.html`, `styles.css`, and `human-rigged.glb`.
- Rewrites compiled relative module specifiers to deterministic import-map keys,
  embeds modules as base64 data URLs, embeds CSS and the default GLB, and replaces
  the network default-asset fetch with a self-contained `Response` provider.
- The provider decodes the default asset once into one private immutable source byte
  array, releases the larger base64 string, and returns a fresh independently
  consumable `Response` on every call. This permits New/Open scene synchronization
  without reusing consumed decoded-image ownership. Retained bytes equal the embedded
  asset length and remain bounded by the 256 MiB gate.
- Output: `{bytes,sha256,moduleCount}` with safe integers and a lowercase 64-digit
  SHA-256. Writes one deterministic UTF-8 HTML artifact and optional hash sidecar.
- Rejects missing manifest modules, path escape, unresolved relative imports,
  unexpected index composition, or an asset above 256 MiB before publication.
- Cold tooling path; O(total compiled code + CSS + asset bytes) time and memory.
- Compatibility target: HTML import maps, data-URL ES modules, `atob`, `Response`,
  WebGL 2, and File API. Direct `file:` launch is mandatory.

Verification: two builds are byte-identical; hash recomputation matches; repeated
embedded fetches byte-match; no external script/style/model URL remains; file-origin browser startup renders visible pixels,
imports a user-selected GLB, and reports no console/WebGL error.

## AX-TOOL-FIX-001 — `buildMaterialFixture`

- Inputs: workspace directory and output GLB path, both non-empty absolute or
  workspace-relative strings resolving inside the workspace.
- Output: `{bytes,sha256}` for a deterministic GLB 2.0 scene containing separately
  visible OPAQUE, MASK, BLEND, emissive, normal-scale, occlusion, and duplicate
  sampler-ownership cases. SHA-256 is lowercase 64-digit hexadecimal.
- Embedded images are two self-generated valid 1×1 PNG owners. Geometry is five
  indexed UV-mapped quads with finite bounds, normals, and separated nodes.
- Rejects path escape before write. No source file is read or mutated; publication
  is one complete write after all JSON/BIN length and alignment checks.
- Cold tooling path, O(fixture bytes), Node built-ins only.

Verification: two builds byte-match; AX-AST-004/005/006 parse and decode ownership;
Chrome/Edge import it, render expected color/coverage classes, report `NO_ERROR`,
and recover context without changing the reference classification.

Private browser helper AX-INT-TOOL-CDP-001 `collectMaterialEvidence(client)` takes
one live loopback CDP client after fixture import and returns non-negative integer
pixel counts for red opaque, green mask, blue blend, magenta emissive, and neutral
normal/occlusion classes plus the WebGL error. It reads one complete rendered frame,
allocates only in the verification browser, and mutates no engine owner. Acceptance
requires at least 32 pixels in every intended visible class, at most 8 green pixels
for the rejected mask, and `NO_ERROR`.
