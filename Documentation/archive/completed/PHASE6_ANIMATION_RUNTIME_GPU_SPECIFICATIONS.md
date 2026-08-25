# Phase 6 animation runtime and GPU function specifications

Status: APPROVED FOR PRODUCTION — see integration verification  
Date: 2026-08-02

## AX-ANI-002 — `createAnimationPlayer`

- Creates fixed-capacity playback storage for one validated scene clip.
- Owns base/current translation, rotation, and scale arrays plus interval scratch.
- Clip index must be valid; clip duration must be positive; target nodes must use
  decomposable TRS. Allocations occur only during creation.

## AX-ANI-003 — `sampleAnimationPlayer`

- Samples looping time `[0,duration)` into a supplied scene graph.
- STEP, LINEAR, and CUBICSPLINE translation/scale are supported; rotations use
  shortest-path slerp for LINEAR and normalized cubic Hermite results.
- Resets only channel-targeted components to immutable base values, composes
  target local matrices, and performs no intentional allocation.
- Non-finite/negative time rejects before graph mutation.

## AX-ANI-004 — `createJointPalette`

- Signature: `(skin, graph, meshNode) => JointPalette`.
- Allocates exactly `skin.joints.length * 16` floats for `[1,32]` joints.
- Stores fixed joint indices, matrix views, inverse-bind ownership references,
  and bounded scratch.

## AX-ANI-005 — `updateJointPalette`

- Signature: `(palette) => Float32Array`; writes
  `inverse(meshWorld) * jointWorld * inverseBind` for every joint.
- Inputs must be finite affine transforms; mesh world must be invertible.
- Reuses fixed scratch and palette storage; no per-frame allocation.

## AX-GPU-022 — `createSkinnedSceneIndexedMesh`

- Extends the approved position/normal/UV/index owner with immutable JOINTS_0
  unsigned-short and WEIGHTS_0 float buffers at locations 3 and 4.
- JOINTS_0 uses non-normalized `vertexAttribPointer`, producing exact float
  values for the supported `[0,31]` indices; the shader converts the `vec4` to
  `uvec4` inside the skinned path. This keeps static meshes compatible with the
  default floating-point generic attribute at location 3.
- Counts must exactly match vertices; indices `[0,31]`; finite non-negative
  weights sum to one within `1e-5`.
- Owns and reports all buffer bytes; partial failure deletes every created owner.

## PBR program amendment

`createPbrProgram` adds `u_skinned` and `u_joints[32]`. When disabled, shader
output is byte-equivalent in structure to the static transform route. When
enabled, position and normal use the weighted joint matrix before model/world
transforms. The 32-matrix ceiling fits the WebGL2 minimum vertex-uniform budget.
The joint input is `vec4`; conversion to `uvec4` is exact under AX-GPU-022.

## Approval gates

- Endpoint, loop wrap, STEP/LINEAR/CUBIC midpoint, antipodal quaternion,
  translation-only preservation, bind-pose palette identity, animated two-joint
  reference deformation, mesh-world inverse, and failure-atomic tests.
- Fake-WebGL ownership/cleanup tests and static shader regression.
- `human-rigged.glb` visual review at multiple idle phases, stop/start continuity,
  context reconstruction, GPU memory ledger, frame P95, and GPU-time measurement.
- No production import or default-asset change before all gates pass.
