# Phase 6 procedural humanoid rig function specifications

Status: TOOLING APPROVED; GENERATED ASSET APPROVED FOR ENGINE USE  
Date: 2026-08-02

The source `human.glb` is immutable. The pipeline may only create
`human-rigged.glb`. Tooling functions are held to the same documentation and
failure-atomicity rules as runtime functions, but approval here does not approve
the engine animation or GPU-skinning path.

## Observed source profile

- Y-up, centered geometry; bounds approximately `[-0.282,-0.900,-0.180]` to
  `[0.282,0.900,0.180]` metres.
- One node, one mesh, one triangle primitive, 177,143 vertices, one material,
  and three embedded images.
- Relaxed standing pose with arms directed downward; no existing skin,
  animation, morph targets, or required extensions.

## AX-TOOL-RIG-001 — `createHumanoidSkeleton`

- Signature: `(bounds) => HumanoidSkeleton`.
- Bounds contain six finite values with strictly positive width, height, depth;
  height range `[0.5,3]` metres.
- Output: deterministic 19-joint hierarchy in parent-before-child order:
  hips, spine, chest, neck, head; paired upper/lower arms and hands; paired
  upper/lower legs, feet, and toes.
- Joint positions are derived from normalized body height and bilateral width.
- Output owns names, parent indices, bind translations, and 16-float global
  inverse-bind matrices. No source storage is retained.
- Failure occurs before publication. Complexity and allocation are O(joints).

## AX-TOOL-RIG-002 — `assignHumanoidWeights`

- Signature: `(positions, skeleton) => RigWeights`.
- `positions`: finite XYZ `Float32Array`, length divisible by three, vertex count
  `[1,1048575]`.
- Output: four `Uint16` joint indices and four normalized `Float32` weights per
  vertex. Influences sum to one within `1e-6`; unused lanes are zero.
- Candidates use squared distance to bind-pose bone capsules plus anatomical
  region masks. Left/right limbs cannot cross-weight across the sagittal plane
  outside a 1 cm centre blend band.
- The four smallest costs are converted with compact-support falloff. A nearest
  joint fallback guarantees a non-zero sum.
- Deterministic; O(vertices × joints); two output allocations and bounded
  scalar scratch only.

## AX-TOOL-ANI-002 — `createIdleAnimation`

- Signature: `(skeleton, durationSeconds=4) => ToolAnimation`.
- Duration finite `[2,10]`; output loop begins and ends with identical values.
- Four keys at normalized times 0, 1/3, 2/3, 1.
- Uses LINEAR rotation tracks for chest, neck, upper arms, and hips translation.
- Motion limits: breathing translation <= 4 mm; torso rotation <= 1.5 degrees;
  neck <= 1 degree; upper-arm counter-motion <= 1 degree.
- Every quaternion is finite, normalized, and shortest-path compatible.
- O(tracks × keys), load-time allocations only.

## AX-TOOL-GLB-001 — `writeRiggedGlb`

- Signature: `(source, skeleton, weights, animation) => ArrayBuffer`.
- Source is a canonical glTF 2 GLB with exactly one mesh primitive and POSITION
  vertex count matching the weights.
- Preserves existing JSON objects and BIN bytes, then appends aligned JOINTS_0,
  WEIGHTS_0, inverse-bind, animation input/output buffer views and accessors.
- Adds joint nodes, one skin, primitive attributes, animation samplers/channels,
  and the mesh node's skin reference without changing original material/image
  references.
- JSON and BIN chunks are four-byte aligned; header/chunk sizes are checked
  against 32-bit and 256 MiB limits.
- Returns a new buffer and never mutates source. Failure publishes no output.

## AX-TOOL-RIG-003 — `buildRiggedHumanAsset`

- Signature: `(source: ArrayBuffer) => ArrayBuffer`.
- Input: canonical unrigged `human.glb`, 20 bytes through 256 MiB, containing
  at least one mesh and one primitive with finite positions.
- Output: a newly owned deterministic GLB produced by composing
  AX-TOOL-RIG-001, AX-TOOL-RIG-002, AX-TOOL-ANI-002, and AX-TOOL-GLB-001.
- Bounds are measured from the first primitive without retaining its decoded
  interleaved storage. Vertex order is preserved exactly.
- Failure: propagates parser, geometry, rigging, or writer validation errors;
  source storage remains unchanged and no partial output is published.
- Determinism gate: two builds from byte-identical input must be byte-identical;
  the checked-in `human-rigged.glb` must match a fresh in-memory build exactly.
- Allocation: tooling/cold-build only; O(source bytes + decoded vertices).
- Compatibility: ECMAScript 2022 typed arrays; no browser or external library.

## Approval gates

- Exact hierarchy, bilateral symmetry, inverse-bind identity round trips, weight
  sums/ranges, centre-line isolation, ankle/wrist continuity, deterministic
  repeat, closed animation loop, normalized quaternions, chunk alignment, and
  source immutability tests.
- Generated asset must round-trip through `parseGlb`, expose valid glTF skin and
  animation references, retain all three images/materials, and pass malformed
  accessor/buffer tests.
- CPU reference deformation must keep bind pose within `1e-5` metres and produce
  finite vertices at every idle key and midpoint.
- Visual review must reject visible shoulder, hip, elbow, knee, hair, or clothing
  separation before the asset is approved.
