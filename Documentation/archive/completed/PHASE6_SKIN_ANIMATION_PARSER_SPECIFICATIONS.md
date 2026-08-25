# Phase 6 skin and animation parser function specifications

Status: APPROVED FOR PRODUCTION — see integration verification  
Date: 2026-08-02

These functions form an isolated ownership boundary. They must not be imported
by the application or render loop until every gate below passes and the approved
function registry is updated.

## Design decision

The canonical cold-load accessor reader is shared by mesh, animation, and skin
data. Animation accessors need `VEC4` and `MAT4`, normalized integer joint weights, and different count
relationships. A separate validator avoids widening the trusted mesh path and
keeps malformed animation data failure-atomic.

All accepted binary values are copied into immutable-by-contract typed-array
owners during load. Runtime sampling never reads JSON, `DataView`, or untrusted
buffer offsets. This spends bounded load-time memory to remove validation,
indirection, and parsing from frames.

## AX-AST-009 — `parseGltfAnimationData`

- Signature: `(document, binary, nodeCount) => GltfAnimationData`.
- `document`: parsed glTF 2.x object already accepted by `parseGlb`.
- `binary`: `ArrayBuffer`, length `[1,268435456]` bytes.
- `nodeCount`: integer `[1,65535]`, equal to the validated scene node count.
- Output owns frozen arrays of skins, clips, samplers, and channels. Typed-array
  payloads are not shared with the source buffer.
- Empty/missing `skins` and `animations` produce empty owners.
- Limits: at most 256 skins, 65,535 total joints, 4,096 clips, 65,535 channels
  per clip, 1,048,576 keys per sampler, 600,000 seconds per clip, and 256 MiB
  combined decoded animation payload.
- Complexity: O(joints + keys + output components); allocations occur only at
  load time.
- Failure: `TypeError`, `RangeError`, or `Error` before publishing any owner.

### Skin owner

- A skin owns `Uint32Array joints` in glTF joint order and `Float32Array
  inverseBindMatrices` containing exactly `16 * joints.length` column-major
  values.
- Missing inverse bind matrices generate identity matrices.
- Joint indices are unique and within `[0,nodeCount-1]`.
- Skeleton, when present, is a valid node index.
- Inverse bind matrices are finite `FLOAT/MAT4`; accessor count equals joint
  count. Singular matrices are allowed because glTF does not forbid them and
  the runtime only multiplies them.

### Animation sampler owner

- Input times are copied to a strictly increasing finite non-negative
  `Float32Array`; first/last time define clip bounds.
- Interpolation is `STEP`, `LINEAR`, or `CUBICSPLINE` only.
- Output is a finite `Float32Array`. Component count is determined by its sole
  channel target: translation/scale use 3 and rotation uses 4.
- LINEAR/STEP output count equals input count. CUBICSPLINE output count equals
  three times input count in in-tangent/value/out-tangent order.
- A sampler referenced by channels with different target component counts is
  rejected rather than duplicated implicitly.

### Animation channel owner

- Sampler and target-node indices are in range.
- Target path is `translation`, `rotation`, or `scale`; morph weights are not
  approved in this phase.
- Each `(node,path)` pair appears at most once per clip.
- Rotation key values are non-zero and normalized during load; cubic-spline
  tangents are not normalized. Runtime cubic rotation results must be normalized.

## AX-AST-010 — `validateSkinnedPrimitiveAttributes`

- Signature: `(document, binary, attributes, vertexCount) => SkinAttributes`.
- Inputs refer to a primitive already validated by the mesh parser;
  `vertexCount` is integer `[1,1048575]`.
- Output owns interleaved `Uint16Array joints` and `Float32Array weights`, four
  components per vertex. `JOINTS_0` accepts unsigned byte/short; `WEIGHTS_0`
  accepts float or normalized unsigned byte/short.
- Both attributes must be present together, be `VEC4`, and match vertex count.
- Joint components are preserved exactly. Weights must be finite and
  non-negative. Each vertex sum must exceed `1e-8`; output weights are
  normalized to sum to one, correcting quantization drift.
- More than four influences and `JOINTS_1`/`WEIGHTS_1` are rejected in this
  phase, not silently discarded.
- Complexity: O(vertexCount); two load-time allocations; no source sharing.
- Failure occurs before a `SkinAttributes` owner is published.

## Mandatory approval gates

- Canonical one-joint, two-joint hierarchy, missing inverse-bind identity,
  matrix-accessor, STEP, LINEAR translation, shortest-path LINEAR rotation, and
  CUBICSPLINE layout fixtures.
- Unsigned-byte and unsigned-short normalized weights, quantization drift, zero
  weight sum, excessive influences, duplicate joints/channels, malformed
  hierarchy references, mismatched counts/types/strides, NaN/infinity, integer
  overflow, payload limit, and truncated buffer tests.
- Source buffers mutated after parsing must not change an owner.
- Parsing failure must publish no partial owner and retain no decoded images.
- `human.glb` must continue to return empty skin/animation owners while its
  static mesh/material/image result remains byte-equivalent to the approved path.
- Full governance, TypeScript build, unit suite, real-asset static regression,
  and lifecycle/context-recovery suite pass before registry approval.

## Deferred by design

GPU joint palettes, animation playback state, cubic sampling, and vertex-shader
skinning are separate functions with separate budgets. Parsing approval alone
does not authorize render-loop use.
