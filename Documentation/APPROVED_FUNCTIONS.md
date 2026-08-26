# Approved-function registry

Registry version: 16.6.0  
Approval date: 2026-08-07

Only entries with status APPROVED may be imported by production orchestration.
All numeric inputs must be finite unless the contract says otherwise.

## AX-COR-001 — `clampFinite`

- Status: APPROVED
- Signature: `(value: number, minimum: number, maximum: number) => number`
- Purpose: Clamp one finite scalar to an inclusive finite interval.
- Inputs: `value`, `minimum`, `maximum` are IEEE-754 numbers in
  `[-Number.MAX_VALUE, Number.MAX_VALUE]`; `minimum <= maximum`.
- Output: finite number in `[minimum, maximum]`; preserves an in-range value.
- Invalid input: throws `RangeError` for a non-finite operand or reversed range.
- Side effects/allocations: none.
- Complexity: O(1) time, O(1) space.
- Compatibility: ECMAScript 2022.
- Dependencies: none.
- Tests: `tests/scalar.test.ts`.

## AX-COR-002 — `nearlyEqual`

- Status: APPROVED
- Signature: `(actual: number, expected: number, absoluteTolerance: number,
  relativeTolerance: number) => boolean`
- Purpose: Compare finite scalars with combined absolute/relative tolerance.
- Inputs: finite `actual` and `expected`; tolerances finite in `[0, +MAX]`.
- Output: boolean using the testing-policy formula.
- Invalid input: returns `false` for non-finite values or invalid tolerances.
- Side effects/allocations: none.
- Complexity: O(1) time, O(1) space.
- Compatibility: ECMAScript 2022.
- Dependencies: none.
- Tests: `tests/scalar.test.ts`.

## AX-MAT-001 — `mat4Identity`

- Status: APPROVED
- Signature: `(output: Float32Array) => Float32Array`
- Purpose: Write a column-major 4x4 identity matrix.
- Input: writable `Float32Array` with length at least 16.
- Output: the same object supplied as `output`; elements 0..15 overwritten.
- Invalid input: throws `RangeError` when length is below 16.
- Side effects/allocations: mutates output; allocates nothing.
- Complexity: O(1) time, O(1) space.
- Compatibility: ECMAScript 2022 typed arrays; WebGL matrix convention.
- Dependencies: none.
- Tests: `tests/mat4.test.ts`.

## AX-MAT-002 — `mat4Perspective`

- Status: APPROVED
- Signature: `(output: Float32Array, verticalFovRadians: number,
  aspectRatio: number, near: number, far: number) => Float32Array`
- Purpose: Write a right-handed, column-major finite perspective projection
  with WebGL normalized depth range `[-1, 1]`.
- Inputs: output length >=16; FOV in `(0, PI)` radians; aspect in `(0, +MAX]`;
  near in `(0, +MAX]`; far in `(near, +MAX]`; all scalars finite.
- Output: same output object; all 16 elements overwritten and finite.
- Invalid input: throws `RangeError`; output remains unchanged.
- Side effects/allocations: mutates output only after validation; no allocation.
- Complexity: O(1) time, O(1) space.
- Compatibility: WebGL 1/2 clip-space convention.
- Dependencies: none.
- Tests: `tests/mat4.test.ts`.

## AX-MAT-003 — `mat4Multiply`

- Status: APPROVED
- Signature: `(output: Float32Array, left: Float32Array,
  right: Float32Array) => Float32Array`
- Purpose: Write `left * right` for column-major 4x4 matrices.
- Inputs: typed arrays length >=16 containing finite representable float values.
- Output: same output object, elements 0..15 overwritten.
- Invalid input: throws `RangeError` for short buffers. Numeric overflow follows
  Float32 assignment semantics.
- Aliasing: output may be identical to left, right, or both.
- Side effects/allocations: mutates output; no allocation.
- Complexity: fixed 64 multiplies and 48 additions; O(1) space.
- Compatibility: ECMAScript 2022 typed arrays.
- Dependencies: none.
- Tests: `tests/mat4.test.ts`.

## AX-TIM-001 — `advanceFixedClock`

- Status: APPROVED
- Signature: `(clock: FixedClock, timestampMs: number) => number`
- Purpose: Accumulate clamped elapsed time and return the number of fixed
  simulation steps due on this frame.
- Inputs: initialized mutable clock; finite timestamp in `[0, +MAX]` and not
  earlier than the prior timestamp. `stepSeconds` in `(0, 1]`,
  `maxFrameSeconds` in `[stepSeconds, 10]`, `maxSteps` integer `[1, 1000]`.
- Output: integer step count in `[0, maxSteps]`. Clock accumulator remains in
  `[0, stepSeconds)` after any deliberately discarded excess catch-up time.
- First call: records timestamp and returns 0.
- Invalid input: throws `RangeError`; clock remains unchanged.
- Side effects/allocations: mutates clock; no allocation.
- Complexity: O(1), independent of returned step count.
- Compatibility: animation-frame timestamps and performance timestamps.
- Dependencies: AX-COR-001.
- Tests: `tests/fixed-clock.test.ts`.

## AX-HND-001 — `createHandlePool`

- Status: APPROVED
- Signature: `(capacity: number) => HandlePool`
- Purpose: Create fixed-capacity, generation-checked handle storage.
- Input: integer capacity in `[1, 1_048_575]`.
- Output: pool with zero live handles and preallocated typed arrays.
- Invalid input: throws `RangeError`.
- Allocation: one pool object and fixed typed-array storage at creation only.
- Complexity: O(capacity) initialization.
- Compatibility: ECMAScript 2022.
- Dependencies: none.
- Tests: `tests/handle-pool.test.ts`.

## AX-HND-002 — `acquireHandle`

- Status: APPROVED
- Signature: `(pool: HandlePool) => number`
- Purpose: Acquire one opaque positive integer handle.
- Output: safe integer encoding a slot and nonzero generation.
- Failure: returns `0` when capacity is exhausted; never throws for exhaustion.
- Side effects/allocations: updates pool; no allocation.
- Complexity: O(1).
- Dependencies: AX-HND-001.
- Tests: `tests/handle-pool.test.ts`.

## AX-HND-003 — `releaseHandle`

- Status: APPROVED
- Signature: `(pool: HandlePool, handle: number) => boolean`
- Purpose: Release a live handle and invalidate all copies of it.
- Input: any number; only a currently live handle belonging to the pool succeeds.
- Output: `true` on release, otherwise `false` with no mutation.
- Side effects/allocations: updates pool on success; no allocation.
- Complexity: O(1).
- Dependencies: AX-HND-001.
- Tests: `tests/handle-pool.test.ts`.

## AX-HND-004 — `isHandleAlive`

- Status: APPROVED
- Signature: `(pool: HandlePool, handle: number) => boolean`
- Purpose: Validate slot, generation, and liveness.
- Input: any number.
- Output: boolean; no mutation.
- Side effects/allocations: none.
- Complexity: O(1).
- Dependencies: AX-HND-001.
- Tests: `tests/handle-pool.test.ts`.

## Milestone 1 approved batch — 2026-08-02

The complete contracts for this batch are retained in
`archive/completed/MILESTONE1_FUNCTION_SPECIFICATIONS.md`. Each entry passed strict compilation,
contract/boundary tests, allocation review, and dependency review before this
approval was recorded.

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-VEC-001 | `vec3Normalize` | APPROVED | normalization, zero, non-finite, overflow, no-mutation failure |
| AX-MAT-004 | `mat4LookAt` | APPROVED | canonical basis, coincident eye/target, parallel up, no-mutation failure |
| AX-MAT-005 | `mat4FromYRotation` | APPROVED | canonical rotation, invalid angle, no-mutation failure |
| AX-CAM-001 | `writeOrbitCamera` | APPROVED | canonical axes, target preservation, range validation |
| AX-RAY-001 | `writeCameraRay` | APPROVED | center/corner rays, normalization, degenerate camera rejection |
| AX-RAY-002 | `intersectRaySphere` | APPROVED | nearest, tangent, inside, miss, behind, invalid direction |
| AX-RAY-003 | `intersectIndexedTriangleRay` | APPROVED | exact interleaved indexed refinement, 16/32-bit indices, culling/winding/edge/degenerate cases, preserved affine ray parameter, scalar validation with no hidden JS-array creation, 100,000 warm allocation tripwire; foundation only |
| AX-RAY-004 | `createTriangleBvh` | APPROVED | deterministic order-invariant median BVH, borrowed 16/32-bit interleaved geometry, exact 1/2,000,000 boundaries, `20n+176` persistent-byte ceiling; production rigid picking |
| AX-RAY-005 | `intersectTriangleBvhRay` | APPROVED | exact linear-oracle equivalence, nearest/tie/culling/miss semantics, shuffled storage, preserved affine parameter, 10,000 warm allocation tripwire; production rigid picking |
| AX-RAY-006 | `readTriangleBvhMetrics` | APPROVED | frozen exact count/byte/last-visit snapshot; production diagnostics |
| AX-RAY-007 | `validateTriangleBvh` | APPROVED | topology, parent containment, leaf geometry bounds, permutation, counts and byte-ledger validation; production cold diagnostics |
| AX-RAY-008 | `destroyTriangleBvh` | APPROVED | borrowed-source release, owned-array zeroing, idempotent close and foreign rejection; production lifecycle |
| AX-GPU-025 | `createRigidInstanceBuffer` | APPROVED | exact 1/100,000 full-matrix dynamic ownership, 64-byte ledger, preallocation validation and partial cleanup; production core instancing |
| AX-GPU-026 | `uploadRigidInstanceMatrices` | APPROVED | complete affine/finite/count validation before no-view source-offset upload, exact bytes, 10,000 warm allocation tripwire; production core instancing |
| AX-GPU-027 | `attachRigidInstanceAttributes` | APPROVED | exact locations 5–8, vec4 Float32 columns, 64-byte stride, divisor one, restored bindings; production core instancing |
| AX-GPU-028 | `destroyRigidInstanceBuffer` | APPROVED | exactly-once delete, zeroed facade, inert repeat and foreign rejection; production lifecycle |
| AX-GPU-029 | `createSelectionOutlineProgram` | APPROVED | skinned/rigid constant-pixel projection shader, complete required locations, partial cleanup; foundation only |
| AX-GPU-030 | `destroySelectionOutlineProgram` | APPROVED | exactly-once program deletion and inert repeat; foundation only |
| AX-APP-058 | `setSceneSelectedNode` | APPROVED | exact -1/node-bound publication, malformed/destroyed failure atomicity, inert authoring generations; production selection |
| AX-PLT-001 | `acquireWebGL2Context` | APPROVED | contract review; real-browser verification required by milestone gate |
| AX-PLT-002 | `resizeDrawingBuffer` | APPROVED | `[0.25,4]` adaptive pixel-density validation, strict dimensions, browser integration gate |
| AX-GPU-001 | `compileShader` | APPROVED | success, invalid input, bounded failure, cleanup |
| AX-GPU-002 | `linkProgram` | APPROVED | success, failure diagnostic, cleanup |
| AX-GPU-003 | `createIndexedMesh` | RETIRED | superseded by scene mesh ownership (AX-GPU-012) |
| AX-GPU-004 | `destroyIndexedMesh` | APPROVED | complete and idempotent cleanup |
| AX-GPU-005 | `createBasicProgram` | RETIRED | superseded by the production PBR program |
| AX-GPU-006 | `destroyBasicProgram` | RETIRED | owner retired with AX-GPU-005 |
| AX-DIA-000 | `createFrameHistory` | APPROVED | capacity boundaries and preallocation |
| AX-DIA-001 | `recordFrameSample` | APPROVED | bounds, wraparound, invalid samples |
| AX-DIA-002 | `calculateFrameStatistics` | APPROVED | empty/full histories, percentiles, source preservation |
| AX-DIA-003 | `createTelemetryStore` | APPROVED | copied sorted privacy definitions and <=16 MiB typed ownership |
| AX-DIA-004 | `beginTelemetryFrame` | APPROVED | sparse nonzero generation advance and atomic wrap clear |
| AX-DIA-005 | `recordTelemetryValue` | APPROVED | lazy counter/gauge/fixed-histogram aggregation with zero warm construction |
| AX-DIA-006 | `appendTelemetryTrace` | APPROVED | bounded chronological causal ring with exact overwrite loss |
| AX-DIA-007 | `createTelemetrySnapshot` | APPROVED | <=8 MiB cold copy with privacy omission before allocation |
| AX-DIA-008 | `readTelemetryStoreSnapshot` | APPROVED | frozen lifecycle/count/generation/loss/memory diagnostics |
| AX-DIA-009 | `destroyTelemetryStore` | APPROVED | authentic idempotent definition and typed-column release |
| AX-DIA-010 | `createStateHashTree` | APPROVED | copied <=8 MiB pages and dual-lane <=16 MiB hierarchy |
| AX-DIA-011 | `replaceStateHashPage` | APPROVED | atomic copy/budget/no-op swap and logarithmic parent update |
| AX-DIA-012 | `locateFirstStateDifference` | APPROVED | dual-digest localization with selected/equal-root byte verification |
| AX-DIA-013 | `readStateHashTreeSnapshot` | APPROVED | frozen generation/root/byte/tree/lifecycle witness |
| AX-DIA-014 | `copyStateHashPage` | APPROVED | exact caller-owned page copy without internal exposure |
| AX-DIA-015 | `destroyStateHashTree` | APPROVED | authentic idempotent page/tree ownership release |
| AX-NET-001 | `calculateCommandFrameLength` | APPROVED | exact bounded v1 frame-size arithmetic |
| AX-NET-002 | `writeCommandFrame` | APPROVED | deterministic canonical caller-buffer command framing and checksum |
| AX-NET-003 | `readCommandFrame` | APPROVED | atomic canonical header/checksum validation and caller payload copy |
| AX-NET-004 | `createCommandStagingQueue` | APPROVED | preallocated owner replay windows and bounded frame/byte ownership |
| AX-NET-005 | `stageCommandFrame` | APPROVED | canonical validation, replay rejection, copy, and normalized atomic staging |
| AX-NET-006 | `peekStagedCommand` | APPROVED | immutable next-header observation without byte exposure |
| AX-NET-007 | `takeStagedCommand` | APPROVED | revalidated exact caller payload transfer and ledger release |
| AX-NET-008 | `readCommandStagingSnapshot` | APPROVED | frozen queue, byte, acceptance, replay, rejection, and lifecycle diagnostics |
| AX-NET-009 | `destroyCommandStagingQueue` | APPROVED | authentic idempotent queued-frame and replay-column release |

Approval note: browser-dependent entries are approved for integration based on
mock lifecycle evidence and specification review. The milestone itself cannot be
released until real WebGL verification passes; a browser failure returns the
affected function to IMPLEMENTED.

## Milestone 1 application approval — 2026-08-02

Real-browser verification completed the pending platform gate. The following
functions are APPROVED:

| ID | Function | Verification evidence |
|---|---|---|
| AX-APP-001 | `createEngine` | WebGL 2 acquisition, program/mesh creation, listener setup, first rendered frame |
| AX-APP-002 | `startEngine` | single scheduling chain; stopped frame resumed and changed |
| AX-APP-003 | `stopEngine` | two screenshots 250 ms apart were byte-identical |
| AX-APP-004 | `destroyEngine` | output remained stopped; no browser warning/error; mock resources are idempotent |
| AX-APP-005 | `runEngineFrame` | lit indexed draw, depth/cull state, orbit, zoom, picking, diagnostics |
| AX-APP-006 | `testContextRecovery` | standardized loss/restoration rebuilt resources and resumed without warnings |

AX-PLT-001 and AX-PLT-002 also passed their pending real-browser gates at the
default desktop viewport and a 390x844 mobile viewport.

The production bootstrap imports only APPROVED functions. The context-recovery
button is explicitly a development diagnostic and is never invoked automatically.

## Phase 2 geometry-query approval — 2026-08-02

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-CUL-001 | `extractFrustumPlanes` | APPROVED | identity/perspective planes, normalization, degeneracy, failure atomicity, allocation review |
| AX-CUL-002 | `sphereIntersectsFrustum` | APPROVED | inside, outside, boundary contact, near/far rejection |
| AX-COL-001 | `spheresOverlap` | APPROVED | separation, contact, containment, invalid radii, overflow |
| AX-COL-002 | `intersectRayAabb` | APPROVED | entry, inside, parallel slab, miss, behind, normalized direction |

These geometry-query functions are approved for later Phase 2 integration.

## Phase 2 asset and texture approval — 2026-08-02

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-AST-001 | `parseGltfMesh` | RETIRED | superseded by the GLB scene loader; removed from live source |
| AX-GPU-007 | `createSrgbTexture2D` | APPROVED | validation-before-allocation, immutable format, full mip chain, byte estimate, parameter state, partial failure cleanup |
| AX-GPU-008 | `destroyTexture2D` | APPROVED | idempotent exact-once destruction |

Detailed contracts remain in `archive/completed/PHASE2_FUNCTION_SPECIFICATIONS.md`. These functions
are approved as isolated layers; production integration requires a separately
specified textured mesh/program batch.

## Phase 2 textured integration approval — 2026-08-02

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-AST-002 | `decodeGltfBufferDataUri` | RETIRED | superseded embedded-gltf path removed from live source |
| AX-AST-003 | `loadEmbeddedGltf` | RETIRED | superseded embedded-gltf path removed from live source |
| AX-GPU-009 | `createTexturedIndexedMesh` | RETIRED | superseded by 16/32-bit scene mesh ownership (AX-GPU-012) |
| AX-GPU-010 | `createTexturedProgram` | RETIRED | superseded by the production PBR program |
| AX-GPU-011 | `destroyTexturedProgram` | RETIRED | owner retired with AX-GPU-010 |
| AX-APP-007 | `createTexturedEngine` | RETIRED | superseded Phase 2 engine removed from live source |
| AX-APP-008 | `startTexturedEngine` | RETIRED | superseded Phase 2 engine removed from live source |
| AX-APP-009 | `stopTexturedEngine` | RETIRED | superseded Phase 2 engine removed from live source |
| AX-APP-010 | `destroyTexturedEngine` | RETIRED | superseded Phase 2 engine removed from live source |
| AX-APP-011 | `runTexturedEngineFrame` | RETIRED | superseded Phase 2 engine removed from live source |
| AX-APP-012 | `testTexturedContextRecovery` | RETIRED | superseded Phase 2 engine removed from live source |

Desktop and 390x844 browser gates passed. Production bootstrap uses only this
approved textured path.

## Phase 3 scene pipeline approval — 2026-08-02

Detailed contracts and limitations are retained in
`archive/completed/PHASE3_FUNCTION_SPECIFICATIONS.md`; evidence is in
`archive/completed/PHASE3_VERIFICATION.md`.

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-AST-004 | `parseGlb` | APPROVED | header/chunk alignment, ordering, size, UTF-8 JSON, BIN bounds |
| AX-AST-005 | `parseGltfScene` | APPROVED | supported-profile rejection, safe integer/alignment/usage rules, POSITION/NORMAL validation, multi-node/primitive, seeded corruption |
| AX-AST-006 | `loadGlbScene` | APPROVED | bounded fetch, unsafe URL, predecode PNG/JPEG dimensions, cumulative pixels, decode ownership/failure, real asset |
| AX-SCN-001 | `createSceneGraph` | APPROVED | fixed storage, topology, invalid parent/cycle |
| AX-SCN-002 | `updateSceneWorldTransforms` | APPROVED | parent-first composition, repeat determinism, no intentional allocation |
| AX-SCN-003 | `createReferenceGridScene` | APPROVED | bounded neutral ground grid for empty editor scenes without authored model or weather content |
| AX-CUL-003 | `createVisibilityQueue` | APPROVED | capacity boundaries, fixed allocation |
| AX-CUL-004 | `buildVisibilityQueue` | APPROVED | stable order, frustum exclusion, scaled bounds, 100k benchmark |
| AX-CUL-005 | `buildWorldVisibilityQueue` | APPROVED | stable order, normalized planes, failure atomicity, 1,000-call allocation tripwire, exact 256-sphere affine equivalence, documented one-instance overhead, and Chrome 4,096-instance 4.21× speedup |
| AX-GPU-012 | `createSceneIndexedMesh` | APPROVED | Uint16/Uint32 types, layout, validation, byte ledger, partial cleanup |
| AX-GPU-013 | `createSrgbTextureFromSource` | APPROVED | immutable sRGB source upload, mips, bounds, cleanup |
| AX-APP-013 | `createSceneEngine` | APPROVED | real GLB composition, explicit asset-scoped preview identity, compiled entity binding/ranks, sampler deduplication, 100,000-instance ceiling, rollback, ownership, uniform-scale gate, rendered frame |
| AX-APP-014 | `startSceneEngine` | APPROVED | idempotent scheduling and resumed output |
| AX-APP-015 | `stopSceneEngine` | APPROVED | byte-identical stopped frames |
| AX-APP-016 | `destroySceneEngine` | APPROVED | listeners, GPU owners, decoded-image ownership, idempotence review |
| AX-APP-017 | `runSceneEngineFrame` | APPROVED | graph update, measured queue, material draw, diagnostics; performance limit recorded |
| AX-APP-018 | `testSceneContextRecovery` | APPROVED | real loss/restoration rebuilt all active GPU owners |

## Phase 4 measured LOD approval — 2026-08-02

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-GEO-002 | `createEdgeCollapsePrimitiveLod` | APPROVED | deterministic edge batches, seam locks, normal/UV limits, bounds, Uint16/32, real-model visual and performance gates |
| AX-AST-008 | `createEdgeCollapsedSceneLod` | APPROVED | scene-wide adoption threshold, rollback, shared image/material/node ownership |

AX-GEO-001 and AX-AST-007 were rejected after visible clustering artifacts and
are deliberately absent from this registry and the production import surface.

## Phase 5 linear texture approval and PBR rejection — 2026-08-02

The superseded Phase 5 contracts and evidence are retained in
`archive/historical/PHASE5_PBR_FUNCTION_SPECIFICATIONS.md` and
`archive/historical/PHASE5_PBR_VERIFICATION.md`. The approved replacement is
documented in the Phase 5B records under `archive/completed/`.

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-GPU-014 | `createLinearTextureFromSource` | APPROVED | immutable RGBA8, complete mip chain, byte ledger, validation, partial cleanup |
| AX-GPU-015 | `createPbrProgram` | APPROVED | isolated verification plus Phase 5B production A/B and integration re-verification |
| AX-GPU-016 | `destroyPbrProgram` | APPROVED | idempotent exact-once destruction plus Phase 5B production lifecycle re-verification |

Approval here certifies the documented resource contracts, not the rejected
rendering tier. AX-GPU-015 and AX-GPU-016 are not imported by production. The
derivative PBR composition exceeded the 16.67 ms P95 budget on clean repeat
measurement and was rolled back. AX-APP-013/016/017 remain on Phase 4.

## Phase 5B measurement and control approval — 2026-08-02

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-GPU-017 | `createGpuTimerPool` | APPROVED | capacity, optional fallback, fixed ownership, partial cleanup, real WebGL2 extension |
| AX-GPU-018 | `beginGpuTimer` | APPROVED | bounded free-slot selection and active/full/destroyed rejection |
| AX-GPU-019 | `endGpuTimer` | APPROVED | active-to-pending transition and no-active rejection |
| AX-GPU-020 | `resolveGpuTimer` | APPROVED | availability-before-result, unit conversion, disjoint discard, ring order |
| AX-GPU-021 | `destroyGpuTimerPool` | APPROVED | active-query end, complete exact-once deletion, invalidation |
| AX-REN-001 | `createResolutionController` | APPROVED | numeric ranges, quantization, fixed state |
| AX-REN-002 | `updateResolutionController` | APPROVED | dual signals, fallback, hysteresis, cooldown, clamp, failure atomicity |

These are approved isolated measurement/control primitives. Production
composition requires its separate integration gate and does not reinstate PBR.

### Phase 5B application re-verification

AX-APP-013, AX-APP-016, AX-APP-017, and AX-APP-018 retain APPROVED status with
the optional four-query timer and adaptive resolution controller. The clean
`test.glb` run measured 7.00 ms frame P95 and 0.09 ms GPU time at 200% scale;
stop/start and context reconstruction passed. PBR remains disabled.

### Phase 5B PBR re-verification

Independent GPU A/B supersedes the earlier derivative-PBR performance rejection.
Tier 2 measured 0.182–0.183 ms GPU P50 at 2560×1440. Production
AX-APP-013/016/017/018 are APPROVED with Tier 2, sRGB/linear texture owners,
timing, adaptive resolution, and reconstruction. Warm `test.glb` measured
7.00 ms frame P95 and 0.15–0.16 ms GPU time at 200%. Stored tangents remain rejected.

## Phase 6 animation foundation approval — 2026-08-02

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-QUA-001 | `quatSlerp` | APPROVED | shortest path, antipodal, near-parallel, normalization, aliases, failure atomicity |
| AX-MAT-006 | `mat4FromTrs` | APPROVED | normalized rotation, translation, positive/negative/zero scale, invalid storage |
| AX-MAT-007 | `mat4InvertAffine` | APPROVED | affine round-trip, aliasing, singular/non-affine/non-finite rejection |
| AX-ANI-001 | `findAnimationInterval` | APPROVED | endpoints, interior alpha, one key, malformed tracks, failure atomicity, benchmark |

These are isolated animation foundations. They do not yet imply skin,
animation-channel, or GPU-skinning support.

## Phase 6 skinning and animation isolated approval — 2026-08-02

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-AST-009 | `parseGltfAnimationData` | APPROVED | empty/static owner, real 19-joint rig, usage-safe inverse bind/animation storage, normalized rotations, strict references, seeded corruption |
| AX-AST-010 | `validateSkinnedPrimitiveAttributes` | APPROVED | four influences, count/type/range validation, normalized sums, real 177,143-vertex asset |
| AX-AST-012 | `readGltfAccessor` | APPROVED | four usage classes, layout bounds/alignment/stride/target, normalized types, sparse rejection, real GLB and seeded corruption corpus |
| AX-AST-013 | `copyGltfFloatAccessor` | APPROVED | owned logical-order copy, FLOAT enforcement, non-finite rejection, source independence |
| AX-AST-014 | `validateGltfAccessorUsage` | APPROVED | same-role sharing, accessor/view cross-role conflicts, embedded-image conflict, full GLB corpus |
| AX-AST-015 | `parseGltfMaterialData` | APPROVED | defaults and full core PBR indirection, sampler enums, factors/ranges, UV0, alpha rules, deterministic fixture and real assets |
| AX-AST-016 | `parseGltfImageData` | APPROVED | bounded aliased BIN views, MIME/URI policy, stride/integrality/buffer rejection, fixture and real assets |
| AX-AST-018 | `parseGltfNodeData` | APPROVED | parent/root topology, cycles and multiple parents, TRS/matrix validation, mesh/skin references, real animated assets |
| AX-AST-017 | `parseGltfMeshData` | APPROVED | real animation geometry/skin ownership, modes/semantics, attribute/index types and counts, declared/actual bounds, material references, seeded corruption corpus |
| AX-ANI-002 | `createAnimationPlayer` | APPROVED | fixed storage, base TRS preservation, real clip ownership |
| AX-ANI-003 | `sampleAnimationPlayer` | APPROVED | loop endpoints, changed midpoint, normalized/finite results, invalid time |
| AX-ANI-004 | `createJointPalette` | APPROVED | 19-joint fixed views, node/range validation, bounded storage |
| AX-ANI-005 | `updateJointPalette` | APPROVED | bind identity, animated finite palette, mesh-relative composition |
| AX-GPU-022 | `createSkinnedSceneIndexedMesh` | APPROVED | immutable joint/weight buffers, 32-joint ceiling, byte ledger, partial cleanup |

Production composition passed real-browser visual, lifecycle, context-recovery,
memory, frame-time, and GPU-time gates as recorded by Phase 6 integration
verification and the later Milestone 13 re-verification.

## Phase 7 camera and playback control approval — 2026-08-02

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-CAM-002 | `panOrbitTarget` | APPROVED | camera-plane axes, distance scaling, zero delta, invalid viewport, bounded target |
| AX-ANI-006 | `setSceneAnimationPaused` | APPROVED | boolean validation, state isolation, animated-scene requirement |
| AX-ANI-007 | `setSceneAnimationSpeed` | APPROVED | `[0.1,2]` range, failure atomicity, real player |
| AX-ANI-008 | `seekSceneAnimation` | APPROVED | normalized endpoints/range, immediate visible pose, transition/root-motion reset, failure atomicity |

Application UI and pointer composition passed the Phase 7 browser verification.
### Procedural asset tooling

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-TOOL-RIG-001 | `createHumanoidSkeleton` | APPROVED | parent-first 19-joint hierarchy, symmetry, finite bounds |
| AX-TOOL-RIG-002 | `assignHumanoidWeights` | APPROVED | deterministic four-influence normalized ownership and boundaries |
| AX-TOOL-ANI-002 | `createIdleAnimation` | APPROVED | closed finite timeline and normalized restrained rotation tracks |
| AX-TOOL-GLB-001 | `writeRiggedGlb` | APPROVED | aligned immutable GLB composition and strict source validation |
| AX-TOOL-RIG-003 | `buildRiggedHumanAsset` | APPROVED | immutable composition and checked-in asset byte identity; constant-scratch comparison |
| AX-TOOL-CDP-001 | `findChromiumBrowser` | APPROVED | bounded standard-path discovery on the verified Windows host |
| AX-TOOL-CDP-002 | `waitForDevToolsEndpoint` | APPROVED | endpoint parsing, invalid timeout, bounded polling, real Chrome startup |
| AX-TOOL-CDP-003 | `createCdpClient` | APPROVED | request ownership, close rejection, real Node WebSocket/CDP connection |
| AX-TOOL-CDP-004 | `sendCdpCommand` | APPROVED | ID correlation, protocol error, timeout, closed-client rejection |
| AX-TOOL-CDP-005 | `runAxiomBrowserVerification` | APPROVED | modular or standalone-over-HTTP target, real file inputs, bounded pixels, keyboard/AX tree, 320px/2x/clamp matrix, zero-allocation tripwire, interactions, lifecycle, thresholds, clean logs |

### Milestone 13 animation selection

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ANI-009 | `selectSceneAnimationClip` | APPROVED | asset metadata, explicit restart, stale-channel reset, failure atomicity, browser UI |

### Local asset import

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-AST-011 | `loadGlbFile` | APPROVED | bounded File ownership, MIME compatibility, length-race defense, predecode dimensions/cumulative pixels, decode rollback, real GLB |

### Milestone 13 cross-fade

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ANI-010 | `createAnimationBlendWorkspace` | APPROVED | fixed TRS/mask/dirty storage and mismatch validation |
| AX-ANI-011 | `beginAnimationBlend` | APPROVED | atomic shadow target, interruption continuity, partial masks, endpoint rules |
| AX-ANI-012 | `sampleAnimationBlend` | APPROVED | reference TRS, normalized slerp, negative scale, 10,000-sample allocation tripwire |
| AX-ANI-013 | `transitionSceneAnimationClip` | APPROVED | speed-bounded frame integration, completion publication, context reconstruction |
| AX-ANI-014 | `createJointInfluenceBounds` | APPROVED | real 177,143-vertex preprocessing, normalized influences, affine validation, bounded ownership |
| AX-ANI-015 | `updateJointInfluenceBound` | APPROVED | 481 brute-force poses, zero containment/plane failures, negative scale, failure atomicity, allocation-free hot path |

### Milestone 13 additive animation and root motion

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ANI-016 | `createAdditiveAnimationWorkspace` | APPROVED | bind/clip reference ownership, graph/index/time validation, fixed storage |
| AX-ANI-017 | `applyAdditiveAnimation` | APPROVED | reference-relative TRS, masks, normalized shortest-path quaternion delta, negative/zero scale, atomic validation, 10,000-sample allocation tripwire |
| AX-ANI-018 | `createRootMotionState` | APPROVED | exact endpoint capture, translation-track ownership, axis validation |
| AX-ANI-019 | `extractRootMotion` | APPROVED | loop unwrapping, multi-loop gaps, backward-seek reset, axis filtering, in-place removal |
| AX-ANI-020 | `configureSceneAdditiveLayer` | APPROVED | transactional replacement, copied masks, disable path, range validation |
| AX-ANI-021 | `configureSceneRootMotion` | APPROVED | transactional state replacement, exact reset, disable path |
| AX-ANI-022 | `consumeSceneRootMotion` | APPROVED | caller ownership, exact-once accumulation consumption, alias rejection |

### Milestone 14 skin-aware LOD foundations

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-GEO-003 | `createSkinAwarePrimitiveLod` | FROZEN | preserved under `experiments/frozen/m14`; quality gate rejected production adoption; ID permanently reserved |
| AX-GEO-004 | `measureSkinnedLodError` | FROZEN | preserved retained-vertex proxy; prohibited as sole acceptance evidence; ID permanently reserved |
| AX-REN-003 | `selectLodWithHysteresis` | FROZEN | preserved under `experiments/frozen/m14`; no production LOD consumer; ID permanently reserved |
| AX-GEO-005 | `measureSkinnedSurfaceLodError` | FROZEN | preserved exact measurement implementation and reproduction tests; ID permanently reserved |
| AX-GEO-006 | `createPoseAwareAttributeLod` | FROZEN | measured human result failed combined reduction/normal-quality acceptance; ID permanently reserved |

### Milestone 15 material foundations

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-GPU-023 | `createTextureSampler` | APPROVED | every legal enum, validation-before-allocation, partial cleanup, WebGL 2 core compatibility review |
| AX-GPU-024 | `destroyTextureSampler` | APPROVED | idempotent exact-once lifecycle test |
| AX-REN-004 | `createMaterialPassQueues` | APPROVED | capacity boundaries and fixed typed-array ownership |
| AX-REN-005 | `buildMaterialPassQueues` | APPROVED | stable partition, far-to-near ties, failure atomicity, 100k in 53.1 ms |

### Milestone 16 deterministic input foundations

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-TIM-002 | `createFixedClock` | APPROVED | configuration boundaries, ownership, full strict suite |
| AX-INP-001 | `createInputState` | APPROVED | capacity boundaries and fixed storage ownership |
| AX-INP-002 | `setInputAction` | APPROVED | boundaries, idempotence, atomic rejection |
| AX-INP-003 | `setInputAxis` | APPROVED | range and canonical-zero tests |
| AX-INP-004 | `writeInputSnapshot` | APPROVED | action edges, tick ordering, deterministic snapshots, atomic rejection |
| AX-INP-005 | `createSemanticInputResolver` | APPROVED | bounded portable action/binding/context typed ownership |
| AX-INP-006 | `captureSemanticPhysical` | APPROVED | normalized adapter-only physical publication with unknown-key containment |
| AX-INP-007 | `setSemanticContext` | APPROVED | bounded context activation with permanent global context |
| AX-INP-008 | `remapSemanticBinding` | APPROVED | transactional conflict-checked portable descriptor replacement |
| AX-INP-009 | `releaseAllSemanticPhysical` | APPROVED | focus/visibility/lock/disconnect synthetic next-tick release publication |
| AX-INP-010 | `writeSemanticInputSnapshot` | APPROVED | allocation-free highest-context action values and boolean edge publication |
| AX-INP-011 | `readSemanticInputSnapshot` | APPROVED | frozen count/tick/context/remap/release/byte diagnostic projection |
| AX-INP-012 | `destroySemanticInputResolver` | APPROVED | authentic idempotent complete typed and descriptor release |
| AX-INP-013 | `createSemanticInputTrace` | APPROVED | fixed-column semantic-only trace capped at eight MiB |
| AX-INP-014 | `appendSemanticInputTrace` | APPROVED | failure-atomic normalized int16 values plus uint32 tick/context/remap publication |
| AX-INP-015 | `writeSemanticInputTraceRecord` | APPROVED | allocation-free exact-rank caller values/metadata replay publication |
| AX-INP-016 | `hashSemanticInputTrace` | APPROVED | unused-capacity-independent logical-record uint32 FNV-1a hash |
| AX-INP-017 | `readSemanticInputTraceSnapshot` | APPROVED | frozen count/capacity/tick/byte/hash diagnostic projection |
| AX-INP-018 | `destroySemanticInputTrace` | APPROVED | authentic idempotent complete typed trace-column release |
| AX-LOC-001 | `createLocalePack` | APPROVED | copied bounded BCP-47 text/plural pack ownership |
| AX-LOC-002 | `formatLocalizedMessage` | APPROVED | exact-variable plain-text native/fallback number and plural formatting |
| AX-LOC-003 | `pseudoLocalizeText` | APPROVED | deterministic token-preserving expanded accented LTR/RTL diagnostic text |
| AX-LOC-004 | `readLocalePackSnapshot` | APPROVED | frozen locale/direction/message/units/missing/generation/byte projection |
| AX-LOC-005 | `destroyLocalePack` | APPROVED | authentic idempotent copied-message/formatter reference release |
| AX-APP-131 | `initializeAccessibilityUi` | APPROVED | native scale/contrast/motion/English-pseudo-RTL preference bridge |
| AX-APP-132 | `destroyAccessibilityUi` | APPROVED | authentic idempotent listener/style/direction/locale-pack teardown |
| AX-APP-133 | `initializeSemanticInputUi` | APPROVED | capture-only keyboard/blur/visibility adapters plus fixed 60 Hz semantic resolution and Jump remap |
| AX-APP-134 | `destroySemanticInputUi` | APPROVED | authentic idempotent listeners/timer/resolver/output teardown with final release |
| AX-WRK-001 | `runWorkerByteKernel` | APPROVED | pure bounded copy/FNV cross-oracle with exact caller output |
| AX-WRK-002 | `createWorkerContinuation` | APPROVED | copied <=64 MiB input plus bounded slice/output ownership |
| AX-WRK-003 | `serviceWorkerContinuation` | APPROVED | allocation-free work-unit-bounded byte-identical incremental service |
| AX-WRK-004 | `takeWorkerContinuationResult` | APPROVED | complete-only one-time result ownership transfer and closure |
| AX-WRK-005 | `cancelWorkerContinuation` | APPROVED | authentic idempotent input/output state release |
| AX-WRK-006 | `createWorkerJobQueue` | APPROVED | bounded authentic queue and conservative byte-ledger ownership |
| AX-WRK-007 | `enqueueWorkerJob` | APPROVED | copied input, atomic capacity reservation, monotonic sequence assignment |
| AX-WRK-008 | `cancelWorkerJob` | APPROVED | phase-complete idempotent cancellation with publication tombstone |
| AX-WRK-009 | `serviceWorkerJobQueue` | APPROVED | priority/sequence scheduling through deterministic continuation kernel |
| AX-WRK-010 | `takeWorkerJobResult` | APPROVED | strict-order or collision-safe independent-key result transfer |
| AX-WRK-011 | `readWorkerJobQueueSnapshot` | APPROVED | frozen exact queue, ledger, fence, and high-water diagnostics |
| AX-WRK-012 | `destroyWorkerJobQueue` | APPROVED | authentic idempotent continuation/result/metadata release |
| AX-WRK-013 | `createBrowserWorkerPool` | APPROVED | zero-to-two trusted Blob workers with safe unsupported/file fallback |
| AX-WRK-014 | `submitBrowserWorkerJob` | APPROVED | copied bounded ownership, transfer acceleration, ordered promise publication |
| AX-WRK-015 | `cancelBrowserWorkerJob` | APPROVED | exact phase cancellation, worker retirement, and ordered AbortError tombstone |
| AX-WRK-016 | `readBrowserWorkerPoolSnapshot` | APPROVED | frozen worker/job/ledger/fence/failure/timeout diagnostics |
| AX-WRK-017 | `destroyBrowserWorkerPool` | APPROVED | authentic idempotent worker/timer/continuation/promise teardown |
| AX-EXT-001 | `validateExtensionProgram` | APPROVED | copied closed-opcode program plus static stack/index/quota proof |
| AX-EXT-002 | `executeExtensionProgram` | APPROVED | deterministic bounded i32 execution and atomic staged-effect publication |
| AX-EXT-003 | `takeExtensionEffects` | APPROVED | exact-once fresh interleaved capability/value transaction transfer |
| AX-EXT-004 | `readExtensionProgramSnapshot` | APPROVED | frozen program, quota, generation, effect, failure, and lifecycle diagnostics |
| AX-EXT-005 | `destroyExtensionProgram` | APPROVED | authentic idempotent bytecode/stack/effect ownership release |
| AX-APP-135 | `initializeWorkerExtensionUi` | APPROVED | native diagnostics bridge for byte-exact worker/fallback and closed typed VM |
| AX-APP-136 | `destroyWorkerExtensionUi` | APPROVED | authentic idempotent listeners/pool/element ownership teardown |
| AX-APP-137 | `initializeDiagnosticsNetworkUi` | APPROVED | bounded privacy telemetry, canonical command, and state-divergence production self-test panel |
| AX-APP-138 | `destroyDiagnosticsNetworkUi` | APPROVED | authentic idempotent diagnostics listeners and telemetry ownership teardown |
| AX-APP-139 | `createViewportThumbnailReadPlan` | APPROVED | centered framebuffer readback bounded to a four-MiB RGBA ownership ceiling |
| AX-APP-140 | `installRuntimePageLifecycle` | APPROVED | exact-once terminal pagehide cleanup with back-forward-cache preservation |
| AX-APP-141 | `destroyRuntimePageLifecycle` | APPROVED | authentic idempotent page lifecycle listener/reference release |

### Milestone 18 capability foundations

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-PLT-003 | `detectRendererCapabilities` | APPROVED | twelve limits, seven extensions, immutable ownership, malformed host rejection |
| AX-REN-006 | `selectInitialQualityTier` | APPROVED | exact tier thresholds, missing-extension independence, malformed record rejection |

### Milestone 18 standalone delivery tooling

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-TOOL-BLD-001 | `buildStandaloneAxiom` | APPROVED | transactional two-composition 36,868,888-byte, 169-module build, SHA-256 `d9792b52d99f8c5eba001c9ce2587ee2a5ceb599048ab243a3ddffce6fcf535e`, governed AxiomTitle startup model embedded, canonical input witness, abort/path/import validation |
| AX-TOOL-BLD-002 | `verifyStandaloneRelease` | APPROVED | read-only exact HTML/hash/witness/input verification, canonical aggregate digest, path/duplicate/schema rejection, frozen reproducibility report |
| AX-TOOL-FIX-001 | `buildMaterialFixture` | APPROVED | deterministic core-material GLB; byte identity, parser/decode ownership, path containment, and Chrome/Edge reference classification verified |

### Milestone 19 maintainability tooling and frame preparation

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-TOOL-GOV-001 | `verifyGovernance` | APPROVED | TypeScript parse-tree export/import reachability, manifest disjointness/classification, registry and internal-contract checks, active evidence resolution, enforced source style, frozen reports, and hostile-workspace tests |
| AX-TOOL-STYLE-001 | `inspectSourceStyle` | APPROVED | deterministic scan, immutable report, four violation classes, exact exemptions, path containment, and malformed-input tests |
| AX-TOOL-FMT-001 | `formatAxiomSources` | APPROVED | parser/printer normalization, syntax-safe scanner-token wrapping including generic type arguments, atomic replacement, dry-run preservation, indivisible-token reporting, and idempotence tests |
| AX-APP-019 | `calculateSceneGpuBytes` | APPROVED | unique ownership, cross-array alias, context-loss, negative estimate, safe-integer overflow, and strict compilation tests |
| AX-APP-020 | `prepareSceneFrame` | APPROVED | exact pose/camera dependency flags, static and paused skips, animated ticks, safe-integer reset, atomic rejection, context-loss no-op, stable queues, 1,000-frame zero-allocation test, and Chrome 5,000-iteration 5.91× A/B speedup |
| AX-APP-021 | `submitSceneFrame` | APPROVED | stale preparation and failure atomicity, caller-owned totals, draw/pass state, context-loss zero result, and production frame integration tests |
| AX-APP-022 | `calculateScenePreparationBytes` | APPROVED | unique backing-buffer accounting, alias deduplication, missing-owner rejection, exact engine publication, and context-restoration stability |

### Milestone 20 project identity and canonical foundations

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-PRJ-001 | `createProjectIdGenerator` | APPROVED | tested foundation; uninitialized/seeded ownership, coherent state ranges, foreign-state rejection |
| AX-PRJ-002 | `generateProjectUuidV7` | APPROVED | tested foundation; RFC 9562 vector, one-million uniqueness/order corpus, clock equality/regression, sequence exhaustion, callback/reentrant failure atomicity |
| AX-PRJ-003 | `canonicalizeProjectValue` | APPROVED | tested foundation; RFC 8785 ordering/numbers, insertion-order identity, Unicode, negative zero, descriptors/getters, cycles, types, depth/node/string/byte limits, 1k–100k benchmark |
| AX-PRJ-004 | `decodeCanonicalProjectValue` | APPROVED | tested foundation; fatal UTF-8, BOM, whitespace, duplicate/order/number canonicality, independent ownership and exact re-encoding |
| AX-PRJ-005 | `sha256ProjectBytes` | APPROVED | tested foundation; standard SHA-256 vector, caller-byte isolation, exact adapter output, adapter failure |
| AX-PRJ-006 | `validateProjectEnvelope` | APPROVED | tested foundation; exact v1 fields, independent recursively frozen ownership, section/blob/extension limits, global ID uniqueness, digest pair, getter-safe failure, 1k–100k benchmark |
| AX-PRJ-007 | `migrateProjectEnvelope` | APPROVED | tested foundation; contiguous forward path, validator isolation, key-order replay determinism, wrong/intermediate version and callback failure, source atomicity |
| AX-PRJ-008 | `createProjectJournal` | APPROVED | opaque frozen ownership, creation bounds, private preallocation, live counters |
| AX-PRJ-009 | `appendProjectCommand` | APPROVED | exact chain, canonical ownership, alias/accessor attacks, capacity/bytes, failure atomicity |
| AX-PRJ-014 | `snapshotProjectJournal` | APPROVED | bounded ranges, independent deep ownership, recursive freezing, foreign-owner rejection |
| AX-PRJ-010 | `recoverProjectJournal` | APPROVED | hash-chain replay, first-failure suffix quarantine, callback isolation, corruption/reorder/duplicate/truncation, cadence invariance |
| AX-PRJ-011 | `selectProjectCheckpoint` | APPROVED | current-first verification, previous fallback, anti-hybrid metadata, empty storage, alias/accessor containment |
| AX-PRJ-012 | `commitProjectCheckpoint` | APPROVED | two-generation rotation, exact readback, CAS publication, crash/abort boundaries, advisory cleanup |
| AX-PRJ-013 | `acquireProjectWriterFence` | APPROVED | lease acquisition/renewal, live denial, CAS races, monotonically fenced stale-tab revival |
| AX-PRJ-015 | `openIndexedDbProjectStore` | APPROVED | exact v1 schema, abort/close ownership, strict/default durability, real-browser reload persistence |
| AX-PRJ-016 | `bindIndexedDbProjectWriter` | APPROVED | fence-bound stage/publish/cleanup transactions, stale epoch rejection, two-generation rotation |
| AX-PRJ-017 | `closeIndexedDbProjectStore` | APPROVED | foreign-owner rejection and exactly-once idempotent database close |
| AX-PRJ-018 | `createNewProjectEnvelope` | APPROVED | exact v1 initial scene, frozen ownership, UUID/name/Unicode boundaries |
| AX-PRJ-019 | `encodeProjectFile` | APPROVED | revalidated deterministic canonical UTF-8, independent byte ownership, hostile alias rejection |
| AX-PRJ-020 | `decodeProjectFile` | APPROVED | canonical/schema/size rejection and independent recursively frozen project ownership |
| AX-PRJ-021 | `createProjectSession` | APPROVED | writable/read-only fence acquisition, initial checkpoint, isolated opaque ownership |
| AX-PRJ-022 | `checkpointProjectSession` | APPROVED | strictly newer same-project publication and stale/abort failure atomicity |
| AX-PRJ-023 | `snapshotProjectSession` | APPROVED | allocation-free immutable current-project access and closed/foreign rejection |
| AX-PRJ-024 | `closeProjectSession` | APPROVED | idempotent writer release without shared-store closure or lease deletion |
| AX-PRJ-025 | `restoreProjectFromStore` | APPROVED | empty/current selection, corrupt-current fallback, both-corrupt rejection, bounded head-listed reads |
| AX-PRJ-026 | `createProjectWorkspace` | APPROVED | restore-or-new, saved/read-only/unavailable modes, opaque live ownership |
| AX-PRJ-027 | `newWorkspaceProject` | APPROVED | distinct durable IDs, replacement-session publication, failure atomicity |
| AX-PRJ-028 | `openWorkspaceProject` | APPROVED | canonical file validation before same/different-project session replacement |
| AX-PRJ-029 | `exportWorkspaceProject` | APPROVED | independent canonical bytes and bounded cross-platform `.axiom` filename |
| AX-PRJ-030 | `closeProjectWorkspace` | APPROVED | idempotent session release while preserving caller-owned shared store |
| AX-PRJ-031 | `commitWorkspaceProjectCommand` | APPROVED | workspace operation fence, exact journal/hash validation, durability-first checkpoint, publication-last memory commit, portable fallback |
| AX-PRJ-032 | `createProjectBlobStore` | APPROVED | bounded empty content-addressed owner, exact capacity/byte/generation facade, no eager allocation |
| AX-PRJ-033 | `publishProjectBlob` | APPROVED | independent byte copy, SHA-256 verification, collision-safe deduplication, stale/overflow rejection, atomic generation publication |
| AX-PRJ-034 | `copyProjectBlob` | APPROVED | independent exact byte copy, strict digest validation, missing/closed/foreign rejection |
| AX-PRJ-035 | `readProjectBlobStoreSnapshot` | APPROVED | deeply frozen digest-ordered metadata snapshot with private bytes and exact generation/total |
| AX-PRJ-036 | `destroyProjectBlobStore` | APPROVED | idempotent complete byte-owner release and zeroed facade, foreign rejection |
| AX-PRJ-037 | `encodeProjectBundle` | APPROVED | deterministic AXIOMPKG v1, canonical manifest, exact descriptor/store equality, derived offsets, zero padding, stale generation fences |
| AX-PRJ-038 | `decodeProjectBundle` | APPROVED | hostile header/canonical/order/padding/digest validation, abort cleanup, legacy JSON compatibility, fresh blob owner |
| AX-PRJ-039 | `createProjectAssetImportEdit` | APPROVED | exact typed catalog/blob binding, kind-mapped asset entry, add/reimport UUIDv7 identity, unreferenced-blob cleanup and canonical inverse |
| AX-PRJ-040 | `applyProjectAssetImportEdit` | APPROVED | independent validated forward/inverse envelopes, exact rollback, wrong-direction/foreign/closed rejection |
| AX-PRJ-041 | `readProjectAssetImportCommand` | APPROVED | independent deeply frozen journal command, exact hashes and dependency sets, post-destruction survival |
| AX-PRJ-042 | `destroyProjectAssetImportEdit` | APPROVED | idempotent private graph release and zeroed facade, foreign rejection |
| AX-PRJ-043 | `commitWorkspaceProjectAssetImport` | APPROVED | candidate-first source hashing, exact add/reimport journal commit, descriptor-only live owner reconstruction, failed-publication rollback, portable fallback |
| AX-PRJ-044 | `copyWorkspaceProjectBlob` | APPROVED | independent exact source copy, strict digest/missing/closed/foreign rejection |
| AX-PRJ-045 | `stageProjectSessionBlob` | APPROVED | independent hash verification, writer-fenced immutable sidecar stage, exact deduplication, read-only/closed/abort rejection |
| AX-PRJ-046 | `restoreProjectBlobStore` | APPROVED | descriptor-bounded reads, full digest revalidation, exact fresh owner, tamper/missing/abort cleanup |
| AX-PRJ-047 | `resolveWorkspaceProjectAssetId` | APPROVED | exact source-key to UUIDv7 resolution, null missing, ambiguity/malformed/closed rejection |
| AX-PRJ-048 | `generateWorkspaceProjectId` | APPROVED | private monotonic UUIDv7/entropy identity generation without project mutation |
| AX-PRJ-049 | `commitWorkspaceGameData` | APPROVED | canonical AXDAT1 content-addressed publication, unique data entry, checkpoint/hash command, portable replacement and rollback |
| AX-PRJ-050 | `copyWorkspaceGameData` | APPROVED | exact unique entry/payload/manifest/blob validation and independent bounded copy |
| AX-PRJ-051 | `commitWorkspaceTriggerState` | APPROVED | canonical inline AXTRG1 gameplay publication, stable identity, journal/checkpoint hash commit and rollback |
| AX-PRJ-052 | `copyWorkspaceTriggerState` | APPROVED | unique exact gameplay payload validation and independent bounded canonical copy |
| AX-APP-023 | `initializeProjectUi` | APPROVED | accessible control binding, portable fallback, per-tab fencing, browser New/Open/Save/autosave/reload |
| AX-APP-024 | `destroyProjectUi` | APPROVED | idempotent listener/session/store teardown and inert post-close callbacks |
| AX-APP-071 | `coordinateAssetProjectImport` | APPROVED | prepared model/AXTEXT1 reservation, kind/MIME fence, durability-first project commit, synchronous catalog publication and exact abort |
| AX-APP-072 | `createProjectAssetImportManager` | APPROVED | project-authoritative model/AXTEXT1 reconstruction, exact type validation, derivation checks and failure teardown |
| AX-APP-073 | `replaceAssetLibraryImportManager` | APPROVED | idle atomic manager/UI replacement, stale residency release, caller-owned displaced manager |

### Milestone 21 hierarchy and Play-isolation foundations

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-EDT-001 | `createEditorHierarchy` | APPROVED | tested non-production foundation; copied parent-first topology, Unicode/size limits, immutable facade, broad/deep/hostile inputs |
| AX-EDT-002 | `setEditorHierarchyExpanded` | APPROVED | parent/leaf behavior, idempotence, generation, invalid-index atomicity |
| AX-EDT-003 | `projectEditorHierarchy` | APPROVED | expanded preorder, case-insensitive ancestor filtering, explicit ARIA metadata, caller capacity, 100,000-node reference budget |
| AX-EDT-004 | `selectEditorHierarchyNode` | APPROVED | selection/focus distinction, clear/restore behavior, invalid-index atomicity |
| AX-EDT-005 | `moveEditorHierarchyFocus` | APPROVED | W3C previous/next/Home/End/parent/child/activate model, empty/malformed projection behavior |
| AX-EDT-006 | `createPlayComponentFork` | APPROVED | finite source validation, power-of-two page limits, frozen shared-source ownership |
| AX-EDT-007 | `readPlayComponentValue` | APPROVED | untouched/page-owned reads, exact boundaries, closed/foreign/index rejection |
| AX-EDT-008 | `writePlayComponentValue` | APPROVED | first-write page copy, repeat-write zero allocation, Float32 rounding, exact byte ledger, atomic rejection |
| AX-EDT-009 | `destroyPlayComponentFork` | APPROVED | exactly-once page/source release, repeat close, foreign facade rejection |
| AX-EDT-010 | `createEditorDocumentSession` | APPROVED | tested non-production foundation; copied authoring data, hierarchy composition, finite/page limits |
| AX-EDT-011 | `startEditorPlayMode` | APPROVED | new isolated fork, paused resume, play idempotence, generation accounting |
| AX-EDT-012 | `setEditorPlayModePaused` | APPROVED | play/paused transitions, idempotence, edit rejection atomicity |
| AX-EDT-013 | `stopEditorPlayMode` | APPROVED | exact runtime-write rollback, fork release, edit idempotence |
| AX-EDT-014 | `readEditorDocumentValue` | APPROVED | edit/runtime source routing, bounds, closed-owner rejection |
| AX-EDT-015 | `writeEditorPlayValue` | APPROVED | runtime-only mutation, sparse page ledger, edit-mode rejection |
| AX-EDT-016 | `destroyEditorDocumentSession` | APPROVED | idempotent fork/authoring release and foreign-owner rejection |
| AX-APP-025 | `initializeEditorShell` | APPROVED | source-order topology projection, static semantics, real Chrome tree/filter/keyboard/inspector/play/pause/stop, callback and listener ownership |
| AX-APP-026 | `replaceEditorShellScene` | APPROVED | validated replacement before publication, source-index remap, filter/selection reset, prior-session teardown |
| AX-APP-027 | `destroyEditorShell` | APPROVED | idempotent listener/session/generated-row teardown and foreign-owner rejection |
| AX-EDT-017 | `createEditorTransformHistory` | APPROVED | tested non-production foundation; copied finite translations, fixed circular ownership, capacity/shape limits |
| AX-EDT-018 | `beginEditorTransform` | APPROVED | exact before capture, node bounds, active-transaction atomicity |
| AX-EDT-019 | `previewEditorTranslation` | APPROVED | finite bounds, Float32 rounding, snap/negative-zero policy, 10,000-preview zero-allocation gate |
| AX-EDT-020 | `commitEditorTransform` | APPROVED | one-command coalescing, no-op suppression, redo truncation, deterministic ring eviction |
| AX-EDT-021 | `cancelEditorTransform` | APPROVED | exact pre-edit restoration, generation accuracy, inactive rejection |
| AX-EDT-022 | `undoEditorTransform` | APPROVED | exact before restoration, bounded cursor, active rejection |
| AX-EDT-023 | `redoEditorTransform` | APPROVED | exact after restoration, bounded cursor, branch behavior |
| AX-EDT-024 | `readEditorTranslation` | APPROVED | caller-owned output, node/output bounds, closed-owner rejection |
| AX-EDT-025 | `destroyEditorTransformHistory` | APPROVED | idempotent array release and foreign-owner rejection |
| AX-APP-028 | `setEditorShellTranslation` | APPROVED | exact single-command edit, snap/Float32 publication, callback rollback, UI synchronization |
| AX-APP-029 | `undoEditorShellTransform` | APPROVED | source-index publication, exact restoration, callback-failure redo rollback |
| AX-APP-030 | `redoEditorShellTransform` | APPROVED | source-index publication, exact after state, callback-failure undo rollback |
| AX-APP-031 | `readEditorShellTranslation` | APPROVED | O(1) source/hierarchy mapping, caller-owned output, bounds/ownership rejection |
| AX-APP-032 | `setSceneNodeTranslation` | APPROVED | Float32/canonical-zero graph publication, immutable asset preservation, dirty generation, context/destroy atomic rejection |
| AX-INT-001 | `pickWorldSphereNode` | APPROVED | nearest/inside/tangent/miss/empty, zero radius, stable node/instance ties, validate-before-publication |
| AX-APP-033 | `pickSceneNode` | APPROVED | prepared camera center/corner rays, source mapping, stale/context/destroy/range atomic rejection |
| AX-APP-034 | `selectEditorShellSourceNode` | APPROVED | source-order mapping, ancestor expansion, filter clearing, inspector/focus sync, callback-first failure atomicity |
| AX-APP-035 | `bindViewportSelection` | APPROVED | real Chrome mouse selection, 4-CSS-pixel drag suppression, camera listener coexistence, DPR/clamp compatibility |
| AX-APP-036 | `destroyViewportSelection` | APPROVED | idempotent five-listener teardown, active-pointer cancellation, foreign-owner rejection |
| AX-GIZ-001 | `writeRayAxisClosestParameters` | APPROVED | perpendicular/skew/negative-axis/behind-ray, parallel no-publication, normalized atomic validation |
| AX-GIZ-002 | `constantScreenWorldSize` | APPROVED | exact perspective scale, depth/viewport monotonicity, finite/range/overflow validation |
| AX-APP-037 | `setSceneCameraProjection` | APPROVED | exact/no-op camera generation, FOV/depth/ratio boundaries, unavailable-state atomic rejection |
| AX-APP-038 | `setSceneOrbitCamera` | APPROVED | atomic yaw/pitch/distance/Float32 target publication, negative-zero/no-op/range validation |
| AX-APP-039 | `setSceneLightDirection` | APPROVED | normalized Float32 ownership, zero/nonfinite/unavailable atomic rejection, submission integration |
| AX-APP-040 | `initializeWorldAuthoringUi` | APPROVED | labelled native groups, finite routing, normalized refresh, provider replacement, real Chrome render/accessibility/reflow |
| AX-APP-041 | `destroyWorldAuthoringUi` | APPROVED | idempotent twelve-listener teardown and foreign-owner rejection |
| AX-APP-042 | `beginEditorShellTransformPreview` | APPROVED | edit-selection/nested-preview validation and exact selected source publication |
| AX-APP-043 | `previewEditorShellTranslation` | APPROVED | allocation-free history preview, inspector/renderer publication, callback cancellation rollback |
| AX-APP-044 | `commitEditorShellTransformPreview` | APPROVED | exactly one undo command, no-op suppression, synchronized history controls |
| AX-APP-045 | `cancelEditorShellTransformPreview` | APPROVED | exact prior-value renderer/control restoration with no history entry |
| AX-GIZ-003 | `writeWorldPointViewport` | APPROVED | identity center/edges/depth, behind-camera no-publication, matrix/range atomic validation |
| AX-APP-046 | `initializeViewportTransformGizmo` | APPROVED | projected constant-size X/Y/Z handles, captured real Chrome drag, one-command undo/redo, camera isolation |
| AX-APP-047 | `destroyViewportTransformGizmo` | APPROVED | active-preview cancellation, RAF and fifteen-listener teardown, foreign/idempotent ownership |

### Milestone 22 asset dependency foundations

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ADB-001 | `createAssetDependencyGraph` | APPROVED | copied packed topology, chain/diamond/disconnected limits, offset/index/order/self/duplicate/cycle rejection, 100,000-depth iterative build |
| AX-ADB-002 | `writeAssetTopologicalOrder` | APPROVED | deterministic dependency-first complete order, caller capacity, closed/foreign rejection |
| AX-ADB-003 | `collectAssetInvalidation` | APPROVED | exact deterministic reverse cones, invalid node/capacity, 10,000 zero-construction traversals, 100,000-node cone |
| AX-ADB-004 | `destroyAssetDependencyGraph` | APPROVED | exact idempotent array release and foreign/closed ownership rejection |

### Milestone 22 immutable asset-source ownership

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ADB-005 | `sha256AssetBytes` | APPROVED | standard SHA-256 vector, independent adapter input, adapter mutation/rejection, exact digest view and length |
| AX-ADB-006 | `createAssetSourceStore` | APPROVED | frozen opaque ownership, capacity/byte-budget boundaries, coherent counters |
| AX-ADB-007 | `acquireAssetSource` | APPROVED | sequential/concurrent deduplication, byte equality collision defense, caller isolation, capacity/budget/close failure atomicity |
| AX-ADB-008 | `copyAssetSourceBytes` | APPROVED | exact independent copies and closed/foreign rejection |
| AX-ADB-009 | `releaseAssetSource` | APPROVED | arbitrary release order, exact final-source reclamation, idempotent close and foreign rejection |
| AX-ADB-010 | `destroyAssetSourceStore` | APPROVED | deterministic lease invalidation, complete retained-state release, idempotent close and foreign rejection |

### Milestone 22 immutable catalog identity

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ADB-011 | `deriveAssetArtifactKey` | APPROVED | fixed versioned vector, ordered dependency sensitivity, malformed/excessive/sparse/accessor collection rejection |
| AX-ADB-012 | `createAssetCatalog` | APPROVED | frozen opaque empty ownership and exact entry/edge configuration boundaries |
| AX-ADB-013 | `publishAssetCatalogRecord` | APPROVED | stable append/replacement, missing/self/duplicate/cycle rejection, entry/edge/stale ceilings, Unicode/data-only validation, 4,096-depth iterative topology |
| AX-ADB-014 | `readAssetCatalogSnapshot` | APPROVED | deeply frozen caller ownership, stable order, pre-replacement and post-destroy persistence |
| AX-ADB-015 | `destroyAssetCatalog` | APPROVED | complete live metadata release, idempotent close and foreign-owner rejection |
| AX-ADB-090 | `publishAssetCatalogBatch` | APPROVED | frozen dependency-first new-record batch, complete topology/capacity preflight, one-generation atomic publication |

### Milestone 22 transactional import ownership

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ADB-016 | `createAssetImportManager` | APPROVED | child-owner rollback, frozen counters, exact limits, mandatory distinct-source staging slot |
| AX-ADB-017 | `importAssetSource` | APPROVED | new/identical/changed reimport, dependency artifact propagation, validator rollback/isolation, missing dependency, concurrent generation fence, close-during-await |
| AX-ADB-018 | `readAssetImportSnapshot` | APPROVED | immutable catalog projection with no source/lease escape |
| AX-ADB-019 | `copyImportedAssetSource` | APPROVED | exact independent source copy and missing/malformed/closed rejection |
| AX-ADB-020 | `destroyAssetImportManager` | APPROVED | exact live-lease and child-owner release, pending-import invalidation, idempotent close and foreign rejection |
| AX-ADB-091 | `prepareAssetImportBatch` | APPROVED | exclusive 1–256 new-asset staging, owned bytes, dependency-first artifact derivation, validator/capacity/stale rollback |
| AX-ADB-092 | `readPreparedAssetImportBatch` | APPROVED | deeply frozen proposed records, exact base generation and aggregate staged-byte review |
| AX-ADB-093 | `commitPreparedAssetImportBatch` | APPROVED | callback-free one-generation catalog publication and all-source adoption with single-use receipt |
| AX-ADB-094 | `abortPreparedAssetImportBatch` | APPROVED | reverse-order candidate release, exact prior generation/source preservation, idempotent abort and deferred close |
| AX-ADB-095 | `importAssetSourceBatch` | APPROVED | prepare/commit convenience with automatic prepublication rollback and immutable batch receipt |

### Milestone 22 GLB catalog validation adapter

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-AST-020 | `validateGlbAssetBytes` | APPROVED | immutable animation.glb 1-scene/26-node/20-clip profile, caller isolation, type/length and container/JSON corruption rejection, frozen summary |

### Milestone 22 accessible asset library

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-APP-048 | `initializeAssetLibraryUi` | APPROVED | native labelled controls, stable snapshot projection/selection, programmatic and real Chrome file path, 320 px/DPR2/clamp accessibility |
| AX-APP-049 | `destroyAssetLibraryUi` | APPROVED | listener teardown, pending-operation invalidation, generated-option cleanup, idempotent and foreign ownership |
| AX-APP-050 | `importAssetLibraryFile` | APPROVED | validated import/reimport activation with frozen operation, identity and source-byte receipt |
| AX-APP-051 | `publishAssetLibraryThumbnail` | APPROVED | two-stable-frame real framebuffer capture, deterministic ≤128px preview, visible-pixel Chrome gate, exact replacement/residency ownership, 320px/DPR2/clamp/context recovery |

### Milestone 22 measured residency ownership

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ADB-021 | `createAssetResidencyManager` | APPROVED | exact watermark/capacity/release-cap boundaries and frozen empty ledgers |
| AX-ADB-022 | `adoptAssetResident` | APPROVED | copied data-only metadata, unique asset/stage ownership, exact bytes/generation, capacity/overflow/callback atomicity |
| AX-ADB-023 | `touchAssetResident` | APPROVED | monotonic use generation, true same-stage LRU order, missing/malformed rejection |
| AX-ADB-024 | `setAssetResidentProtection` | APPROVED | pinned/reference immunity, atomic replacement and bounds |
| AX-ADB-025 | `sweepAssetResidency` | APPROVED | GPU/CPU/source order, high/low hysteresis, capped continuation, advisory callback failure, reentrancy containment |
| AX-ADB-026 | `readAssetResidencySnapshot` | APPROVED | deeply frozen callback-free stable-order snapshots and mutation isolation |
| AX-ADB-027 | `destroyAssetResidencyManager` | APPROVED | deterministic exactly-once remaining release, advisory failures, idempotent and foreign/reentrant rejection |

### Milestone 22 deterministic thumbnail ownership

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ADB-028 | `createAssetThumbnail` | APPROVED | identity/odd-ratio integer box filter, RGBA channels, WebGL Y flip, repeat determinism, caller isolation, 4,096² source and 256 target bounds |
| AX-ADB-029 | `copyAssetThumbnailPixels` | APPROVED | exact independent RGBA copy and closed/foreign rejection |
| AX-ADB-030 | `destroyAssetThumbnail` | APPROVED | exact pixel release, zeroed facade, idempotent close and foreign rejection |
| AX-ADB-031 | `releaseAssetResident` | APPROVED | exact keyed manual release, advisory callback failure, no eviction count, reentrancy and missing-owner rejection |

### Milestone 22 skeleton identity and rebase

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ADB-032 | `createSkeletonSignatureDescriptor` | APPROVED | copied parent/rest ownership, affine/finite/topology/forest bounds, 1,024-depth construction |
| AX-ADB-033 | `deriveSkeletonSignatures` | APPROVED | fixed topology/rest SHA-256 vectors, name-independent separation, adapter failure and close-during-await containment |
| AX-ADB-034 | `mapSkeletonRebase` | APPROVED | exact/rest-changed ordinal mapping, unique reorder map, missing/count/ambiguous rejection, output failure atomicity |
| AX-ADB-035 | `destroySkeletonSignatureDescriptor` | APPROVED | exact array release, pending-hash invalidation, idempotent close and foreign rejection |

### Milestone 22 non-destructive rig/animation override layer

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ADB-036 | `createRigAnimationOverrideLayer` | APPROVED | immutable base/signature identity, copied durations, neutral TRS/clip/mask state, 1,024×256 maximum ownership |
| AX-ADB-037 | `setRigJointOverride` | APPROVED | NFC rename, Float32 TRS, quaternion sign, negative scale, neutral clear, changed-only generation |
| AX-ADB-038 | `setAnimationClipOverride` | APPROVED | trim/loop/root-axis boundaries, event-exclusion protection, changed-only publication |
| AX-ADB-039 | `setAnimationJointMask` | APPROVED | clip-major maximum mask ownership, Float32 weights, neutral one and changed-only publication |
| AX-ADB-040 | `setAnimationEventMarker` | APPROVED | stable insert/replace order, inclusive trim boundary, NFC/time/1,024 capacity validation |
| AX-ADB-041 | `removeAnimationEventMarker` | APPROVED | exact remove generation and missing no-op |
| AX-ADB-042 | `rebaseRigAnimationOverrideLayer` | APPROVED | exact/reordered permutation remap, every joint/mask owner, explicit changed-rest acceptance, rollback on mismatch |
| AX-ADB-043 | `readRigAnimationOverrideSnapshot` | APPROVED | deeply frozen sparse independent joint/clip/mask/event projection |
| AX-ADB-044 | `destroyRigAnimationOverrideLayer` | APPROVED | complete owner release, zeroed facade, idempotent close and foreign rejection |

### Milestone 22 glTF skin/signature binding

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-AST-021 | `createSceneSkeletonBinding` | APPROVED | real 24-joint animation.glb skin, shuffled joints, intervening nodes, duplicate/missing/cyclic/malformed rejection, reversed 1,024-joint chain |
| AX-AST-022 | `copySceneSkeletonSkinOrdinals` | APPROVED | stable descriptor-to-skin mapping, caller isolation and capacity checks |
| AX-AST-023 | `copySceneSkeletonNodeIndices` | APPROVED | stable descriptor-to-node mapping, caller isolation and capacity checks |
| AX-AST-024 | `destroySceneSkeletonBinding` | APPROVED | child descriptor release, zeroed facade, idempotent close and foreign rejection |
| AX-AST-025 | `deriveSceneSkeletonSignatures` | APPROVED | real glTF signature derivation through retained child ownership |
| AX-AST-026 | `mapSceneSkeletonRebase` | APPROVED | equivalent shuffled-skin exact mapping without child descriptor escape |

### Milestone 22 non-destructive asset override editor

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-APP-052 | `initializeAssetOverrideUi` | APPROVED | exact native controls, initially unbound frozen ownership, all edit families and listener containment |
| AX-APP-053 | `bindAssetOverrideScene` | APPROVED | real animation.glb 24-joint/20-clip bind, signature failure, close-during-hash and source immutability |
| AX-APP-054 | `readAssetOverrideSnapshot` | APPROVED | sole deeply frozen override projection and unbound/closed rejection |
| AX-APP-055 | `destroyAssetOverrideUi` | APPROVED | pending-operation invalidation, child owner/listener release, idempotent close and foreign rejection |
| AX-APP-056 | `clearAssetOverrideScene` | APPROVED | exact static-asset unbind, stale-edit removal, bounded reason validation and closed-owner rejection |
| AX-APP-057 | `setAssetOverridePublisher` | APPROVED | immediate bind/edit/clear publication, replacement validation, preview-failure diagnostic and retained authoring state |

### Milestone 22 compiled live animation override projection

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ANI-023 | `createAnimationOverrideProgram` | APPROVED | neutral/sparse compilation, mapping and duplicate rejection, immutable source evidence, bounded ownership |
| AX-ANI-024 | `mapAnimationOverrideTime` | APPROVED | inherited source loop, trimmed loop and trimmed-once clamp boundaries |
| AX-ANI-025 | `applyAnimationOverridePose` | APPROVED | zero/partial masks, additive translation, post-multiplied normalized rotation, negative scale, unanimated joints and matrix recomposition |
| AX-ANI-026 | `sampleAnimationPlayerOverride` | APPROVED | exact neutral equivalence, one sample/patch path and 10,000 warm samples without typed-array construction |
| AX-ANI-027 | `readAnimationOverrideRootMotionAxes` | APPROVED | exact allocation-free integer mask `[0,7]` |
| AX-ANI-028 | `destroyAnimationOverrideProgram` | APPROVED | sparse storage/identity release, zeroed facade, idempotent close and foreign rejection |
| AX-ANI-029 | `sampleAnimationBlendOverride` | APPROVED | target patch before smoothstep blend, exact midpoint/completion, stale-pose and invalid compatibility checks |
| AX-ANI-030 | `configureSceneAnimationOverride` | APPROVED | candidate-first configure/replace/clear, mapping ownership, active-blend failure atomicity |
| AX-ANI-031 | `sampleSceneAnimationOverride` | APPROVED | exact current-player identity and configured/unconfigured allocation-free paths |
| AX-ANI-032 | `beginSceneAnimationOverrideTransition` | APPROVED | candidate target compilation and interrupted-target replacement |
| AX-ANI-033 | `sampleSceneAnimationOverrideTransition` | APPROVED | patched target cross-fade midpoint/completion and inert unconfigured result |
| AX-ANI-034 | `commitSceneAnimationOverrideTransition` | APPROVED | exact player/clip target promotion and stale commit rejection |
| AX-ANI-035 | `selectSceneAnimationOverrideClip` | APPROVED | immediate candidate-first clip replacement and interrupted-target release |
| AX-ANI-036 | `readSceneAnimationOverrideRootMotionAxes` | APPROVED | exact current axes or allocation-free unconfigured zero |
| AX-ANI-037 | `destroySceneAnimationOverride` | APPROVED | current/target/mapping/snapshot release and idempotent unconfigured teardown |
| AX-ANI-038 | `readSceneAnimationOverrideRootNode` | APPROVED | exact descriptor joint-zero scene node and allocation-free unconfigured sentinel |

### Milestone 22 immutable animation artifact

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ADB-045 | `encodeRigAnimationOverrideArtifact` | APPROVED | deterministic canonical bytes, SHA-256 provenance, Unicode, mutating adapter isolation, 1,024-joint bound, caller ownership |
| AX-ADB-046 | `verifyRigAnimationOverrideArtifact` | APPROVED | exact round-trip, canonical byte enforcement, tamper/digest/shape/order/range rejection and isolated frozen output |
| AX-ADB-047 | `prepareAssetImport` | APPROVED | synchronous generation reservation, isolated hashing/validation/topology preflight, concurrent rejection, failure cleanup |
| AX-ADB-048 | `readPreparedAssetImport` | APPROVED | deeply frozen independent proposed record/base/replacement snapshot and lifecycle rejection |
| AX-ADB-049 | `commitPreparedAssetImport` | APPROVED | synchronous prevalidated catalog/source publication, prior lease release, deferred-close completion |
| AX-ADB-050 | `abortPreparedAssetImport` | APPROVED | idempotent candidate/reservation release and deferred-close completion |

### Milestone 23 deterministic entity compilation

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-ENT-001 | `compileEntityWorld` | APPROVED | input-order invariant compilation, UUID/parent/cycle/data validation, Float32 ownership and exact byte ledger, depth 4096/4097 boundary, 100,000 entities under 5 seconds; production scene binding |
| AX-ENT-002 | `resolveEntityHandle` | APPROVED | deterministic current handle, absent zero, malformed/closed/foreign rejection, allocation-free binary search; production scene binding |
| AX-ENT-003 | `readEntityWorldSnapshot` | APPROVED | deeply frozen stable-ID order, exact parent/handle/mask/TRS projection, negative-zero and mutation isolation; foundation only |
| AX-ENT-004 | `destroyEntityWorld` | APPROVED | all live-handle invalidation, array release, zeroed facade, idempotent close and foreign rejection; production scene binding lifecycle |
| AX-ENT-005 | `createPrefabTemplate` | APPROVED | immutable stable local identity, topology/mask/TRS ownership, depth 1024/1025 and 10,000-entity boundary; foundation only |
| AX-ENT-006 | `instantiatePrefab` | APPROVED | explicit complete UUID mapping, scene-parent roots, exact sparse field overrides, consumption ledger, stale/duplicate/order/type rejection; foundation only |
| AX-ENT-007 | `readPrefabTemplateSnapshot` | APPROVED | deeply frozen stable-order local topology/mask/TRS projection and mutation isolation; foundation only |
| AX-ENT-008 | `destroyPrefabTemplate` | APPROVED | complete array/identity release, zeroed facade, idempotent close and foreign rejection; foundation only |
| AX-ENT-009 | `createNestedPrefabPlan` | APPROVED | deterministic DAG flattening, explicit occurrence paths, multi-root attachments, depth 64/65 and expansion 100,000/100,001 boundaries, immutable ownership and byte ledger; foundation only |
| AX-ENT-010 | `instantiateNestedPrefabPlan` | APPROVED | complete ordered UUID mappings, exact sparse overrides, attachment resolution, consumption ledger, duplicate/reordered/stale atomic rejection; foundation only |
| AX-ENT-011 | `readNestedPrefabPlanSnapshot` | APPROVED | deeply frozen stable occurrence provenance, exact parent keys, mutation isolation and post-template lifetime; foundation only |
| AX-ENT-012 | `destroyNestedPrefabPlan` | APPROVED | complete owned storage release, zeroed facade, idempotent close, stale read and foreign rejection; foundation only |
| AX-ENT-013 | `createSceneEntityBinding` | APPROVED | explicit complete node-to-UUID ownership, deterministic component masks, node handles/ranks, exact byte ledger, malformed/cycle/duplicate rejection, 100,000 nodes in 431.7 ms; production scene binding |
| AX-ENT-014 | `resolveSceneNodeEntityHandle` | APPROVED | allocation-free constant-time current generation handle, exact bounds, foreign and closed rejection; production instance identity |
| AX-ENT-015 | `destroySceneEntityBinding` | APPROVED | entity-world invalidation, node-column release, zeroed facade, idempotent close and foreign rejection; production engine lifecycle |
| AX-ENT-016 | `resolveSceneNodeEntityOrder` | APPROVED | allocation-free dense stable-ID rank independent of handle representation and source-node order; production canonical render ordering |
| AX-ENT-017 | `createPrefabAuthoringSession` | APPROVED | validated borrowed-template authoring owner with independent mappings |
| AX-ENT-018 | `commitPrefabAuthoringOverride` | APPROVED | candidate-validated canonical sparse override commit |
| AX-ENT-019 | `revertPrefabAuthoringOverride` | APPROVED | exact candidate-validated sparse override removal |
| AX-ENT-020 | `instantiateAuthoredPrefab` | APPROVED | immutable ordinary prefab result from active overrides |
| AX-ENT-021 | `copyPrefabAuthoringSnapshot` | APPROVED | independent frozen mappings/parent/override authoring snapshot |
| AX-ENT-022 | `destroyPrefabAuthoringSession` | APPROVED | exact retained authoring record release without borrowed-template destruction |

### Milestone 23 pooled dynamic spatial tree

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-SPA-001 | `createDynamicAabbTree` | APPROVED | exact `2n-1` typed ownership, leaf/internal free lists, proxy generations, byte ledger, 1/100,000 capacity; production spatial broad phase |
| AX-SPA-002 | `insertDynamicAabbProxy` | APPROVED | validated fat AABB, category/entity metadata, SAH insertion, deterministic rotations, capacity zero and 100,000 leaves; production spatial broad phase |
| AX-SPA-003 | `moveDynamicAabbProxy` | APPROVED | contained no-op, displacement-expanded reinsert, same proxy identity, stale/range rejection; production pose updates |
| AX-SPA-004 | `removeDynamicAabbProxy` | APPROVED | exact detach/free, stale false, generation-fenced reuse and count/ledger preservation; production-capable structural lifecycle |
| AX-SPA-005 | `queryDynamicAabbTree` | APPROVED | 20 seeded brute-force corpora, masks, fixed-capacity ordered prefix, 10,000 warm queries without typed-array construction; production-capable queries |
| AX-SPA-006 | `readDynamicAabbTreeMetrics` | APPROVED | exact counts/height/area/bytes/visits/generation frozen diagnostic snapshot; production diagnostics |
| AX-SPA-007 | `validateDynamicAabbTree` | APPROVED | iterative root/topology/parent/height/bounds/category/entity/count validation; cold production diagnostics |
| AX-SPA-008 | `destroyDynamicAabbTree` | APPROVED | complete typed ownership release, proxy invalidation, zeroed facade, idempotent close and foreign rejection; production lifecycle |
| AX-SPA-009 | `queryDynamicAabbTreeFrustum` | APPROVED | conservative normalized six-plane traversal, 100 seeded brute-force corpora, tangent/truncated/malformed/alias cases, 10,000 warm allocation tripwire; production visibility |

### Milestone 28 bounded portal visibility foundations

| ID | Function | Status | Verification |
|---|---|---|---|
| AX-CUL-006 | `createPortalVisibilityGraph` | APPROVED | stable room grouping, copied typed ownership, 1/1,024 rooms, hostile coordinate/area/planarity/convexity/reference rejection |
| AX-CUL-007 | `createPortalVisibilityWorkspace` | APPROVED | exact zeroed typed ownership, multiword paths, all minimum/maximum capacity boundaries |
| AX-CUL-008 | `buildPortalRoomVisibility` | APPROVED | 1,000-chain independent oracle, 130 rooms, coplanar policy, alias/capacity atomicity, 10,000 allocation tripwire, Chromium P95 |
| AX-CUL-009 | `filterPortalVisibilityCandidates` | APPROVED | stable duplicate-preserving intersection, full fallback, pre-mutation hostile validation, 10,000 allocation tripwire, Chromium P95 |
| AX-CUL-010 | `createPortalInstanceRooms` | APPROVED | complete durable UUID assignment, duplicate-instance projection, mutation isolation, missing/duplicate/unknown/case/range/exact-shape rejection |
| AX-APP-059 | `configureScenePortalVisibility` | APPROVED | atomic install/replacement, durable assignments, capacity ownership, failed replacement identity, generation discipline; production scene API |
| AX-APP-062 | `commitSceneEngineReplacement` | APPROVED | distinct real owners, first prepare/submit before release, running-state transfer, failed-target close and source restart, shared-asset rejection; production import flow |
| AX-FLW-001 | `createSceneRollbackToken` | APPROVED | frozen independent owner, UUIDv7/generation/flag limits, stable sorting, duplicate/accessor rejection |
| AX-FLW-002 | `encodeSceneRollbackToken` | APPROVED | canonical bounded UTF-8 envelope, injected SHA-256, repeatable bytes, adapter isolation |
| AX-FLW-003 | `decodeSceneRollbackToken` | APPROVED | strict canonical bytes, digest verification, v1→v2 migration, caller-mutation isolation |
| AX-FLW-004 | `createSceneFlowState` | APPROVED | opaque frozen owner, canonical initial token, unique identity, failure atomicity |
| AX-FLW-005 | `readSceneFlowState` | APPROVED | exact immutable token identity, allocation-free live-owner read, foreign/closed rejection |
| AX-FLW-006 | `destroySceneFlowState` | APPROVED | idempotent token-reference release, foreign rejection, closed-state enforcement |
| AX-APP-063 | `commitSceneFlowEngineReplacement` | APPROVED | generation fence, prevalidated next token, real first-frame handoff, exact rollback identity, post-success atomic flag publication |
| AX-APP-064 | `initializeIndoorGeneratorUi` | APPROVED | bounded seed/count/name/topology settings, preview-before-save state machine, reentrancy fence and accessible status |
| AX-APP-065 | `destroyIndoorGeneratorUi` | APPROVED | idempotent complete listener removal, closed-state async settlement containment, foreign-owner rejection |
| AX-APP-066 | `initializeIndoorGeneratorIntegration` | APPROVED | deterministic blockout or imported-static-prefab preview ownership, transferred-image cleanup, full affine renderer handoff, UUIDv7 assignments, injected atomic publication, exact workspace command commit; 128-room textured Chromium/context-recovery gate |
| AX-APP-067 | `destroyIndoorGeneratorIntegration` | APPROVED | idempotent UI/plan/blockout release, zeroed metrics, foreign-owner rejection; caller-first renderer teardown |
| AX-APP-068 | `clearIndoorGeneratorPreview` | APPROVED | post-handoff idempotent plan/blockout/settings invalidation, live-owner validation, UI retention |
| AX-APP-069 | `setProjectUiChangePublisher` | APPROVED | atomic publisher install/replace/remove, busy fence, exact post-New/Open event, rejection containment |
| AX-APP-070 | `invalidateIndoorGeneratorUiPreview` | APPROVED | exact retained-authority invalidation, Unicode-bounded status, in-flight-safe repetition, lifecycle rejection |
| AX-GEN-001 | `createIndoorGenerationRecipe` | APPROVED | frozen owned DAG/archetype/override recipe, reachability, key dominance, degree/domain/limit validation |
| AX-GEN-002 | `generateIndoorLayout` | APPROVED | bounded deterministic integer CSP, branch/cycle/multi-floor/128-room/16-key layouts, explicit override conflicts, empty exhaustion |
| AX-GEN-003 | `verifyIndoorLayout` | APPROVED | independent complete proof, reciprocal sockets, occupancy, capabilities, parents, key masks, mutation detection |
| AX-GEN-004 | `createIndoorScenePlan` | APPROVED | verified proof-linked room/prefab/portal/navigation/bounds products, metre safety, AX-CUL-006 validation, deterministic hash |
| AX-GEN-005 | `assignIndoorSceneEntityIds` | APPROVED | complete ordered provenance→UUID assignment, duplicate/stale rejection, independent placements and AX-CUL-010 rows |
| AX-GEN-006 | `destroyIndoorScenePlan` | APPROVED | idempotent private product release, zeroed facade, foreign/closed lifecycle |
| AX-GEN-007 | `readIndoorScenePlanSnapshot` | APPROVED | sole independent provenance/product discovery snapshot, mutation isolation, foreign/closed rejection |
| AX-GEN-008 | `createIndoorSceneProjectEdit` | APPROVED | authentic assigned-plan fingerprint, canonical validated scene addition, two SHA-256 digests, durable read/write sets, async mutation rejection |
| AX-GEN-009 | `applyIndoorSceneProjectEdit` | APPROVED | independent frozen forward/inverse project envelope, exact canonical undo/redo, foreign/closed/direction rejection |
| AX-GEN-010 | `readIndoorSceneProjectCommand` | APPROVED | independent frozen journal-ready command, exact hashes and sorted durable dependency sets |
| AX-GEN-011 | `destroyIndoorSceneProjectEdit` | APPROVED | idempotent private before/after/command release, foreign and closed lifecycle enforcement |
| AX-GEN-012 | `createIndoorPrefabSceneInstantiation` | APPROVED | authentic assigned plan, exact nested-prefab mapping consumption, durable room anchors, global UUID closure, 100,000-entity/64 MiB ceilings |
| AX-GEN-013 | `readIndoorPrefabSceneSnapshot` | APPROVED | independent frozen descriptors, portal-room assignments, prefab sources and occurrence provenance |
| AX-GEN-014 | `destroyIndoorPrefabSceneInstantiation` | APPROVED | idempotent complete compiled-product release without closing upstream plans/templates |
| AX-GEN-015 | `createIndoorBlockoutScene` | APPROVED | authentic assigned product, one shared 24/36 cuboid, identity-scale room nodes, image-free ownership, 128-room/128 KiB ceilings |
| AX-GEN-016 | `destroyIndoorBlockoutScene` | APPROVED | idempotent CPU scene-reference release, zeroed facade, upstream assigned-plan survival |
| AX-GEN-017 | `createIndoorBlockoutProjectEdit` | APPROVED | fresh asset-free project support, exact blockout payload, empty read set, scene/room writes, SHA-256 command and inverse ownership |
| AX-GEN-018 | `createIndoorPrefabEntityMappings` | APPROVED | complete ordered child UUID allocation, callback mutation detection, room/global uniqueness, 100,000-total ceiling, direct AX-GEN-012 consumption |
| AX-GEN-019 | `createIndoorPrefabSceneInstantiationWithOverrides` | APPROVED | sparse globally ordered override compilation, exact one-time consumption, plan/mapping mutation rejection, 100,000-entity and 64 MiB ceilings |
| AX-GEN-020 | `readIndoorPrefabInstanceOverrides` | APPROVED | independent deeply frozen consumed ledger, empty legacy-owner compatibility, post-destruction snapshot survival, foreign/closed rejection |
| AX-GEN-021 | `createIndoorPrefabProjectEdit` | APPROVED | exact prefab-resident scene transaction, unique UUIDv7 closure, unambiguous asset reads, canonical hashes, mutation-safe undo/redo and journal ownership |
| AX-GEN-022 | `createIndoorPrefabDecodedScene` | APPROVED | explicit durable-key render map, static image-free source validation, exact node/material remap, shared primitive typed arrays, 64 MiB metadata ceiling |
| AX-GEN-023 | `destroyIndoorPrefabDecodedScene` | APPROVED | idempotent composed-metadata release, zeroed facade, caller-owned source preservation, foreign-owner rejection |
| AX-GEN-024 | `createIndoorPrefabDecodedSourcePlan` | APPROVED | deterministic node-index durable identities, exact source forest/template derivation, full local-transform retention, exclusive image ownership |
| AX-GEN-025 | `createIndoorPrefabResidentScene` | APPROVED | exact occurrence/source-node resolution, full matrix/TRS and material/image/sampler remap, shared geometry, atomic source transfer, 100,000-node/64 MiB gates |
| AX-GEN-026 | `takeIndoorPrefabResidentScene` | APPROVED | one-time allocation-free renderer ownership transfer, exact taken state, closed/repeated/foreign rejection |
| AX-GEN-027 | `destroyIndoorPrefabResidentScene` | APPROVED | pre-take exact image closure, post-take renderer authority, failure-complete cleanup, idempotent lifecycle |
| AX-GEN-028 | `destroyIndoorPrefabDecodedSourcePlan` | APPROVED | template/plan release, pre-transfer exact image closure, post-transfer non-interference, failure-complete idempotent lifecycle |
| AX-APP-060 | `setScenePortalRoom` | APPROVED | unchanged no-op, exact authoritative transition, range/unavailable/generation rejection; production scene API |
| AX-APP-061 | `clearScenePortalVisibility` | APPROVED | idempotent complete reference release, exact legacy spatial/frustum fallback, teardown release; production scene API |

### Milestone 23 canonical render-work ordering

| ID | Function | Status | Evidence summary |
|---|---|---|---|
| AX-REN-007 | `createCanonicalRenderWorkQueue` | APPROVED | exact fixed capacity, 12 bytes/item plus 1 KiB counters, frozen facade, empty state; production opaque ordering |
| AX-REN-008 | `buildCanonicalRenderWorkQueue` | APPROVED | packed bounded key, eight stable radix passes, exact 100,000-item comparison control, aliases/ranges, 10,000 warm allocation tripwire; production opaque ordering |
| AX-REN-009 | `readCanonicalRenderWorkMetrics` | APPROVED | frozen exact capacity/count/byte/generation snapshot; production owner diagnostics |
| AX-REN-010 | `validateCanonicalRenderWorkQueue` | APPROVED | exact permutation and lexicographic state/entity/source ordering validation; cold diagnostics |
| AX-REN-011 | `destroyCanonicalRenderWorkQueue` | APPROVED | complete owned scratch release, idempotent close, foreign/closed rejection; production lifecycle |
| AX-REN-012 | `compileRenderPipelineProfile` | APPROVED | bounded renderer-wide material, texture, LOD, reflection, post and budget authority |
| AX-REN-013 | `planRenderPipelineFrame` | APPROVED | deterministic occlusion/HLOD/quality plan and agent receipt |
| AX-REN-014 | `generateRendererTexture` | APPROVED | deterministic bounded procedural RGBA texture generation |
| AX-APP-440 | `initializeRenderPipelineUi` | APPROVED | visible quality, LOD, effects and frame/memory budget preview owner |
| AX-APP-441 | `applyRenderPipelineProfile` | APPROVED | callable visible renderer candidate validation and receipt publication |
| AX-APP-442 | `destroyRenderPipelineUi` | APPROVED | exact renderer profile listener teardown |
| AX-APP-449 | `setCameraShotPublisher` | APPROVED | asynchronous cinematic project publication boundary for visible shot previews |
| AX-TER-037 | `compileTerrainDocument` | APPROVED | immutable create/import and terrain-operation document authority |
| AX-TER-038 | `applyTerrainDocumentCommand` | APPROVED | LOD-aware erosion/hole/water/foliage/biome command and regeneration receipt |
| AX-TER-039 | `encodeTerrainDocument` | APPROVED | bounded terrain document artifact encoding |
| AX-TER-040 | `decodeTerrainDocument` | APPROVED | validated terrain document artifact import |
| AX-APP-460 | `initializeTerrainDocumentUi` | APPROVED | visible terrain document command and regeneration receipt owner |
| AX-APP-461 | `setTerrainDocumentPublisher` | APPROVED | asynchronous runtime/project terrain publication boundary |
| AX-APP-462 | `destroyTerrainDocumentUi` | APPROVED | exact terrain document listener teardown |
| AX-APP-463 | `replaceTerrainDocument` | APPROVED | candidate-first visible Save/Open terrain document restoration |
| AX-PRJ-113 | `commitWorkspaceTerrainDocument` | APPROVED | journaled checkpoint-first extended terrain document replacement |
| AX-PRJ-114 | `copyWorkspaceTerrainDocument` | APPROVED | independently decoded current extended terrain document |

### Milestone 24 authoritative game-data schema

| ID | Function | Status | Evidence summary |
|---|---|---|---|
| AX-DAT-001 | `createGameDataSchema` | APPROVED | canonical cross-domain identity, exact record shapes, accessor/alias/duplicate rejection, owned immutable definitions, 65,535-definition maximum, deterministic byte ledger |
| AX-DAT-002 | `readGameDataSchemaSnapshot` | APPROVED | deeply frozen independent canonical snapshot, mutation isolation, maximum-domain iteration, foreign/closed rejection |
| AX-DAT-003 | `canonicalizeGameDataNumber` | APPROVED | i32/u32 saturation, four integer rounding modes including ties-even, exact f32 bounds/narrowing, finite f64, negative-zero canonicalization, 100,000 randomized idempotence corpus |
| AX-DAT-004 | `destroyGameDataSchema` | APPROVED | idempotent complete private reference release, zeroed facade metrics, foreign-owner rejection |
| AX-DAT-005 | `createGameDataStore` | APPROVED | isolated typed ownership, exact six-capacity validation, 15,133,024-byte Safe ledger, publication-last construction |
| AX-DAT-006 | `allocateGameDataOwner` | APPROVED | durable-ID uniqueness, generation-safe reuse, exact numeric/blackboard defaults, capacity rollback |
| AX-DAT-007 | `releaseGameDataOwner` | APPROVED | stale-handle rejection, owner-bounded intrusive inventory/modifier teardown, tombstone-safe row reclamation |
| AX-DAT-008 | `beginGameDataTransaction` | APPROVED | one-transaction fence, bounded tick, preallocated shared staging reset |
| AX-DAT-009 | `setGameDataBaseValue` | APPROVED | durable-ID cold resolution, canonical numeric staging, coalescing and rollback |
| AX-DAT-010 | `upsertGameDataModifier` | APPROVED | exact frozen record, direct 128-bit modifier/source identity, canonical operation data, expiry index |
| AX-DAT-011 | `removeGameDataModifier` | APPROVED | staged/authority existence semantics, exact identity, repeated-removal false result |
| AX-DAT-012 | `mutateGameDataInventory` | APPROVED | exact delta staging, stack bounds, zero deletion, capacity-one tombstone/reuse lifecycle |
| AX-DAT-013 | `writeGameDataBlackboard` | APPROVED | kind-exact values, positive zero, exact entity words plus null presence, atomic staging |
| AX-DAT-014 | `commitGameDataTransaction` | APPROVED | mixed-domain atomic publication, canonical modifiers, expiry, resync overflow, 500-transaction semantic metamorphic corpus |
| AX-DAT-015 | `abortGameDataTransaction` | APPROVED | idempotent staging discard and byte-identical authority preservation |
| AX-DAT-016 | `readGameDataOwnerSnapshot` | APPROVED | deeply frozen independent canonical base/current/inventory/blackboard snapshot |
| AX-DAT-017 | `encodePersistentGameData` | APPROVED | canonical AXDAT1, campaign/profile filtering, exact 128-bit values, 64 MiB ceiling |
| AX-DAT-018 | `restorePersistentGameData` | APPROVED | empty-authority precondition, canonical/schema validation, resolver fence, hostile failure rollback |
| AX-DAT-019 | `destroyGameDataStore` | APPROVED | idempotent complete typed/reference release, restore reentrancy containment |
| AX-DAT-020 | `resolveGameDataNumericKey` | APPROVED | immutable schema-bound dense key resolution and unknown-ID rejection |
| AX-DAT-021 | `readGameDataNumericByKey` | APPROVED | allocation-free validated authoritative numeric read |
| AX-DAT-022 | `setGameDataBaseValueByKey` | APPROVED | allocation-free fixed-table warm staging, coalescing and canonicalization |
| AX-DAT-023 | `canonicalizeGameDataValueByKey` | APPROVED | allocation-free schema-bound saturation/rounding equivalence for cascade overlays |
| AX-APP-074 | `createGameDataCoordinator` | APPROVED | bounded default stat authority, exact sidecar restore, failure-complete ownership |
| AX-APP-075 | `replaceGameDataCoordinatorProject` | APPROVED | candidate-first New/Open replacement and prior authority cleanup |
| AX-APP-076 | `setGameDataCoordinatorMode` | APPROVED | independent Play fork, Pause retention, Stop discard, idempotent Edit |
| AX-APP-077 | `writeGameDataCoordinatorStat` | APPROVED | one atomic canonical active-authority stat transaction |
| AX-APP-078 | `readGameDataCoordinatorSnapshot` | APPROVED | frozen independent four-stat active-authority snapshot |
| AX-APP-079 | `persistGameDataCoordinator` | APPROVED | Edit-only canonical sidecar commit with stable entry identity |
| AX-APP-080 | `destroyGameDataCoordinator` | APPROVED | idempotent complete play/authoring/schema release and foreign rejection |
| AX-APP-081 | `setProjectUiSavePublisher` | APPROVED | awaited pre-export persistence, busy fencing, rejection containment |
| AX-APP-082 | `initializeGameDataUi` | APPROVED | accessible four-stat controls, canonical writeback, listener ownership and error containment |
| AX-APP-083 | `refreshGameDataUi` | APPROVED | exact active Edit/Play/Paused snapshot publication after lifecycle transitions |
| AX-APP-084 | `destroyGameDataUi` | APPROVED | idempotent complete listener/reference release and foreign rejection |

### Milestone 25 trigger-program and causal-trace candidates

| ID | Function | Status | Evidence summary |
|---|---|---|---|
| AX-TRG-001 | `createTriggerProgram` | APPROVED | canonical durable ranks, reverse read spans, delayed edges, exact cycle path, reorder identity, 100,000-node nonrecursive chain |
| AX-TRG-002 | `collectTriggerCandidates` | APPROVED | exact sparse/full candidates, duplicate changed-key suppression, output atomicity, in-place canonical heapsort |
| AX-TRG-003 | `readTriggerProgramSnapshot` | APPROVED | deeply frozen independent definitions/order/count/byte snapshot |
| AX-TRG-004 | `destroyTriggerProgram` | APPROVED | idempotent complete owned-reference release and foreign rejection |
| AX-TRG-005 | `createCausalTrace` | APPROVED | bounded typed records, payload arena, tree spans, exact ledger, publication-last owner |
| AX-TRG-006 | `appendCausalTraceTree` | APPROVED | root-first parent validation, NFC UTF-8 ownership, whole-tree eviction, explicit truncation, failure atomicity |
| AX-TRG-007 | `readCausalTraceSnapshot` | APPROVED | frozen independent FIFO records/payloads/counters and lifecycle validation |
| AX-TRG-008 | `destroyCausalTrace` | APPROVED | idempotent complete typed/arena/span release and foreign rejection |
| AX-TRG-009 | `createTriggerRuntime` | APPROVED | exact closed condition DAG/effect validation, read-set agreement, objective and bounded typed scratch ownership |
| AX-TRG-010 | `executeTriggerCascade` | APPROVED | sparse instant/delayed waves, overlay-first atomic M24 commit, ceilings, rollback, terminal objectives and intents |
| AX-TRG-011 | `readTriggerRuntimeSnapshot` | APPROVED | independent frozen objective/outcome/intent/counter snapshot |
| AX-TRG-012 | `drainTriggerIntents` | APPROVED | copy-before-clear bounded intent handoff and generation publication |
| AX-TRG-013 | `resetTriggerRuntime` | APPROVED | explicit objective/trigger/all reset to authored initial authority |
| AX-TRG-014 | `destroyTriggerRuntime` | APPROVED | idempotent owned program/scratch/reference release without upstream closure |
| AX-TRG-015 | `collectTriggerCandidatesByKeyBuffer` | APPROVED | allocation-free typed-prefix sparse wakeup, exact deduplication/order and prevalidation |
| AX-TRG-016 | `forkTriggerRuntime` | APPROVED | independent program/scratch/objective/outcome/delayed/intent Play authority, no trace alias |
| AX-TRG-017 | `encodeTriggerRuntimeState` | APPROVED | independently owned canonical bounded AXTRG1 objective, trigger-history, intent and tick authority |
| AX-TRG-018 | `restoreTriggerRuntimeState` | APPROVED | candidate-first exact-identity restore, history/range validation and failure-atomic publication |
| AX-TRG-019 | `readTriggerObjectiveState` | APPROVED | exact stable-ID objective state read from live typed authority |
| AX-TRG-020 | `setTriggerObjectiveState` | APPROVED | idle-only typed objective state publication with generation advance |
| AX-APP-085 | `initializeTriggerObjectiveUi` | APPROVED | accessible objective/intent/causal projection, bounded action callbacks, publication-last listeners |
| AX-APP-086 | `destroyTriggerObjectiveUi` | APPROVED | idempotent complete listener/DOM/coordinator release and foreign rejection |
| AX-APP-087 | `executeGameDataCoordinatorTriggers` | APPROVED | active Edit/Play M24 authority adapter with exact four-stat dense-key mapping |
| AX-APP-088 | `setGameDataUiChangePublisher` | APPROVED | post-stat synchronous publication, atomic replacement/removal and teardown clearing |
| AX-APP-089 | `createGameTriggerCoordinator` | APPROVED | bounded critical-health/defeated objective program, authoring runtime and causal ownership |
| AX-APP-090 | `setGameTriggerCoordinatorMode` | APPROVED | independent Play fork, Pause retention and Stop discard |
| AX-APP-091 | `publishGameTriggerStatChange` | APPROVED | safe tick progression and active-authority sparse cascade publication |
| AX-APP-092 | `readGameTriggerCoordinatorSnapshot` | APPROVED | independent active runtime and authoring causal debugger snapshot |
| AX-APP-093 | `resetGameTriggerCoordinatorProject` | APPROVED | candidate-first New/Open default authority replacement and prior teardown |
| AX-APP-094 | `destroyGameTriggerCoordinator` | APPROVED | idempotent complete Play/authoring/trace release without game-data closure |
| AX-APP-095 | `drainGameTriggerCoordinatorIntents` | APPROVED | active-authority copy-before-clear intent handoff |
| AX-APP-096 | `resetGameTriggerCoordinatorActive` | APPROVED | active-only explicit objective/trigger/all reset |
| AX-APP-097 | `refreshTriggerObjectiveUi` | APPROVED | exact mode/objective/intent/causal UI refresh after lifecycle changes |
| AX-APP-098 | `persistGameTriggerCoordinator` | APPROVED | Edit-only authoring AXTRG1 encode and stable project gameplay-entry commit; Play authority excluded |

### Milestone 26 AI, perception, and navigation foundations

| ID | Function | Status | Evidence summary |
|---|---|---|---|
| AX-AI-001 | `createAiStateProgram` | APPROVED | canonical hierarchical compile, parent/initial validation, randomized oracle, and event-index ownership |
| AX-AI-002 | `createAiScheduler` | APPROVED | bounded typed agent/event/radix/hash scratch and exact dynamic byte ledger |
| AX-AI-003 | `allocateAiAgent` | APPROVED | durable uniqueness, initial-leaf closure and generation handle publication |
| AX-AI-004 | `releaseAiAgent` | APPROVED | queued-event reclamation, stale-handle invalidation and generation retirement |
| AX-AI-005 | `publishAiEvent` | APPROVED | collision-safe indexed bounded/coalesced event publication and regression fencing |
| AX-AI-006 | `serviceAiScheduler` | APPROVED | allocation-free canonical radix order, depth/priority/ID transition choice and budget deferral |
| AX-AI-007 | `readAiSchedulerSnapshot` | APPROVED | independent durable-order cold debugger snapshot |
| AX-AI-008 | `destroyAiScheduler` | APPROVED | idempotent complete scheduler buffer/reference release |
| AX-AI-009 | `destroyAiStateProgram` | APPROVED | idempotent complete compiled-program release |
| AX-AI-010 | `compileAuthoredAiBindings` | APPROVED | canonical state-to-blackboard/perception/navigation/patrol reference plan |
| AX-AI-011 | `readAuthoredAiPatrolWaypoint` | APPROVED | deterministic cyclic patrol or fallback navigation target projection |
| AX-AI-012 | `destroyAuthoredAiBindings` | APPROVED | exact authored AI binding definition/lookup release |
| AX-AI-013 | `projectAuthoredAiDebug` | APPROVED | immutable stable-agent state-to-next-navigation debug projection |
| AX-PER-001 | `createPerceptionScheduler` | APPROVED | bounded typed priority/fairness owner and exact dynamic byte ledger |
| AX-PER-002 | `allocatePerceptionCandidate` | APPROVED | durable identity, critical quota and generation-handle publication |
| AX-PER-003 | `updatePerceptionCandidate` | APPROVED | monotonic candidate-first critical/threat update |
| AX-PER-004 | `collectPerceptionRequests` | APPROVED | critical-first age/threat/ID ordering, caller output and zero-construction hot service |
| AX-PER-005 | `readPerceptionSchedulerSnapshot` | APPROVED | independent durable-order cold debugger projection |
| AX-PER-006 | `releasePerceptionCandidate` | APPROVED | exact quota/byte reclamation and generation retirement |
| AX-PER-007 | `destroyPerceptionScheduler` | APPROVED | idempotent complete typed/identity release |
| AX-PER-008 | `testPerceptionRangeCone` | APPROVED | finite 3D range/cone boundary predicate with zero-facing rejection |
| AX-NAV-001 | `createNavigationMesh` | APPROVED | canonical durable graph, CSR adjacency, admissible edge and tile-generation ownership |
| AX-NAV-002 | `createNavigationQuery` | APPROVED | bounded hash/heap/score/corridor snapshot owner up to 8,192 nodes |
| AX-NAV-003 | `findNavigationPath` | APPROVED | deterministic A*, randomized Dijkstra oracle, explicit outcomes and zero-construction hot queries |
| AX-NAV-004 | `validateNavigationCorridor` | APPROVED | exact tile-generation scan without rejected probabilistic signatures |
| AX-NAV-005 | `stringPullNavigationPortals` | APPROVED | iterative validated caller-buffer funnel with zero hot constructions |
| AX-NAV-006 | `readNavigationMeshSnapshot` | APPROVED | independent durable-order cold graph snapshot |
| AX-NAV-007 | `destroyNavigationQuery` | APPROVED | idempotent complete query snapshot/scratch release |
| AX-NAV-008 | `destroyNavigationMesh` | APPROVED | idempotent complete compiled graph/identity release |
| AX-NAV-009 | `createNavigationWorld` | APPROVED | independent canonical mesh ownership and generation-zero publication |
| AX-NAV-010 | `publishNavigationWorldMesh` | APPROVED | clone-first stale-fenced pointer swap; displaced ownership release after publication |
| AX-NAV-011 | `createNavigationWorldQuery` | APPROVED | generation-captured independent query snapshot without mesh escape |
| AX-NAV-012 | `readNavigationWorldSnapshot` | APPROVED | frozen scalar current-authority projection |
| AX-NAV-013 | `destroyNavigationWorld` | APPROVED | idempotent current-mesh release while returned queries survive |
| AX-NAV-014 | `createAuthoredNavigationGrid` | APPROVED | deterministic bounded occupancy to stable bidirectional navigation mesh |
| AX-NAV-015 | `createCostedNavigationGrid` | APPROVED | deterministic bounded costed grid and explicit one/bidirectional off-mesh link compilation |
| AX-APP-230 | `initializeNavigationGridUi` | APPROVED | native World-layer occupancy authoring with candidate-first mesh preview replacement |
| AX-APP-231 | `destroyNavigationGridUi` | APPROVED | exact listener and owned navigation-preview teardown |
| AX-APP-099 | `createGameAiCoordinator` | APPROVED | failure-complete Guard HSM, perception, immutable waypoint world/query and scratch ownership |
| AX-APP-100 | `advanceGameAiCoordinator` | APPROVED | strict tick typed events, bounded AI/perception service and exact patrol A* coordination |
| AX-APP-101 | `readGameAiCoordinatorSnapshot` | APPROVED | independent state/patrol/perception/tick/generation/byte projection without facade escape |
| AX-APP-102 | `destroyGameAiCoordinator` | APPROVED | idempotent dependency-ordered complete subsystem release |
| AX-APP-103 | `initializeGameAiUi` | APPROVED | accessible Guard event/patrol controls, error containment and publication-last listeners |
| AX-APP-104 | `refreshGameAiUi` | APPROVED | exact independent AI coordinator projection to state/status controls |
| AX-APP-105 | `destroyGameAiUi` | APPROVED | idempotent complete listener/DOM/coordinator release |
| AX-APP-106 | `resetGameAiCoordinatorProject` | APPROVED | candidate-first subsystem ownership transfer and displaced New/Open authority teardown |

### Milestone 27 deterministic physics sphere/plane authority

| ID | Function | Status | Evidence summary |
|---|---|---|---|
| AX-PHY-001 | `createPhysicsShapeCatalog` | APPROVED | immutable canonical sphere/plane authority, hostile exact-record validation and exact byte ownership |
| AX-PHY-002 | `createPhysicsWorld` | APPROVED | bounded independent typed world/scratch ownership through 2,048 bodies and 96 MiB ceiling |
| AX-PHY-003 | `allocatePhysicsBody` | APPROVED | durable uniqueness, static-plane constraints and generation-safe handle publication |
| AX-PHY-004 | `releasePhysicsBody` | APPROVED | stale-handle invalidation, exact identity-byte reclamation and generation retirement |
| AX-PHY-005 | `applyPhysicsBodyImpulse` | APPROVED | finite bounded dynamic-only impulse, sensor rejection and atomic wake publication |
| AX-PHY-006 | `setPhysicsKinematicVelocity` | APPROVED | bounded kinematic-only velocity publication without pose mutation |
| AX-PHY-007 | `teleportPhysicsBody` | APPROVED | finite atomic pose publication, optional velocity clearing and contact invalidation |
| AX-PHY-008 | `stepPhysicsWorld` | APPROVED | fixed 60 Hz canonical contacts, sequential impulses, plane CCD, rollback and zero typed hot construction |
| AX-PHY-009 | `readPhysicsWorldSnapshot` | APPROVED | independent frozen durable-order cold debugger projection |
| AX-PHY-010 | `raycastPhysicsWorld` | APPROVED | normalized exact sphere/translated-plane nearest hit with durable tie break and caller output |
| AX-PHY-011 | `overlapPhysicsSphere` | APPROVED | exact sphere/translated-plane count with bounded durable-order caller output |
| AX-PHY-012 | `shiftPhysicsOrigin` | APPROVED | validated uniform authority shift preserving translated-plane geometry |
| AX-PHY-013 | `destroyPhysicsWorld` | APPROVED | idempotent complete typed/identity/catalog-snapshot release |
| AX-PHY-014 | `destroyPhysicsShapeCatalog` | APPROVED | idempotent complete immutable shape authority release |
| AX-APP-107 | `createGamePhysicsCoordinator` | APPROVED | failure-complete catalog/world/ground/sphere sandbox ownership |
| AX-APP-108 | `advanceGamePhysicsCoordinator` | APPROVED | bounded step/impulse/reset action adapter and exact next-tick publication |
| AX-APP-109 | `readGamePhysicsCoordinatorSnapshot` | APPROVED | independent cold sphere/contact/hash/byte projection |
| AX-APP-110 | `resetGamePhysicsCoordinatorProject` | APPROVED | candidate-first New/Open authority swap and displaced dependency teardown |
| AX-APP-111 | `destroyGamePhysicsCoordinator` | APPROVED | idempotent world-before-catalog release |
| AX-APP-112 | `initializeGamePhysicsUi` | APPROVED | accessible native sandbox controls, contained callbacks and publication-last listeners |
| AX-APP-113 | `refreshGamePhysicsUi` | APPROVED | exact independent coordinator projection without authority mutation |
| AX-APP-114 | `destroyGamePhysicsUi` | APPROVED | idempotent complete listener/DOM/coordinator release |
| AX-PHY-015 | `testSphereSphereContact` | APPROVED | analytic symmetry/touch corpus, failure atomicity and allocation-free caller output |
| AX-PHY-016 | `testSphereCapsuleContact` | APPROVED | exact clamped segment distance against sampled oracle and point-degenerate axis |
| AX-PHY-017 | `testSphereAabbContact` | APPROVED | exact outside/inside-face separation with canonical ties and caller output |
| AX-PHY-018 | `testAabbContact` | APPROVED | exact separation/overlap axis with touching policy and canonical normal |
| AX-PHY-019 | `testCapsuleCapsuleContact` | APPROVED | exact segment-pair solution, reversal corpus and zero typed warm construction |
| AX-PHY-020 | `createPhysicsManifoldPool` | APPROVED | bounded typed four-point ownership and maximum-capacity byte evidence |
| AX-PHY-021 | `allocatePhysicsManifold` | APPROVED | durable pair identity and generation-safe handle publication |
| AX-PHY-022 | `updatePhysicsManifold` | APPROVED | caller-buffer canonical selection, warm matching, rollback and browser fast path |
| AX-PHY-023 | `setPhysicsManifoldImpulse` | APPROVED | bounded atomic normal/tangent solver publication |
| AX-PHY-024 | `clearPhysicsManifold` | APPROVED | exact teleport/contact-loss point and impulse clearing |
| AX-PHY-025 | `releasePhysicsManifold` | APPROVED | byte reclamation, stale invalidation and generation retirement |
| AX-PHY-026 | `readPhysicsManifoldSnapshot` | APPROVED | independent deeply frozen cold feature/impulse projection |
| AX-PHY-027 | `destroyPhysicsManifoldPool` | APPROVED | idempotent complete typed and identity release |
| AX-PHY-028 | `createStaticTriangleCollision` | APPROVED | immutable copied geometry, deterministic feature identity and bounded median BVH |
| AX-PHY-029 | `queryStaticTriangleSphere` | APPROVED | caller-owned exact closest-point query with bounded traversal and zero typed hot construction |
| AX-PHY-030 | `readStaticTriangleCollisionSnapshot` | APPROVED | frozen scalar counts, byte ownership and deterministic geometry hash |
| AX-PHY-031 | `destroyStaticTriangleCollision` | APPROVED | authentic idempotent complete geometry and acceleration release |
| AX-PHY-032 | `createHeightfieldTriangleCollision` | APPROVED | bounded canonical shared-border grid with alternating diagonals |
| AX-PHY-033 | `testPhysicsSphereObb` | APPROVED | quaternion-local closed-form sphere/box separation, normal and zero-allocation browser path |
| AX-PHY-034 | `testPhysicsCapsuleAabb` | APPROVED | exact piecewise-quadratic segment/box exterior distance, intersection policy and zero-construction browser path |
| AX-PHY-035 | `testPhysicsObbObb` | APPROVED | full 15-axis quaternion OBB SAT with caller scratch, canonical maximum gap and browser evidence |
| AX-PHY-036 | `createPhysicsConvexWorkspace` | APPROVED | bounded 376-byte typed simplex and witness scratch ownership |
| AX-PHY-037 | `testPhysicsConvexDistance` | APPROVED | support-mapped distance with exact simplex regions, witnesses, progress/duplicate fences and browser evidence |
| AX-PHY-038 | `destroyPhysicsConvexWorkspace` | APPROVED | authentic idempotent complete scratch release |
| AX-PHY-039 | `createPhysicsJointWorld` | APPROVED | bounded generation-safe XPBD joint and atomic staging ownership |
| AX-PHY-040 | `allocatePhysicsDistanceJoint` | APPROVED | durable distance-constraint definition and handle publication |
| AX-PHY-041 | `releasePhysicsDistanceJoint` | APPROVED | stale-safe lambda/identity reclamation and generation retirement |
| AX-PHY-042 | `solvePhysicsDistanceJoints` | APPROVED | durable-order staged XPBD solve with force/correction bounds and browser evidence |
| AX-PHY-043 | `readPhysicsJointWorldSnapshot` | APPROVED | independent durable-order joint and lambda projection |
| AX-PHY-044 | `clearPhysicsJointLambdas` | APPROVED | discontinuity-safe retained-lambda invalidation |
| AX-PHY-045 | `destroyPhysicsJointWorld` | APPROVED | authentic idempotent complete typed/reference release |
| AX-PHY-046 | `createPhysicsCharacterController` | APPROVED | upright-capsule configuration and 56-byte analytic scratch ownership |
| AX-PHY-047 | `movePhysicsCharacterController` | APPROVED | conservative sweep, depenetration, slide, step and adhesion with browser evidence |
| AX-PHY-048 | `teleportPhysicsCharacterController` | APPROVED | penetration-fenced discontinuous position publication |
| AX-PHY-049 | `resetPhysicsCharacterController` | APPROVED | exact initial-state restoration and contact invalidation |
| AX-PHY-050 | `readPhysicsCharacterControllerSnapshot` | APPROVED | frozen scalar configuration/state projection |
| AX-PHY-051 | `destroyPhysicsCharacterController` | APPROVED | authentic idempotent scratch release |
| AX-PHY-052 | `resolvePhysicsBodyHandle` | APPROVED | allocation-free durable ID to current generation-handle resolution with stale release evidence |
| AX-PHY-053 | `createPhysicsReplayTrace` | APPROVED | bounded fixed-column semantic command ownership |
| AX-PHY-054 | `appendPhysicsReplayCommand` | APPROVED | closed-union monotonic tick command publication |
| AX-PHY-055 | `encodePhysicsReplayTrace` | APPROVED | canonical fixed-width AXPR1 bytes and checksum |
| AX-PHY-056 | `decodePhysicsReplayTrace` | APPROVED | exact header/length/padding/checksum/semantic validation |
| AX-PHY-057 | `replayPhysicsTrace` | APPROVED | durable-ID execution and per-step hash fence with 600-tick browser evidence |
| AX-PHY-058 | `readPhysicsReplaySnapshot` | APPROVED | frozen independent canonical command projection |
| AX-PHY-059 | `clearPhysicsReplayTrace` | APPROVED | exact recorded-prefix erasure |
| AX-PHY-060 | `destroyPhysicsReplayTrace` | APPROVED | authentic idempotent complete column release |
| AX-PHY-061 | `createPhysicsSceneBinding` | APPROVED | exact indexed one-to-one scene/body identity and complete typed staging ownership |
| AX-PHY-062 | `bindPhysicsSceneEntity` | APPROVED | duplicate-safe durable pair publication with cached generation-safe body handle |
| AX-PHY-063 | `unbindPhysicsSceneEntity` | APPROVED | exact indexed pair reclamation and repeated-absence evidence |
| AX-PHY-064 | `stagePhysicsKinematicTransforms` | APPROVED | failure-atomic pre-step validation/publication with no warm typed construction |
| AX-PHY-065 | `writePhysicsDynamicTransforms` | APPROVED | failure-atomic post-step dynamic publication with 1,024-body browser evidence |
| AX-PHY-066 | `readPhysicsSceneBindingSnapshot` | APPROVED | independent frozen durable-order mapping projection |
| AX-PHY-067 | `destroyPhysicsSceneBinding` | APPROVED | authentic idempotent complete array/map release |
| AX-PHY-068 | `readPhysicsBodyState` | APPROVED | allocation-free type/position/velocity projection with stale/output validation |
| AX-PHY-069 | `createRotationalBody` | APPROVED | normalized quaternion, angular velocity, diagonal inertia and bounded sleep ownership |
| AX-PHY-070 | `applyRotationalBodyTorque` | APPROVED | atomic bounded local-axis torque accumulation and wake publication |
| AX-PHY-071 | `stepRotationalBody` | APPROVED | deterministic fixed-step torque, damping, quaternion and one-shot settle integration |
| AX-PHY-072 | `readRotationalBodySnapshot` | APPROVED | independent immutable finite orientation, velocity and lifecycle projection |
| AX-PHY-073 | `destroyRotationalBody` | APPROVED | authentic idempotent retained scalar release |
| AX-PHY-074 | `createPhysicsEventStream` | APPROVED | bounded canonical contact and body-sleep transition ownership |
| AX-PHY-075 | `updatePhysicsEventStream` | APPROVED | failure-atomic unordered observation to deterministic transition publication |
| AX-PHY-076 | `readPhysicsEvents` | APPROVED | independent immutable current-tick event projection |
| AX-PHY-077 | `readPhysicsEventStreamSnapshot` | APPROVED | immutable counts, lifecycle and fixed-storage diagnostic projection |
| AX-PHY-078 | `destroyPhysicsEventStream` | APPROVED | authentic idempotent contact, sleep and event release |
| AX-PHY-079 | `publishCompoundContactObservations` | APPROVED | bounded exact sphere/oriented-box compound overlap publication without impulse claim |
| AX-PHY-080 | `generateCompoundChildContact` | APPROVED | analytic sphere and full 15-axis OBB stable manifold candidate generation |
| AX-PHY-081 | `applyRotationalBodyAngularImpulse` | APPROVED | atomic diagonal-inertia angular impulse and wake publication |
| AX-PHY-082 | `writeRotationalBodyInverseInertiaWorld` | APPROVED | allocation-free quaternion-rotated inverse-inertia matrix publication |
| AX-PHY-083 | `solveRotationalContactImpulse` | APPROVED | deterministic angular effective-mass normal, restitution, friction and penetration-bias solve |
| AX-PHY-084 | `solveAccumulatedContact` | APPROVED | feature-keyed warm-started accumulated normal and Coulomb impulse solve |
| AX-PHY-094 | `createAccumulatedContactCoordinator` | APPROVED | bounded persistent accumulated contact-cache ownership |
| AX-PHY-095 | `destroyAccumulatedContactCoordinator` | APPROVED | idempotent accumulated contact-cache release |
| AX-PHY-096 | `createCompoundRigidSimulation` | APPROVED | bounded stable-ID COM/compound binding and cache ownership |
| AX-PHY-097 | `stepCompoundRigidSimulation` | APPROVED | deterministic manifold, accumulated solve, integration and event publication step |
| AX-PHY-098 | `destroyCompoundRigidSimulation` | APPROVED | idempotent cache and optionally transferred COM-body release |
| AX-PHY-085 | `createRigidComBody` | APPROVED | bounded copied center-of-mass and transferred-or-borrowed rotation ownership |
| AX-PHY-086 | `applyRigidComImpulse` | APPROVED | atomic inverse-mass world linear impulse publication |
| AX-PHY-087 | `stepRigidComBody` | APPROVED | deterministic 60 Hz position and orientation integration |
| AX-PHY-088 | `readRigidComBodySnapshot` | APPROVED | independent immutable combined linear and rotational state projection |
| AX-PHY-089 | `destroyRigidComBody` | APPROVED | idempotent COM release with declared rotational transfer policy |
| AX-PHY-090 | `writeRigidComBodyState` | APPROVED | allocation-free caller-owned COM position and velocity copy |
| AX-PHY-091 | `setRigidComBodyLinearVelocity` | APPROVED | atomic copied finite linear velocity replacement |
| AX-PHY-092 | `resolveRigidComBodyRotation` | APPROVED | authenticated borrowed rotational owner resolution |
| AX-PHY-093 | `applyRigidComPointImpulse` | APPROVED | atomic world point impulse publication to linear and local rotational authority |
| AX-RUL-001 | `createTenPinScoringRuleAsset` | APPROVED | immutable ordinary-content standard ten-pin scoring rule asset |
| AX-RUL-002 | `scoreTenPinGame` | APPROVED | complete legal frame, strike, spare and tenth-bonus deterministic scoring |
| AX-DMO-001 | `composeRpgProjectTemplate` | APPROVED | ordinary ready RPG content plus generic narrative asset composition |
| AX-DMO-002 | `composeBowlingProjectTemplate` | APPROVED | ordinary ready bowling content plus physics-authority and scoring asset composition |
| AX-DMO-003 | `assessAuthoredProjectConformance` | APPROVED | machine-readable ordinary-template workflow counts and exact active capability blockers |
| AX-DAT-024 | `createEquipmentLoadout` | APPROVED | bounded slot, allowed-item and symmetric-conflict ownership |
| AX-DAT-025 | `setEquipmentSlot` | APPROVED | inventory-gated atomic equip, clear and conflicting-slot publication |
| AX-DAT-026 | `readEquipmentLoadoutSnapshot` | APPROVED | independent immutable canonical slot projection |
| AX-DAT-027 | `destroyEquipmentLoadout` | APPROVED | idempotent equipped-reference release |
| AX-AGR-001 | `compileAnimationStateGraph` | APPROVED | versioned durable-clip state and deterministic priority-transition compilation |
| AX-AGR-002 | `createAnimationStateRuntime` | APPROVED | copied parameter and initial-state runtime ownership |
| AX-AGR-003 | `setAnimationStateParameter` | APPROVED | typed finite declared-parameter publication |
| AX-AGR-004 | `evaluateAnimationState` | APPROVED | deterministic highest-priority transition and blend receipt publication |
| AX-AGR-005 | `readAnimationStateSnapshot` | APPROVED | independent immutable state, parameter and generation projection |
| AX-AGR-006 | `destroyAnimationStateRuntime` | APPROVED | idempotent runtime parameter release |
| AX-AGR-007 | `bridgeAnimationStateToClipPlayer` | APPROVED | failure-atomic durable clip resolution and changed-state cross-fade request |
| AX-AGR-008 | `encodeAnimationStateGraph` | APPROVED | bounded canonical versioned graph UTF-8 persistence |
| AX-AGR-009 | `decodeAnimationStateGraph` | APPROVED | fatal UTF-8, canonical and compile-validated graph restoration |
| AX-AGU-001 | `initializeAnimationStateGraphUi` | APPROVED | candidate-first canonical list editor and asynchronous publisher ownership |
| AX-AGU-002 | `replaceAnimationStateGraphUiDraft` | APPROVED | validated canonical external draft replacement |
| AX-AGU-003 | `destroyAnimationStateGraphUi` | APPROVED | idempotent graph editor listener and publisher release |
| AX-PRJ-064 | `commitWorkspaceAnimationStateGraph` | APPROVED | journaled failure-atomic canonical animation graph gameplay-entry replacement |
| AX-PRJ-065 | `copyWorkspaceAnimationStateGraph` | APPROVED | canonical compile-validated graph copy after save/open restoration |
| AX-RND-001 | `compileRoundSessionFlowAsset` | APPROVED | bounded generic rounds, attempts, thresholds and outcome asset validation |
| AX-RND-002 | `createRoundSessionFlowRuntime` | APPROVED | copied deterministic session progress ownership |
| AX-RND-003 | `advanceRoundSessionFlow` | APPROVED | score/objective-driven deterministic attempt, round and outcome transition |
| AX-RND-004 | `readRoundSessionFlowSnapshot` | APPROVED | independent immutable progress and generation projection |
| AX-RND-005 | `destroyRoundSessionFlowRuntime` | APPROVED | idempotent session authority closure |
| AX-EQU-001 | `initializeEquipmentInspectorUi` | APPROVED | positive-inventory filtered generic slot Inspector ownership |
| AX-EQU-002 | `refreshEquipmentInspectorUi` | APPROVED | authoritative inventory/loadout option and selection refresh |
| AX-EQU-003 | `destroyEquipmentInspectorUi` | APPROVED | idempotent select listener/provider/publisher release |
| AX-FLW-007 | `createGameFlowInbox` | APPROVED | bounded ending/scene intent ownership with exact close semantics |
| AX-FLW-008 | `stageGameFlowIntents` | APPROVED | failure-atomic copied batch staging with maximum queue evidence |
| AX-FLW-009 | `activateNextGameFlowIntent` | APPROVED | ordered event consumption and single blocking activation |
| AX-FLW-010 | `decideGameFlowIntent` | APPROVED | generation-fenced independent ending/scene decision receipts |
| AX-FLW-011 | `readGameFlowInboxSnapshot` | APPROVED | deeply frozen independent queue projection |
| AX-FLW-012 | `resetGameFlowInbox` | APPROVED | exact authority reset with generation fence |
| AX-FLW-013 | `destroyGameFlowInbox` | APPROVED | authentic idempotent complete release |
| AX-APP-115 | `initializeGameFlowUi` | APPROVED | native-modal ending presentation with publication-last listeners and focus evidence |
| AX-APP-116 | `refreshGameFlowUi` | APPROVED | ordered event consumption and single blocking presentation projection |
| AX-APP-117 | `destroyGameFlowUi` | APPROVED | idempotent listener, async, dialog, DOM and inbox-reference release |
| AX-FLW-014 | `createGameFlowRouteCatalog` | APPROVED | immutable authored route ownership with 4,096-route browser evidence |
| AX-FLW-015 | `resolveGameFlowRoute` | APPROVED | exact kind-fenced intent-to-route resolution and independent output |
| AX-FLW-016 | `readGameFlowRouteCatalogSnapshot` | APPROVED | deeply frozen independent durable-order route projection |
| AX-FLW-017 | `destroyGameFlowRouteCatalog` | APPROVED | authentic idempotent complete route/index release |
| AX-FLW-018 | `commitSceneFlowFlags` | APPROVED | candidate-first generation-fenced same-scene global-flag publication with stale/duplicate evidence |
| AX-TER-001 | `createTerrainWorld` | APPROVED | bounded typed deterministic terrain ownership with enforced 256 MiB ceiling |
| AX-TER-002 | `allocateTerrainChunk` | APPROVED | candidate-first resident generation with exact shared borders/corners |
| AX-TER-003 | `releaseTerrainChunk` | APPROVED | generation-safe resident release retaining persistent residual edits |
| AX-TER-004 | `applyTerrainEdits` | APPROVED | failure-atomic order-invariant sparse global edit publication |
| AX-TER-005 | `sampleTerrainHeight` | APPROVED | exact allocation-free resident/absent canonical sampling |
| AX-TER-006 | `writeTerrainChunkHeights` | APPROVED | allocation-free caller-owned complete grid publication |
| AX-TER-007 | `readTerrainWorldSnapshot` | APPROVED | independent frozen durable-order terrain/edit projection |
| AX-TER-008 | `destroyTerrainWorld` | APPROVED | authentic idempotent complete typed terrain release |
| AX-TER-009 | `createTerrainChunkScene` | APPROVED | watertight procedural-surface terrain render product with Uint16/32 and immutable sRGB upload |
| AX-TER-010 | `destroyTerrainChunkScene` | APPROVED | authentic idempotent complete render-product release |
| AX-TER-011 | `createTerrainChunkCollision` | APPROVED | exact independently owned render-matching alternating heightfield BVH |
| AX-APP-118 | `initializeOutdoorTerrainIntegration` | APPROVED | bounded default terrain editor ownership with publication-last native listeners |
| AX-APP-119 | `previewOutdoorTerrain` | APPROVED | candidate render publication with concurrency, supersession, cleanup and browser evidence |
| AX-APP-120 | `editOutdoorTerrain` | APPROVED | exact center residual edit and rebuilt preview publication |
| AX-APP-121 | `resetOutdoorTerrain` | APPROVED | candidate-first complete terrain reset with pending invalidation |
| AX-APP-122 | `destroyOutdoorTerrainIntegration` | APPROVED | authentic idempotent async/listener/world teardown |
| AX-TER-012 | `createTerrainLodSelector` | APPROVED | bounded typed error-driven streaming ownership below 2 MiB |
| AX-TER-013 | `updateTerrainLodBlocks` | APPROVED | failure-atomic distinct block measurement publication |
| AX-TER-014 | `writeActiveTerrainLodBlocks` | APPROVED | ordered hysteretic selection with zero warm typed construction |
| AX-TER-015 | `readTerrainLodSnapshot` | APPROVED | independent frozen cold active-block projection |
| AX-TER-016 | `destroyTerrainLodSelector` | APPROVED | authentic idempotent complete typed streaming release |
| AX-TER-017 | `createTerrainSurfaceMap` | APPROVED | independent deterministic seam-safe procedural RGBA8 ownership |
| AX-TER-018 | `writeTerrainSurfacePixels` | APPROVED | exact complete caller-buffer pixel publication |
| AX-TER-019 | `readTerrainSurfaceSnapshot` | APPROVED | pixel-private frozen provenance and content-hash projection |
| AX-TER-020 | `destroyTerrainSurfaceMap` | APPROVED | authentic idempotent complete pixel release |
| AX-PAR-001 | `createCosmeticParticleField` | APPROVED | bounded stateless cell identity ownership for four cosmetic weather kinds |
| AX-PAR-002 | `setCosmeticParticleWind` | APPROVED | atomic bounded two-component wind publication |
| AX-PAR-003 | `writeCosmeticParticleInstances` | APPROVED | deterministic fixed-tick complete instance reconstruction with no warm typed construction |
| AX-PAR-004 | `hashCosmeticParticleInstances` | APPROVED | allocation-free quantized reconstruction/context diagnostic hash |
| AX-PAR-005 | `readCosmeticParticleFieldSnapshot` | APPROVED | independent frozen field configuration projection |
| AX-PAR-006 | `destroyCosmeticParticleField` | APPROVED | authentic idempotent complete cell/scratch release |
| AX-GPU-031 | `createCosmeticParticleRenderer` | APPROVED | fixed point-sprite program and bounded dynamic GPU instance ownership |
| AX-GPU-032 | `drawCosmeticParticleInstances` | APPROVED | validated active-prefix upload and one alpha-blended POINTS submission |
| AX-GPU-033 | `destroyCosmeticParticleRenderer` | APPROVED | idempotent VAO/buffer/program deletion |
| AX-GPU-034 | `probeHdrFramebuffer` | APPROVED | live failure-complete RGBA16F framebuffer support probe |
| AX-GPU-035 | `createHdrPostTarget` | APPROVED | failure-complete RGBA16F/depth/fullscreen post ownership |
| AX-GPU-036 | `bindHdrPostTarget` | APPROVED | validated scene-linear target bind, viewport and caller-owned clear color |
| AX-GPU-037 | `resolveHdrPostTarget` | APPROVED | one-draw exposure/Reinhard/sRGB default-framebuffer resolve |
| AX-GPU-038 | `destroyHdrPostTarget` | APPROVED | idempotent complete HDR target/program/VAO release |
| AX-GPU-039 | `createDirectionalShadowTarget` | APPROVED | failure-complete DEPTH24 comparison target and skinned depth program |
| AX-GPU-040 | `writeDirectionalShadowMatrix` | APPROVED | deterministic texel-stabilized orthographic sun matrix publication |
| AX-GPU-041 | `beginDirectionalShadowPass` | APPROVED | validated depth-only viewport/clear/bias state publication |
| AX-GPU-042 | `drawDirectionalShadowCaster` | APPROVED | allocation-free rigid/skinned indexed depth submission |
| AX-GPU-043 | `endDirectionalShadowPass` | APPROVED | deterministic color-pass framebuffer/cull/bias restoration |
| AX-GPU-044 | `destroyDirectionalShadowTarget` | APPROVED | idempotent complete depth/program/framebuffer release |
| AX-APP-123 | `setSceneCosmeticParticleField` | APPROVED | candidate-first transferred field/CPU/GPU replacement and exact displaced teardown |
| AX-APP-124 | `readSceneCosmeticParticleSnapshot` | APPROVED | private-instance-free CPU/GPU/tick ownership projection |
| AX-ENV-001 | `createEnvironmentAtlas` | APPROVED | bounded five-channel sparse typed tile ownership below 48 MiB |
| AX-ENV-002 | `allocateEnvironmentTile` | APPROVED | duplicate-safe generation tile publication at full world coordinates |
| AX-ENV-003 | `releaseEnvironmentTile` | APPROVED | stale-safe complete five-channel zero and generation retirement |
| AX-ENV-004 | `applyEnvironmentCommands` | APPROVED | failure-atomic clamped multi-channel transaction publication |
| AX-ENV-005 | `writeEnvironmentSample` | APPROVED | allocation-free caller-buffer five-channel sampling |
| AX-ENV-006 | `readEnvironmentAtlasSnapshot` | APPROVED | independent frozen durable tile projection |
| AX-ENV-007 | `destroyEnvironmentAtlas` | APPROVED | authentic idempotent complete typed atlas release |
| AX-ENV-008 | `compileEnvironmentProfile` | APPROVED | immutable validated sky/weather/simulation authoring profile ownership |
| AX-ENV-009 | `resolveEnvironmentTier` | APPROVED | deterministic safe/balanced/showcase environment budgets with reduced-motion policy |
| AX-ENV-010 | `copyEnvironmentProfileDefinition` | APPROVED | independent deeply frozen authored environment snapshot |
| AX-ENV-011 | `destroyEnvironmentProfile` | APPROVED | exact environment definition release and owner closure |
| AX-ENV-012 | `encodeEnvironmentProfileDefinition` | APPROVED | canonical versioned UTF-8 authored environment persistence |
| AX-ENV-013 | `decodeEnvironmentProfileDefinition` | APPROVED | strict canonical environment decode with candidate compilation validation |
| AX-WAT-007 | `setShallowWaterActivity` | APPROVED | idempotent normalized absolute water-volume target publication |
| AX-SND-007 | `setSandActivity` | APPROVED | idempotent normalized absolute sand-volume target publication |
| AX-WAT-001 | `createShallowWaterTile` | APPROVED | bounded 16×16 binary64 depth/delta ownership |
| AX-WAT-002 | `addShallowWater` | APPROVED | maximum-fenced atomic source publication |
| AX-WAT-003 | `stepShallowWater` | APPROVED | paired closed-boundary conservative flux publication |
| AX-WAT-004 | `writeShallowWaterDepths` | APPROVED | allocation-free exact complete caller-buffer depth copy |
| AX-WAT-005 | `readShallowWaterSnapshot` | APPROVED | independent mass/source/maximum/byte diagnostic projection |
| AX-WAT-006 | `destroyShallowWaterTile` | APPROVED | authentic idempotent complete depth/scratch release |
| AX-SND-001 | `createSandHeightfield` | APPROVED | bounded 16×16 binary64 pile/delta ownership |
| AX-SND-002 | `addSandHeight` | APPROVED | maximum-fenced atomic sand source publication |
| AX-SND-003 | `relaxSandHeightfield` | APPROVED | paired angle-of-repose conservative iteration publication |
| AX-SND-004 | `writeSandHeights` | APPROVED | allocation-free exact complete caller-buffer height copy |
| AX-SND-005 | `readSandHeightfieldSnapshot` | APPROVED | independent mass/source/slope/byte diagnostic projection |
| AX-SND-006 | `destroySandHeightfield` | APPROVED | authentic idempotent complete pile/scratch release |
| AX-GRS-001 | `createGrassPopulation` | APPROVED | bounded 500,000-blade stateless identity with four-float ownership |
| AX-GRS-002 | `setGrassResponse` | APPROVED | atomic bounded wind and disturbance publication |
| AX-GRS-003 | `writeGrassInstances` | APPROVED | deterministic stable LOD reconstruction with coverage-scaled streak size |
| AX-GRS-004 | `hashGrassInstances` | APPROVED | allocation-free quantized reconstruction/context diagnostic hash |
| AX-GRS-005 | `readGrassPopulationSnapshot` | APPROVED | independent frozen definition, response, count and byte projection |
| AX-GRS-006 | `destroyGrassPopulation` | APPROVED | authentic idempotent scratch release |
| AX-QLT-001 | `createVisualQualityGovernor` | APPROVED | fixed 12-sample bounded presentation-only authority |
| AX-QLT-002 | `updateVisualQualityGovernor` | APPROVED | failure-atomic hysteretic timing/memory/overflow observation publication |
| AX-QLT-003 | `setVisualQualityTier` | APPROVED | atomic user ceiling and reduced-motion policy publication |
| AX-QLT-004 | `writeVisualQualityProfile` | APPROVED | allocation-free ten-knob Safe/Balanced/Showcase profile publication |
| AX-QLT-005 | `readVisualQualitySnapshot` | APPROVED | independent frozen timing/streak/tier diagnostic projection |
| AX-QLT-006 | `destroyVisualQualityGovernor` | APPROVED | authentic idempotent observation-ring release |
| AX-FRG-001 | `compileTransientFramePlan` | APPROVED | deterministic compatible non-overlap alias compilation below one GiB |
| AX-FRG-002 | `writeTransientFrameSlots` | APPROVED | allocation-free exact caller slot-rank publication |
| AX-FRG-003 | `validateTransientFramePlan` | APPROVED | independent exhaustive alias compatibility/lifetime verification |
| AX-FRG-004 | `readTransientFramePlanSnapshot` | APPROVED | frozen standalone/aliased/saved byte diagnostic projection |
| AX-FRG-005 | `destroyTransientFramePlan` | APPROVED | authentic idempotent typed-plan release |
| AX-SHD-001 | `createShadowCascadeScheduler` | APPROVED | bounded one-to-four-cascade age/error authority |
| AX-SHD-002 | `scheduleShadowCascadeUpdates` | APPROVED | failure-atomic mandatory-near threshold/age scheduling |
| AX-SHD-003 | `resetShadowCascadeScheduler` | APPROVED | camera-cut/context-recovery mandatory-service reset |
| AX-SHD-004 | `readShadowCascadeSnapshot` | APPROVED | frozen update/latency/error/byte diagnostic projection |
| AX-SHD-005 | `destroyShadowCascadeScheduler` | APPROVED | authentic idempotent typed scheduling release |
| AX-APP-125 | `setScenePresentationScale` | APPROVED | bounded 0.125-quantized next-frame presentation scale publication |
| AX-APP-126 | `setSceneExposure` | APPROVED | bounded f32 scene-linear exposure publication before tone mapping |
| AX-APP-127 | `setSceneAmbientHemisphere` | APPROVED | atomic bounded scene-linear sky/ground irradiance publication |
| AX-APP-128 | `setSceneDistanceFog` | APPROVED | atomic bounded scene-linear exponential distance-fog publication |
| AX-DSP-001 | `toneMapReinhard` | APPROVED | monotonic bounded scene-linear exposure/tone reference |
| AX-DSP-002 | `encodeLinearSrgb` | APPROVED | exact piecewise final display-transfer reference |
| AX-DSP-003 | `writeDisplayColor` | APPROVED | failure-atomic allocation-free RGB display publication |
| AX-AUD-001 | `createAudioGraph` | APPROVED | failure-atomic seven-bus graph and fixed-capacity physical-voice ownership |
| AX-AUD-002 | `resumeAudioGraph` | APPROVED | coalesced autoplay-safe suspended-context activation receipt |
| AX-AUD-003 | `setAudioBusGain` | APPROVED | atomic bounded linear gain/mute publication for seven declared buses |
| AX-AUD-004 | `decodeAudioAsset` | APPROVED | copied asynchronous decode with exact aggregate PCM budget publication |
| AX-AUD-005 | `releaseAudioAsset` | APPROVED | exact voice stop and decoded-reference/byte-ledger release |
| AX-AUD-006 | `playAudioVoice` | APPROVED | bounded deterministic protected-priority voice allocation and spatial submission |
| AX-AUD-007 | `stopAudioVoice` | APPROVED | generation-safe immediate or one-second-bounded fade stop |
| AX-AUD-008 | `setAudioListener` | APPROVED | failure-atomic normalized nondegenerate native listener publication |
| AX-AUD-009 | `readAudioSnapshot` | APPROVED | native-owner-free frozen buses/voices/assets/activation diagnostic projection |
| AX-AUD-010 | `destroyAudioGraph` | APPROVED | authentic idempotent complete voice/asset/node reference release |
| AX-AUD-011 | `registerAudioStream` | APPROVED | four-owner bounded music/ambience/dialogue media stream graph publication |
| AX-AUD-012 | `controlAudioStream` | APPROVED | generation-fenced play/pause/finite-seek control with contained native rejection |
| AX-AUD-013 | `releaseAudioStream` | APPROVED | exact pause/disconnect/reference release without revoking caller URL ownership |
| AX-AUD-014 | `createAudioClockMap` | APPROVED | fixed 16-pair binary64 simulation/audio observation authority |
| AX-AUD-015 | `addAudioClockSample` | APPROVED | bounded drift fit with 100-ms suspension/device epoch reset |
| AX-AUD-016 | `mapPerformanceToAudioTime` | APPROVED | read-only mapped scheduling time with current-audio floor |
| AX-AUD-017 | `readAudioClockSnapshot` | APPROVED | frozen sample/epoch/slope/residual/reset diagnostic projection |
| AX-AUD-018 | `destroyAudioClockMap` | APPROVED | authentic idempotent complete observation-ring release |
| AX-APP-129 | `initializeAudioUi` | APPROVED | activation-gated 32-voice/64-MiB graph, import, test playback and independent captions |
| AX-APP-130 | `destroyAudioUi` | APPROVED | authentic idempotent listener/timer/graph/context bridge teardown |
| AX-APP-142 | `initializeFrontendHub` | APPROVED | immediate accessible Hub actions with contained progressive AxiomTitle showcase ownership |
| AX-APP-143 | `destroyFrontendHub` | APPROVED | authentic idempotent Hub listener, renderer, decoded-image and presentation teardown |
| AX-APP-144 | `initializeWorkbenchRouter` | APPROVED | four-domain presentation-only router with exact ARIA selection and stable engine ownership |
| AX-APP-145 | `selectWorkbenchDomain` | APPROVED | atomic idempotent World/Assets/Game/Data route publication without renderer reload |
| AX-APP-146 | `destroyWorkbenchRouter` | APPROVED | authentic idempotent domain listener/reference teardown without child destruction |
| AX-LGT-001 | `writePointLightRig` | APPROVED | atomic fixed-three point-light packing with standard sRGB-to-linear conversion |
| AX-LGT-002 | `writeOrbitPointLightRig` | APPROVED | deterministic antipodal two-light warm/cyan orbit rig with a guaranteed camera-facing light |
| AX-LGT-003 | `compileSceneLightSet` | APPROVED | bounded immutable directional/point/spot/emissive/environment light authoring authority |
| AX-LGT-004 | `writeSceneLightDebugRecords` | APPROVED | caller-owned normalized light type/intensity/range/cone/shadow/budget diagnostics |
| AX-LGT-005 | `readSceneLightBudget` | APPROVED | immutable aggregate count/shadow/cost budget projection with over-budget state |
| AX-LGT-006 | `destroySceneLightSet` | APPROVED | exact compiled light record release and owner closure |
| AX-LGT-007 | `writeBoundedSceneLightBinding` | APPROVED | deterministic one-sun/three-point renderer adapter with placement validation and explicit drops |
| AX-LGT-008 | `copySceneLightDefinitions` | APPROVED | independently owned deeply frozen authored photometric light snapshot |
| AX-LGT-009 | `encodeSceneLightDefinitions` | APPROVED | canonical versioned UTF-8 scene-light persistence encoding |
| AX-LGT-010 | `decodeSceneLightDefinitions` | APPROVED | strict canonical decode with candidate light-set validation |
| AX-LGT-011 | `classifyLightOverlapCorpus` | APPROVED | measured GPU overlap gate for bounded-forward versus Forward+ research |
| AX-CAM-003 | `writeEnclosingWorldSphere` | APPROVED | deterministic double-precision union of bounded world-space spheres |
| AX-CAM-004 | `writePerspectiveSphereFit` | APPROVED | aspect-aware padded perspective fit with tight depth range |
| AX-CAM-005 | `sampleOrbitShowcaseTrack` | APPROVED | refresh-independent C1-periodic micro-orbit and dolly with reduced-motion freeze |
| AX-CAM-006 | `writeAuthoredCameraRig` | APPROVED | allocation-free attached/boom/overhead pose with caller-owned obstruction distance |
| AX-CAM-007 | `compileCameraShots` | APPROVED | bounded immutable shot/lens/transition/shake/rail authority |
| AX-CAM-008 | `sampleCameraShot` | APPROVED | stable rail, lens FOV and cut/linear/ease transition sampling |
| AX-CAM-009 | `copyCameraShotDefinitions` | APPROVED | independently owned deep-frozen camera shot snapshot |
| AX-CAM-010 | `destroyCameraShotAuthority` | APPROVED | idempotent retained shot/rail release |
| AX-CAM-011 | `sampleLayeredCameraShot` | APPROVED | deterministic crane/rail pose with bounded layered translation and rotation shake |
| AX-APP-232 | `initializeCameraRigUi` | APPROVED | visible authored rig compilation into fixed preview pose storage |
| AX-APP-233 | `destroyCameraRigUi` | APPROVED | exact camera-rig preview listener/storage teardown |
| AX-APP-147 | `setSceneViewportInteractionEnabled` | APPROVED | idempotent renderer-level camera input lock without pointer capture or wheel suppression |
| AX-APP-148 | `setScenePointLightRig` | APPROVED | atomic copy of fixed-three packed point-light authority into a live scene engine |
| AX-APP-149 | `setSceneCosmeticParticleTranslation` | APPROVED | allocation-free world translation for a complete cosmetic particle field |
| AX-APP-150 | `setSceneDirectionalLightIntensity` | APPROVED | bounded scalar directional illumination authority including exact zero |
| AX-APP-151 | `setSceneClearColor` | APPROVED | atomic linear framebuffer clear color ownership including opaque black |
| AX-APP-152 | `initializeWorldWorkspace` | APPROVED | strict four-document World presentation owner with canonical DOM ports |
| AX-APP-153 | `selectWorldWorkspaceDocument` | APPROVED | allocation-free Scene/Settings/Terrain/Generators routing and focus policy |
| AX-APP-154 | `destroyWorldWorkspace` | APPROVED | exact idempotent World presentation listener teardown |
| AX-WLD-001 | `createComponentSchemaRegistry` | APPROVED | bounded typed versioned schema ownership and contiguous version validation |
| AX-WLD-002 | `resolveComponentSchema` | APPROVED | deterministic isolated known-schema lookup |
| AX-WLD-003 | `validateSceneComponentRecord` | APPROVED | typed validation and lossless canonical unknown-component preservation |
| AX-WLD-004 | `destroyComponentSchemaRegistry` | APPROVED | exact idempotent schema ownership release |
| AX-WLD-005 | `validateWorldSceneDocument` | APPROVED | stable-ID component scene authority with hierarchy and sibling-order validation |
| AX-WLD-006 | `encodeWorldSceneDocument` | APPROVED | bounded canonical UTF-8 scene persistence |
| AX-WLD-007 | `decodeWorldSceneDocument` | APPROVED | canonical decode, schema validation and unknown-component preservation |
| AX-WLD-008 | `createWorldSceneSession` | APPROVED | validated scene authority plus bounded inverse-history ownership |
| AX-WLD-009 | `readWorldSceneSessionDocument` | APPROVED | immutable current scene authority read |
| AX-WLD-010 | `commitWorldComponentField` | APPROVED | revision-checked candidate-first typed component field transaction |
| AX-WLD-011 | `undoWorldSceneSession` | APPROVED | monotonic validated inverse-authority publication |
| AX-WLD-012 | `redoWorldSceneSession` | APPROVED | monotonic validated forward-authority publication |
| AX-WLD-013 | `destroyWorldSceneSession` | APPROVED | exact idempotent scene session/history release |
| AX-RDY-001 | `assessDemoProjectReadiness` | APPROVED | deterministic generic authored-project structural readiness report |
| AX-INP-019 | `compileAuthoredSemanticInputMap` | APPROVED | readable authored action-map compilation into the semantic resolver |
| AX-INP-020 | `encodeAuthoredSemanticInputMap` | APPROVED | validated canonical bounded UTF-8 input-map persistence |
| AX-INP-021 | `decodeAuthoredSemanticInputMap` | APPROVED | hostile-input bounded deeply frozen input-map restoration |
| AX-CMD-001 | `planUnitMoveCommand` | APPROVED | bounded deterministic multi-unit formation destination planning |
| AX-CMD-002 | `createUnitNavigationDispatch` | APPROVED | accepted formation plan to immutable per-unit arrival dispatch |
| AX-SEL-001 | `applyStableSceneSelectionHit` | APPROVED | transient source-node hit to bounded stable-ID selection adapter |
| AX-CBT-001 | `composeCombatHitEffects` | APPROVED | resolved hit and damageable state to generic damage/objective effects |
| AX-CBT-002 | `executeCombatHitEffects` | APPROVED | candidate-first health commit, authored event routing and HUD receipt |
| AX-CBT-003 | `createProjectileFlight` | APPROVED | bounded deterministic projectile flight ownership |
| AX-CBT-004 | `stepProjectileFlight` | APPROVED | swept hit, gravity, expiry and exact projectile receipt |
| AX-CBT-005 | `destroyProjectileFlight` | APPROVED | exact idempotent projectile release |
| AX-ECO-001 | `enqueueProductionJob` | APPROVED | atomic generic resource reservation and canonical production enqueue |
| AX-ECO-002 | `advanceProductionQueue` | APPROVED | budgeted deterministic due-job completion and deferral receipt |
| AX-FOG-001 | `projectFogVisibilityGrid` | APPROVED | persistent explored/current-visible bounded world-grid projection |
| AX-FOG-002 | `projectMinimapContacts` | APPROVED | fog-governed normalized stable-ID minimap contact projection |
| AX-RUN-001 | `advanceUnitNavigationDispatch` | APPROVED | bounded deterministic straight-segment locomotion consumption |
| AX-RUN-002 | `composeProductionSpawnBatch` | APPROVED | atomic completion-to-stable-entity spawn request composition |
| AX-RUN-003 | `projectRuntimeStatusValues` | APPROVED | immutable simulation-owner to minimal UI status projection |
| AX-APP-171 | `advanceGameplayRuntimeFrame` | APPROVED | generic production, locomotion, fog, spawn and UI frame orchestration |
| AX-APP-172 | `commitProductionSpawnsToWorld` | APPROVED | candidate-first spawn-batch publication into persistent World authority |
| AX-TPL-001 | `composeProjectTemplateCandidate` | APPROVED | generic readiness/capability validated UI-facing project template candidate |
| AX-TPL-002 | `materializeProjectTemplateWorld` | APPROVED | atomic ordinary template-manifest publication into persistent World authority |
| AX-TPL-003 | `materializeTemplateComponents` | APPROVED | real-factory component materialization with exact missing-type report |
| AX-TPL-004 | `createCoreRuntimeComponentFactories` | APPROVED | canonical generic controller/navigation/combat component factory catalog |
| AX-CTL-001 | `composeControllerIntent` | APPROVED | authored semantic values to camera-relative movement/look/action intent |
| AX-PLY-001 | `createPlayControllerOwner` | APPROVED | isolated semantic/physics controller runtime owner creation |
| AX-PLY-002 | `stepPlayControllerOwner` | APPROVED | deterministic semantic, camera and character active-play step |
| AX-PLY-003 | `readPlayControllerSnapshot` | APPROVED | immutable play controller position/camera/action snapshot |
| AX-PLY-004 | `destroyPlayControllerOwner` | APPROVED | exact owned-buffer release preserving borrowed runtime owners |
| AX-PLY-005 | `createComponentPlayOwner` | APPROVED | component-driven live semantic/camera/character Play ownership and capability report |
| AX-PLY-006 | `destroyComponentPlayOwner` | APPROVED | exact composed Play/resolver/controller teardown |
| AX-PLY-007 | `createNavigationPlayOwner` | APPROVED | component-authored bounded live navigation mesh/query and route proof |
| AX-PLY-008 | `destroyNavigationPlayOwner` | APPROVED | exact navigation query and mesh teardown |
| AX-PLY-009 | `createCombatPlayOwner` | APPROVED | multi-entity live weapon, damage, objective-signal and HUD health authority |
| AX-PLY-010 | `destroyCombatPlayOwner` | APPROVED | exact private combat data authority teardown |
| AX-PLY-011 | `createFlowPresentationPlayOwner` | APPROVED | live objective/ending/HUD authority and non-authoritative route diagnostic receipt |
| AX-PLY-012 | `destroyFlowPresentationPlayOwner` | APPROVED | exact trigger and presentation flow teardown |
| AX-WLD-038 | `materializeInteractiveOpenStates` | APPROVED | declared template open-state projection into validated World authority |
| AX-WLD-039 | `setInteractiveOpenState` | APPROVED | revision-checked reversible interactive open-state commit receipt |
| AX-PLY-013 | `createSceneTransitionPlayOwner` | APPROVED | authored-scene validated candidate-first World/renderer transition and identity receipt |
| AX-PLY-014 | `destroySceneTransitionPlayOwner` | APPROVED | exact transition catalogue teardown |
| AX-PLY-015 | `createStrategyEconomyVisibilityOwner` | APPROVED | retained resource/production and fog/minimap/HUD runtime authority |
| AX-PLY-016 | `destroyStrategyEconomyVisibilityOwner` | APPROVED | exact strategy economy/visibility owner closure |
| AX-PLY-017 | `createStrategyCommandPlayOwner` | APPROVED | live strategy camera/input/selection/ownership and formation dispatch authority |
| AX-PLY-018 | `destroyStrategyCommandPlayOwner` | APPROVED | exact strategy command owner closure |
| AX-PLY-019 | `createStrategyTickOwner` | APPROVED | lifecycle-owned bounded recurring strategy runtime frame scheduler |
| AX-PLY-020 | `stepStrategyTickOwner` | APPROVED | deterministic manual strategy tick and latest immutable frame receipt |
| AX-PLY-021 | `destroyStrategyTickOwner` | APPROVED | exact recurring strategy timer cancellation |
| AX-PLY-022 | `createPrefabUnitPlayOwner` | APPROVED | live generic unit prefab template and instantiation authority |
| AX-PLY-023 | `destroyPrefabUnitPlayOwner` | APPROVED | exact unit prefab template release |
| AX-PLY-024 | `createStrategyOutcomePlayOwner` | APPROVED | authored success/failure strategy outcome route authority |
| AX-PLY-025 | `destroyStrategyOutcomePlayOwner` | APPROVED | exact strategy outcome closure |
| AX-PLY-026 | `createStrategyInteractionPlayOwner` | APPROVED | retained strategy camera/input/picked-selection/ownership authority |
| AX-PLY-027 | `destroyStrategyInteractionPlayOwner` | APPROVED | exact strategy interaction teardown |
| AX-PLY-028 | `createRpgDataPlayOwner` | APPROVED | typed equipment/stat authority with immutable HUD snapshot |
| AX-PLY-029 | `destroyRpgDataPlayOwner` | APPROVED | exact RPG equipment authority release |
| AX-PLY-030 | `createRpgFlowPlayOwner` | APPROVED | RPG narrative/quest/encounter/cinematic/campaign/ending state authority |
| AX-PLY-031 | `destroyRpgFlowPlayOwner` | APPROVED | exact RPG flow owner closure |
| AX-PLY-032 | `createAnimationStatePlayOwner` | APPROVED | authored animation graph state/clip runtime projection |
| AX-PLY-033 | `destroyAnimationStatePlayOwner` | APPROVED | exact animation state owner closure |
| AX-PLY-034 | `createBowlingRoundPlayOwner` | APPROVED | retained ball input/angular/scoring/round/settle/scorecard authority |
| AX-PLY-035 | `destroyBowlingRoundPlayOwner` | APPROVED | exact bowling rotational and round owner teardown |
| AX-APP-190 | `readControllerAuthoringConfig` | APPROVED | visible native controller/camera controls to validated Play configuration |
| AX-APP-191 | `projectPlayLifecycleStatus` | APPROVED | truthful edit/play/pause/step/stop presentation and discard policy |
| AX-APP-192 | `createControllerPlayLifecycle` | APPROVED | visible-toolbar isolated controller Play lifecycle creation |
| AX-APP-193 | `setControllerPlayLifecycleMode` | APPROVED | validated create/pause/resume/stop runtime transition and presentation |
| AX-APP-194 | `stepControllerPlayLifecycle` | APPROVED | active/paused AX-PLY delegation and truthful status refresh |
| AX-APP-195 | `destroyControllerPlayLifecycle` | APPROVED | exact isolated runtime teardown and edit-state restoration |
| AX-APP-220 | `createSemanticPlayControllerFactory` | APPROVED | single-resolver Play binding with fresh character ownership and exact teardown |
| AX-RDY-002 | `createEngineCapabilityRegistry` | APPROVED | immutable versioned generic authority-capability catalog |
| AX-RDY-003 | `resolveDemoCapabilityProviders` | APPROVED | manifest claims resolved only against registered compatible engine authorities |
| AX-RDY-004 | `destroyEngineCapabilityRegistry` | APPROVED | exact idempotent capability lookup release |
| AX-RDY-005 | `replaceEngineCapabilityRegistry` | APPROVED | candidate-validated atomic live authority capability replacement |
| AX-WLD-014 | `createWorldEntity` | APPROVED | revision-checked candidate-first entity creation |
| AX-WLD-015 | `renameWorldEntity` | APPROVED | bounded Unicode entity rename transaction |
| AX-WLD-016 | `reparentWorldEntity` | APPROVED | cycle-safe dense-order hierarchy transaction |
| AX-WLD-017 | `previewDeleteWorldEntity` | APPROVED | immutable subtree and external-reference impact preview |
| AX-WLD-018 | `deleteWorldEntity` | APPROVED | preview-bound dependency-safe subtree deletion |
| AX-WLD-019 | `queryWorldHierarchyWindow` | APPROVED | bounded deterministic filtered hierarchy window |
| AX-WLD-020 | `summarizeWorldSelection` | APPROVED | schema-derived mixed-value component Inspector summary |
| AX-APP-155 | `initializeWorldSceneAuthorityUi` | APPROVED | bounded persistent-authority Outliner/Inspector binding plus revision-checked create, child-create, rename, reparent-root, undo, redo and dependency-previewed delete commands |
| AX-APP-156 | `refreshWorldSceneAuthorityUi` | APPROVED | revision-aware hierarchy and schema summary republish |
| AX-APP-157 | `destroyWorldSceneAuthorityUi` | APPROVED | idempotent dedicated listener/reference release |
| AX-APP-183 | `revealWorldSceneEntity` | APPROVED | stable-ID filter-clearing ancestor expansion, selection publication and focused Outliner reveal |
| AX-APP-158 | `initializeEventAuthoringUi` | APPROVED | active candidate-compiled generic event/effect editor and honest readiness surface |
| AX-APP-159 | `readEventAuthoringNodes` | APPROVED | deeply owned canonical active authored-event snapshot |
| AX-APP-160 | `destroyEventAuthoringUi` | APPROVED | exact event UI listener/program/reference release |
| AX-APP-184 | `setEventAuthoringNavigator` | APPROVED | nullable generic domain/source deep-link publisher for entity references and readiness findings |
| AX-APP-185 | `initializeWorkbenchQolUi` | APPROVED | bounded command registry/search plus project dirty, history, autosave and recovery-checkpoint visibility |
| AX-APP-186 | `refreshWorkbenchQolUi` | APPROVED | explicit authority snapshot refresh with saved-world baseline advancement on checkpoint publication |
| AX-APP-187 | `destroyWorkbenchQolUi` | APPROVED | exact keyboard/timer/listener and authority-reference release |
| AX-APP-196 | `initializeAssetViewerUi` | APPROVED | projectless dedicated file/decode/renderer/animation UI session ownership |
| AX-APP-197 | `openAssetViewerUi` | APPROVED | isolated viewer presentation without project or main-renderer mutation |
| AX-APP-198 | `closeAssetViewerUi` | APPROVED | exact viewer renderer/decoded-image/file selection release while retaining reusable UI ownership |
| AX-APP-199 | `destroyAssetViewerUi` | APPROVED | idempotent listener/session/DOM-reference teardown |
| AX-APP-200 | `setFrontendHubAssetViewerPublisher` | APPROVED | nullable Hub-to-projectless-viewer navigation boundary |
| AX-APP-201 | `commitFrontendHubProjectRoute` | APPROVED | explicit post-publication Hub dismissal after successful New/Open synchronization |
| AX-APP-202 | `initializeMultiSceneUi` | APPROVED | journal-backed scene list create/rename/duplicate/reorder/delete/start controls and guarded activation publisher |
| AX-APP-203 | `refreshMultiSceneUi` | APPROVED | current project scene/start/active selection republish without mutation |
| AX-APP-204 | `destroyMultiSceneUi` | APPROVED | exact scene-map listener/workspace/reference release |
| AX-APP-205 | `activateMultiSceneRuntime` | APPROVED | residency-first World/renderer scene activation with contained ordered rollback receipt |
| AX-WLD-032 | `compileWorldPartition` | APPROVED | immutable bounded spatial-cell/data-layer authority with origin and playable bounds |
| AX-WLD-052 | `paintWorldPartitionLayer` | APPROVED | candidate-first circular irregular data-layer footprint painting |
| AX-WLD-053 | `composeWorldPartitionPortals` | APPROVED | validated stable bidirectional cell-portal adjacency |
| AX-WLD-054 | `resolveWorldPartitionReferences` | APPROVED | explicit unloaded-versus-missing entity reference classification |
| AX-WLD-057 | `commitWorldSelectionTransformAxisDelta` | APPROVED | one-history atomic multi-selection rotation/scale axis delta with lock/schema/revision fencing |
| AX-WLD-033 | `queryWorldPartitionCells` | APPROVED | deterministic distance-prioritized cell streaming window under count/entity budgets |
| AX-WLD-034 | `destroyWorldPartition` | APPROVED | exact partition typed-storage and lookup release |
| AX-APP-206 | `initializeWorldPartitionUi` | APPROVED | candidate-compiled grid/data-layer authoring and budgeted streaming preview UI |
| AX-APP-207 | `destroyWorldPartitionUi` | APPROVED | exact partition preview/listener/reference teardown |
| AX-TER-021 | `composeTerrainBrushEdits` | APPROVED | deterministic bounded sculpt/flatten/smooth radial edit batch composition |
| AX-TER-022 | `createTerrainAuthoringSession` | APPROVED | bounded sparse height/biome edit authority with inverse stroke history |
| AX-TER-023 | `commitTerrainAuthoringStroke` | APPROVED | atomic height or biome stroke publication plus dirty-chunk receipt |
| AX-TER-024 | `undoTerrainAuthoringStroke` | APPROVED | exact prior sparse height/biome restoration and regeneration receipt |
| AX-TER-025 | `destroyTerrainAuthoringSession` | APPROVED | exact sparse maps/history release |
| AX-TER-026 | `compileProceduralTerrainGraph` | APPROVED | bounded immutable deterministic acyclic terrain graph compilation |
| AX-TER-027 | `evaluateProceduralTerrainGraph` | APPROVED | allocation-free seeded millimetre height evaluation at one integer coordinate |
| AX-TER-028 | `bakeProceduralTerrainPreview` | APPROVED | caller-owned bounded square height preview publication |
| AX-TER-029 | `copyProceduralTerrainGraphDefinition` | APPROVED | independently owned deeply frozen graph definition snapshot |
| AX-TER-030 | `destroyProceduralTerrainGraph` | APPROVED | exact compiled graph storage release and owner closure |
| AX-APP-208 | `initializeTerrainBrushUi` | APPROVED | visible brushes plus validated complete graph-document publication, bounded preview and explicit history-backed bake |
| AX-APP-209 | `destroyTerrainBrushUi` | APPROVED | exact terrain session/listener/canvas reference release |
| AX-APP-210 | `applyOutdoorTerrainStroke` | APPROVED | committed brush edit batch to terrain-world collision and affected-chunk 3D preview regeneration |
| AX-APP-211 | `setTerrainBrushPublisher` | APPROVED | nullable immutable committed-height-stroke handoff to renderer integration |
| AX-APP-212 | `translateIndoorGeneratorRoom` | APPROVED | candidate-first authenticated blockout or nested-prefab room translation, stable nested IDs/overrides and preview/Save replacement |
| AX-APP-213 | `initializeEnvironmentProfileUi` | APPROVED | candidate-first visible time/cloud/precipitation/wind profile controls and runtime publication |
| AX-APP-214 | `destroyEnvironmentProfileUi` | APPROVED | exact environment profile listener and retained owner release |
| AX-APP-215 | `readEnvironmentProfileUiDefinition` | APPROVED | independently validated current authored environment controls snapshot |
| AX-APP-216 | `replaceEnvironmentProfileUiDefinition` | APPROVED | candidate-validated environment control rehydration for Open/New |
| AX-APP-217 | `initializeSceneLightUi` | APPROVED | candidate-first multi-light editor, bounded renderer publication and complete text-safe budget debug overlay |
| AX-APP-218 | `destroySceneLightUi` | APPROVED | exact scene-light listener and compiled owner release |
| AX-APP-219 | `readSceneLightUiDefinitions` | APPROVED | independent current visible editor photometric definition snapshot |
| AX-APP-257 | `replaceSceneLightUiDefinitions` | APPROVED | candidate-validated first-light control rehydration for Open/New |
| AX-APP-274 | `compileWorkbenchActionCatalog` | APPROVED | bounded owned searchable action metadata compilation |
| AX-APP-275 | `queryWorkbenchActionCatalog` | APPROVED | stable multi-token contextual action search without execution |
| AX-APP-276 | `compileWorkbenchProblems` | APPROVED | bounded owned stable-code diagnostic authority compilation |
| AX-APP-277 | `readWorkbenchProblems` | APPROVED | domain-filtered immutable diagnostic window read |
| AX-APP-278 | `replaceWorkbenchProblems` | APPROVED | candidate-first atomic Problems replacement |
| AX-APP-279 | `copyWorkbenchProblemSummary` | APPROVED | immutable severity-count snapshot |
| AX-APP-280 | `destroyWorkbenchProblems` | APPROVED | exact retained diagnostic release and owner closure |
| AX-APP-281 | `initializeWorkbenchProblemsUi` | APPROVED | bounded Problems drawer with explicit focus/fix actions |
| AX-APP-282 | `refreshWorkbenchProblemsUi` | APPROVED | explicit current Problems publication |
| AX-APP-283 | `destroyWorkbenchProblemsUi` | APPROVED | exact drawer listener and authority-reference release |
| AX-APP-284 | `composeCapabilityReadinessProblems` | APPROVED | typed capability findings to stable deep-linked Problems projection |
| AX-APP-285 | `setProjectTemplateReadinessPublisher` | APPROVED | nullable immediate typed template-readiness publication boundary |
| AX-APP-286 | `composeFirstUseChecklist` | APPROVED | real authority snapshot to ordered editor guidance projection |
| AX-APP-287 | `initializeFirstUseChecklistUi` | APPROVED | editor-only persisted guided checklist with explicit deep links |
| AX-APP-288 | `refreshFirstUseChecklistUi` | APPROVED | explicit live-authority checklist refresh |
| AX-APP-289 | `destroyFirstUseChecklistUi` | APPROVED | exact listener, callback and borrowed catalogue release |
| AX-APP-300 | `compileRuntimeDocumentLaunch` | APPROVED | atomic cross-document Event/Narrative/Data Play candidate compilation |
| AX-APP-301 | `copyRuntimeDocumentLaunchSnapshot` | APPROVED | independent launch metadata and Data authority snapshot |
| AX-APP-302 | `destroyRuntimeDocumentLaunch` | APPROVED | exact compiled Event/Narrative and retained Data release |
| AX-APP-303 | `createRuntimeDocumentPlayFork` | APPROVED | independently compiled Event/Narrative and copied Data Play fork |
| AX-APP-304 | `serviceRuntimeDocumentEntry` | APPROVED | exactly-once selected entry staging and narrative projection |
| AX-APP-305 | `copyRuntimeDocumentPlayData` | APPROVED | independent isolated Play Data snapshot |
| AX-APP-306 | `destroyRuntimeDocumentPlayFork` | APPROVED | exact isolated compiled owners and Data teardown |
| AX-APP-307 | `awaitProjectTemplateOperation` | APPROVED | awaitable immutable current template-create operation receipt |
| AX-APP-308 | `createWorkbenchOperationFence` | APPROVED | shared idle asynchronous editor operation fence |
| AX-APP-309 | `acquireWorkbenchOperation` | APPROVED | exclusive monotonic stable-ID operation lease acquisition |
| AX-APP-310 | `releaseWorkbenchOperation` | APPROVED | exact lease release with immutable outcome receipt |
| AX-APP-311 | `subscribeWorkbenchOperationFence` | APPROVED | immediate busy snapshot subscription with teardown callback |
| AX-APP-312 | `destroyWorkbenchOperationFence` | APPROVED | idle-only operation fence closure |
| AX-APP-313 | `setProjectUiExternalBusy` | APPROVED | shared-operation disabling of New/Open/Save ports |
| AX-APP-314 | `setProjectTemplateBusyPublisher` | APPROVED | nullable immediate template operation busy publication |
| AX-APP-315 | `copyRuntimeDocumentEventNodes` | APPROVED | independent active launch Event node snapshot |
| AX-APP-316 | `bindEventDebugUiToAuthoredNodes` | APPROVED | active authored launch debugger session binding at exact entry |
| AX-APP-318 | `copyProjectUiOperationReceipt` | APPROVED | independent most-recent portable Save automation receipt |
| AX-APP-319 | `requestProjectUiSave` | APPROVED | callable portable Save with exact frozen operation receipt |
| AX-APP-320 | `requestProjectUiNew` | APPROVED | callable atomic New with exact frozen operation receipt |
| AX-APP-321 | `requestProjectUiOpen` | APPROVED | callable owned-byte Open with exact frozen operation receipt |
| AX-APP-322 | `awaitProjectUiOperation` | APPROVED | causal active-or-most-recent project operation await boundary |
| AX-APP-323 | `setEventDebugUiBreakpoint` | APPROVED | callable authored-session breakpoint with frozen control receipt |
| AX-APP-324 | `seekEventDebugUi` | APPROVED | callable authored-session cursor seek with frozen control receipt |
| AX-APP-325 | `stepEventDebugUi` | APPROVED | callable authored-session step with frozen runtime receipt |
| AX-APP-326 | `composeRuntimeDocumentPlayReceipt` | APPROVED | serviced fork/project/revision correlated frozen Play receipt |
| AX-APP-327 | `replaceWorkbenchAuthorityStatuses` | APPROVED | atomic owned cross-authority dirty/history/recovery status replacement |
| AX-APP-328 | `copyWorkbenchAuthorityStatus` | APPROVED | machine-readable frozen project/World/cross-authority status snapshot |
| AX-APP-329 | `requestProjectTemplatePlay` | APPROVED | callable readiness-gated real template Play with correlated receipt |
| AX-APP-330 | `copyProjectTemplatePlayReceipt` | APPROVED | independent most-recent correlated template Play receipt |
| AX-APP-331 | `applyPrefabPlacementPositionOverride` | APPROVED | visible/callable atomic persistent prefab position override with frozen entity/axis/value/revision receipt |
| AX-APP-332 | `revertPrefabPlacementPositionOverride` | APPROVED | visible/callable atomic prefab axis restoration with frozen entity/axis/revision receipt |
| AX-WLD-040 | `commitWorldPrefabPositionOverride` | APPROVED | single-history-entry prefab flag and transform apply/revert transaction |
| AX-WLD-041 | `migrateSceneComponentRecord` | APPROVED | contiguous validated candidate-first component payload migration chain |
| AX-WLD-042 | `repairWorldEntityReferences` | APPROVED | constrained revision-fenced multi-selection entity-reference repair |
| AX-WLD-043 | `replaceWorldRuntimeProjection` | APPROVED | compile-before-release dense World runtime authority replacement |
| AX-WLD-044 | `commitWorldLayerVisibility` | APPROVED | atomic undoable exact-layer bulk visibility transaction |
| AX-WLD-045 | `composeWorldSelectionTranslations` | APPROVED | parent-TRS-aware local/world individual/median translation candidates |
| AX-WLD-046 | `commitWorldSelectionTranslation` | APPROVED | one-history-entry multi-selection transform-space transaction |
| AX-WLD-047 | `commitWorldSelectionState` | APPROVED | atomic multi-selection enabled/visible/locked state transaction |
| AX-WLD-048 | `arrangeWorldSelectionTranslations` | APPROVED | parent-TRS-aware align/distribute translation candidates |
| AX-WLD-049 | `commitWorldSelectionArrangement` | APPROVED | one-history-entry local/world align/distribute transaction |
| AX-WLD-050 | `createWorldSelectionPrefabTemplate` | APPROVED | deterministic selected-entity prefab owner composition |
| AX-WLD-051 | `summarizeWorldPrefabOverrides` | APPROVED | bounded immutable prefab inheritance and sparse-override projection |
| AX-ENT-023 | `encodePrefabTemplate` | APPROVED | canonical bounded portable prefab topology encoding |
| AX-ENT-024 | `decodePrefabTemplate` | APPROVED | hostile-input-bounded prefab decoding with independent typed ownership |
| AX-PRJ-091 | `commitWorkspacePrefabTemplate` | APPROVED | journaled checkpoint-first prefab asset registration |
| AX-PRJ-092 | `copyWorkspacePrefabTemplate` | APPROVED | independently decoded durable prefab template ownership |
| AX-APP-367 | `setWorldScenePrefabPublisher` | APPROVED | nullable async prefab registration publication boundary |
| AX-APP-373 | `setViewportTransformCommitPublisher` | APPROVED | nullable synchronous viewport-to-World transform commit boundary |
| AX-APP-333 | `setAssetLibraryTags` | APPROVED | validated searchable tag replacement with frozen complete metadata receipt |
| AX-APP-334 | `copyAssetLibrarySelectionDetails` | APPROVED | independent selected asset tags and dependency details snapshot |
| AX-APP-335 | `cancelAssetLibraryImport` | APPROVED | logical operation-token cancellation with immediate control recovery |
| AX-APP-336 | `copyAssetLibrarySourceName` | APPROVED | last successful session source filename query |
| AX-ADB-051 | `previewImportedAssetDeletion` | APPROVED | generation-bound sorted dependency deletion preview |
| AX-ADB-052 | `inspectAssetReimportConflict` | APPROVED | immutable generation/source optimistic conflict receipt |
| AX-APP-337 | `copyAssetViewerDiagnostics` | APPROVED | independent active model validation summary and warning list |
| AX-APP-338 | `setWorkbenchCheckpointPublisher` | APPROVED | nullable typed recovery checkpoint callback installation |
| AX-APP-339 | `requestWorkbenchRecoveryCheckpoint` | APPROVED | callable checkpoint action with frozen failure-preserving receipt |
| AX-APP-340 | `copyWorkbenchRecoveryHistory` | APPROVED | independent bounded recovery action receipt history |
| AX-APP-341 | `importAssetLibraryFiles` | APPROVED | bounded sequential candidate import batch with ordered owned receipts |
| AX-PRJ-087 | `encodeAssetEditorMetadata` | APPROVED | canonical bounded portable asset tags/source metadata encoding |
| AX-PRJ-088 | `decodeAssetEditorMetadata` | APPROVED | defensive independently frozen asset metadata decoding |
| AX-APP-342 | `saveWorkbenchLayout` | APPROVED | versioned editor-only active-domain preference persistence |
| AX-APP-343 | `restoreWorkbenchLayout` | APPROVED | defensive keyboard-neutral editor layout restoration |
| AX-PRJ-089 | `commitWorkspaceAssetEditorMetadata` | APPROVED | journaled checkpoint-first portable asset metadata replacement |
| AX-PRJ-090 | `copyWorkspaceAssetEditorMetadata` | APPROVED | independently decoded current asset metadata section |
| AX-APP-344 | `copyAssetLibraryMetadata` | APPROVED | sorted independent current Asset library metadata snapshot |
| AX-APP-345 | `replaceAssetLibraryMetadata` | APPROVED | candidate-first active-asset metadata replacement |
| AX-ADB-053 | `removeAssetCatalogRecord` | APPROVED | exact-generation unreferenced catalog record removal |
| AX-ADB-054 | `deleteImportedAsset` | APPROVED | preview-authorized catalog/source deletion commit |
| AX-APP-346 | `previewAssetLibraryDeletion` | APPROVED | visible generation-bound selected asset dependency preview |
| AX-APP-347 | `commitAssetLibraryDeletion` | APPROVED | preview-authorized deletion with frozen stable identity/generation receipt |
| AX-APP-348 | `copyProjectTemplateCatalogue` | APPROVED | deeply frozen machine-readable ordinary template catalogue snapshot |
| AX-APP-349 | `copyProjectTemplateReadiness` | APPROVED | selected-template readiness and exact missing-capability snapshot |
| AX-APP-350 | `repairAssetLibraryDependency` | APPROVED | dependency replacement with frozen operation/identity/generation receipt |
| AX-APP-351 | `applyEventAuthoringEdit` | APPROVED | validated generic authored Event edit with frozen numbered receipt |
| AX-APP-352 | `applyEventAuthoringEdges` | APPROVED | failure-atomic stable-ID Event graph edge replacement with exact receipt |
| AX-APP-353 | `applyAiGraphDraft` | APPROVED | callable candidate-first AI state/reference authoring with frozen receipt |
| AX-APP-354 | `applyHudBindingDraft` | APPROVED | callable candidate-first typed HUD binding authoring with frozen receipt |
| AX-APP-355 | `replaceGameAiCoordinatorAuthoredProgram` | APPROVED | candidate-first authored AI program and scheduler runtime replacement |
| AX-APP-360 | `saveWorldSceneAuthoritySelection` | APPROVED | versioned scene-keyed editor-only selection persistence |
| AX-APP-361 | `restoreWorldSceneAuthoritySelection` | APPROVED | defensive current-scene valid selection restoration without focus movement |
| AX-APP-362 | `reviewRuntimeDocumentPlayChanges` | APPROVED | exact stable-ID isolated Play Data change review |
| AX-APP-363 | `composeRuntimeDocumentSelectedChanges` | APPROVED | explicit selected Play change candidate composition without publication |
| AX-APP-365 | `reviewRuntimeDocumentGraphChanges` | APPROVED | exact stable-ID isolated Event/Narrative graph review |
| AX-APP-366 | `composeRuntimeDocumentSelectedGraphChanges` | APPROVED | selected Event/Narrative candidate composition and validation |
| AX-ADB-055 | `repairImportedAssetDependency` | APPROVED | retained-source topology-validated dependency replacement reimport |
| AX-ADB-056 | `analyzeAssetSceneBudget` | APPROVED | exact decoded CPU, estimated GPU, draw/geometry/texture/animation/skin asset cost report |
| AX-ADB-057 | `evaluateAssetSceneBudget` | APPROVED | stable target-profile asset budget violation evaluation |
| AX-ADB-058 | `analyzeAssetArtifactBudget` | APPROVED | exact source bytes, strict LOD coverage and collision-complexity findings |
| AX-ADB-059 | `findDuplicateAssetSources` | APPROVED | generation-fenced exact source-hash duplicate discovery without catalog mutation |
| AX-ADB-060 | `encodeMaterialOverrideArtifact` | APPROVED | canonical bounded non-destructive material factor override artifact |
| AX-ADB-061 | `decodeMaterialOverrideArtifact` | APPROVED | exact hostile-byte validation and independent material override ownership |
| AX-ADB-062 | `bakeTextureChannels` | APPROVED | immutable explicit-color-space RGBA channel packing with sampler metadata |
| AX-ADB-063 | `copyBakedTexturePixels` | APPROVED | independent baked RGBA8 pixel ownership |
| AX-ADB-064 | `destroyBakedTexture` | APPROVED | idempotent exact baked texture allocation release |
| AX-ADB-065 | `generateProceduralTexture` | APPROVED | bounded deterministic checker/noise/gradient bake into ordinary texture ownership |
| AX-ADB-066 | `encodeBakedTextureArtifact` | APPROVED | canonical AXTEXT1 color-space/sampler/RGBA artifact copy |
| AX-ADB-067 | `decodeBakedTextureArtifact` | APPROVED | hostile binary validation into ordinary baked texture ownership |
| AX-ADB-068 | `analyzeSceneRig` | APPROVED | immutable hierarchy, rest-pose, inverse-bind and vertex-weight diagnostics |
| AX-ADB-069 | `repairRigSkinWeights` | APPROVED | explicit non-destructive zero-sum repair and deterministic influence normalization |
| AX-ADB-070 | `createRigProfile` | APPROVED | bounded topology/rest-scoped rig profile owner |
| AX-ADB-071 | `setRigHumanoidMapping` | APPROVED | candidate-validated humanoid slot mapping |
| AX-ADB-072 | `setRigJointConstraint` | APPROVED | normalized orientation and ordered angular limits |
| AX-ADB-073 | `setRigRetargetProfile` | APPROVED | bounded retarget height and scale policy |
| AX-ADB-074 | `readRigProfile` | APPROVED | deeply frozen sorted rig profile snapshot |
| AX-ADB-075 | `encodeRigProfile` | APPROVED | canonical AXRIG1 artifact encoding |
| AX-ADB-076 | `decodeRigProfile` | APPROVED | hostile canonical AXRIG1 artifact decoding |
| AX-ADB-077 | `destroyRigProfile` | APPROVED | idempotent rig-profile ownership teardown |
| AX-ADB-078 | `compilePhysicsAsset` | APPROVED | exact bounded compound collider, mass, material, constraint and ragdoll document |
| AX-ADB-079 | `encodePhysicsAsset` | APPROVED | canonical AXPHYS1 artifact encoding |
| AX-ADB-080 | `decodePhysicsAsset` | APPROVED | hostile canonical AXPHYS1 artifact decoding |
| AX-APP-290 | `readGameTriggerObjectiveState` | APPROVED | active coordinator objective state read |
| AX-APP-291 | `setGameTriggerObjectiveState` | APPROVED | active coordinator objective state mutation |
| AX-APP-292 | `createObjectiveEventEffectAuthority` | APPROVED | reversible objective.set token authority over active trigger coordinator |
| AX-APP-293 | `selectEventAuthoringNode` | APPROVED | exact validated authored Event selection for template Play entry binding |
| AX-APP-294 | `refreshProjectTemplateUi` | APPROVED | explicit capability re-resolution against current live registry |
| AX-APP-161 | `initializeDataAuthoringUi` | APPROVED | generic candidate-first typed schema/store authoring for Player and NPC owners |
| AX-APP-162 | `readDataAuthoringSnapshot` | APPROVED | deeply owned typed definition/owner/value snapshot |
| AX-APP-163 | `setDataAuthoringEffectPublisher` | APPROVED | nullable typed Data-to-Event handoff boundary |
| AX-APP-164 | `destroyDataAuthoringUi` | APPROVED | exact listener/store/schema/reference release |
| AX-PRJ-054 | `encodeAuthoredDataSection` | APPROVED | canonical bounded custom Data schema/owner/value persistence bytes |
| AX-PRJ-055 | `decodeAuthoredDataSection` | APPROVED | candidate-validated owned Data authority decode |
| AX-PRJ-056 | `encodeAuthoredEventSection` | APPROVED | canonical bounded authored Event graph persistence bytes |
| AX-PRJ-057 | `decodeAuthoredEventSection` | APPROVED | AX-EVT-001-validated owned Event graph decode |
| AX-APP-165 | `replaceEventAuthoringNodes` | APPROVED | candidate-compiled active Event draft replacement |
| AX-APP-166 | `replaceDataAuthoringSnapshot` | APPROVED | candidate schema/store active Data replacement |
| AX-PRJ-058 | `commitWorkspaceAuthoredAuthorities` | APPROVED | atomic paired authored Data/Event project revision |
| AX-PRJ-059 | `copyWorkspaceAuthoredAuthorities` | APPROVED | independently validated paired authority retrieval |
| AX-NAR-001 | `compileNarrativeGraph` | APPROVED | generic bounded acyclic dialogue/choice/objective/outcome graph with Event/Data refs |
| AX-NAR-002 | `readNarrativeNode` | APPROVED | independently owned authored narrative node inspection |
| AX-NAR-003 | `destroyNarrativeGraph` | APPROVED | exact idempotent narrative authority release |
| AX-APP-167 | `initializeNarrativeAuthoringUi` | APPROVED | generic candidate-compiled narrative editor with live Event/Data reference pickers |
| AX-APP-168 | `readNarrativeAuthoringNodes` | APPROVED | deeply owned active narrative draft snapshot |
| AX-APP-169 | `replaceNarrativeAuthoringNodes` | APPROVED | reference-validated candidate narrative replacement |
| AX-APP-170 | `destroyNarrativeAuthoringUi` | APPROVED | exact narrative UI listeners/graph release |
| AX-PRJ-060 | `encodeAuthoredNarrativeSection` | APPROVED | canonical narrative nodes plus exact Event/Data reference catalogs |
| AX-PRJ-061 | `decodeAuthoredNarrativeSection` | APPROVED | candidate-compiled owned Narrative section decode |
| AX-PRJ-062 | `commitWorkspaceAuthoredNarrative` | APPROVED | atomic authored Narrative gameplay-entry replacement |
| AX-PRJ-063 | `copyWorkspaceAuthoredNarrative` | APPROVED | independently decoded/validated Narrative retrieval |
| AX-APP-173 | `initializeProjectTemplateUi` | APPROVED | generic named-content template readiness/composition/Play workflow |
| AX-APP-174 | `destroyProjectTemplateUi` | APPROVED | exact template workflow listener release |
| AX-APP-175 | `materializeProjectUiProject` | APPROVED | rollback-protected New-project publication and generic authority materialization callback |
| AX-APP-176 | `persistProjectUiMaterialization` | APPROVED | existing Save-authority invocation for template materialization |
| AX-TPL-001 | `composeProjectTemplateCandidate` | APPROVED | generic structural and registered-capability template composition candidate |
| AX-TPL-002 | `materializeProjectTemplateWorld` | APPROVED | deterministic ordinary manifest entities to persistent World authority materialization |
| AX-WLD-021 | `addWorldEntityComponent` | APPROVED | schema-validated component assembly transaction |
| AX-WLD-022 | `removeWorldEntityComponent` | APPROVED | foundation-safe component removal transaction |
| AX-WLD-023 | `resetWorldEntityComponent` | APPROVED | known-schema default restoration transaction |
| AX-WLD-024 | `commitWorldEntityState` | APPROVED | exact enabled/visible/locked entity-state transaction |
| AX-WLD-025 | `compileWorldRuntimeProjection` | APPROVED | deterministic scene-document to dense runtime candidate compilation |
| AX-WLD-026 | `destroyWorldRuntimeProjection` | APPROVED | exact idempotent projected runtime ownership release |
| AX-WLD-027 | `replaceWorldSceneSessionDocument` | APPROVED | candidate-first session authority replacement for New/Open |
| AX-WLD-028 | `commitWorldSelectionComponentFields` | APPROVED | atomic revision-checked schema validation of one component-field patch across 1–512 selected entities |
| AX-WLD-029 | `duplicateWorldEntitySubtrees` | APPROVED | atomic bounded subtree duplication with explicit stable-ID mapping and internal reference remapping |
| AX-WLD-030 | `groupWorldEntities` | APPROVED | atomic same-parent multi-selection grouping beneath a new schema-valid entity |
| AX-WLD-031 | `composeWorldPrefabPlacement` | APPROVED | durable prefab-reference entity with foundation transform and identity components |
| AX-WLD-035 | `createWorldEntities` | APPROVED | one revision-fenced candidate-validated batch publication and undo record |
| AX-WLD-036 | `composeWorldPrefabPlacementArray` | APPROVED | bounded unique-ID sequential prefab array candidate composition |
| AX-WLD-037 | `composeViewportSpatialDraft` | APPROVED | normalized candidate-only trigger volume and ordered path geometry |
| AX-APP-234 | `initializePrefabPlacementUi` | APPROVED | revision-fenced native prefab placement into World authority |
| AX-APP-235 | `destroyPrefabPlacementUi` | APPROVED | exact prefab placement listener teardown |
| AX-APP-236 | `initializeComponentAssemblyUi` | APPROVED | schema-default-only component Add and protected revision-fenced Remove |
| AX-APP-237 | `destroyComponentAssemblyUi` | APPROVED | exact component assembly listener teardown |
| AX-APP-238 | `setAssetLibrarySelectionPublisher` | APPROVED | nullable stable-ID/name Asset selection publication boundary |
| AX-APP-239 | `setPrefabPlacementSelection` | APPROVED | validated Asset selection projection into World placement draft |
| AX-APP-240 | `setSemanticInputBinding` | APPROVED | bounded transactional physical/scale/context remap on the sole semantic resolver |
| AX-APP-241 | `initializeInputBindingUi` | APPROVED | generic action-component binding editor with contained conflicts |
| AX-APP-242 | `destroyInputBindingUi` | APPROVED | exact input binding editor listener teardown |
| AX-APP-243 | `initializeHudBindingUi` | APPROVED | candidate-first compiler-backed Data-to-widget binding draft |
| AX-APP-244 | `destroyHudBindingUi` | APPROVED | exact HUD draft listener and compiled-owner teardown |
| AX-APP-245 | `initializeAiGraphUi` | APPROVED | candidate-first hierarchical AI graph and stable reference validation UI |
| AX-APP-246 | `destroyAiGraphUi` | APPROVED | exact AI graph listener and compiled-program teardown |
| AX-EVT-001 | `compileAuthoredEventProgram` | APPROVED | bounded generic authored-event DAG compilation |
| AX-EVT-002 | `stageAuthoredEvent` | APPROVED | independently owned typed causal event envelope |
| AX-EVT-003 | `readAuthoredEventSuccessors` | APPROVED | stable-ID successor inspection without storage aliases |
| AX-EVT-004 | `destroyAuthoredEventProgram` | APPROVED | exact idempotent event-program release |
| AX-EVT-005 | `compileEventEffectCatalog` | APPROVED | typed bounded gameplay-effect definition ownership |
| AX-EVT-006 | `stageEventEffect` | APPROVED | immutable validated effect command staging |
| AX-EVT-007 | `partitionEventEffects` | APPROVED | deterministic authority-lane effect partitioning |
| AX-EVT-008 | `destroyEventEffectCatalog` | APPROVED | exact idempotent effect-catalog release |
| AX-EVT-009 | `createEventTimeScheduler` | APPROVED | bounded generic deterministic event staging ownership |
| AX-EVT-010 | `scheduleAuthoredEvent` | APPROVED | unique stable-ID canonical-kind due-tick staging |
| AX-EVT-011 | `cancelAuthoredEvent` | APPROVED | stable-ID pending event cancellation receipt |
| AX-EVT-012 | `drainDueAuthoredEvents` | APPROVED | budgeted due-time then ID ordered immutable drain |
| AX-EVT-013 | `destroyEventTimeScheduler` | APPROVED | exact pending event storage teardown |
| AX-EVT-014 | `compileEventConditions` | APPROVED | bounded immutable typed Data/input/contact predicate compilation |
| AX-EVT-015 | `evaluateEventConditions` | APPROVED | deterministic first-failure condition gate without authority mutation |
| AX-EVT-016 | `executeEffectTransaction` | APPROVED | fixed-lane two-phase prepare/commit with reverse rollback coordination |
| AX-EVT-017 | `createAuthoredEventRuntime` | APPROVED | owned scheduler, compiled conditions/effects and bounded causal trace |
| AX-EVT-018 | `serviceAuthoredEventRuntime` | APPROVED | deterministic due drain, condition gate and transactional effect service |
| AX-EVT-019 | `readAuthoredEventRuntimeTrace` | APPROVED | independent bounded oldest-to-newest causal receipt snapshot |
| AX-EVT-020 | `destroyAuthoredEventRuntime` | APPROVED | exact scheduler/definitions/trace teardown |
| AX-EVT-021 | `composeAuthoredRuntimeEvent` | APPROVED | typed structured condition/effect rows to immutable runtime definition |
| AX-EVT-022 | `prepareDataEffectLane` | APPROVED | typed Data set prepare/prior capture, ordered commit and reverse rollback adapter |
| AX-EVT-023 | `prepareWorldSpawnEffectLane` | APPROVED | revision-fenced atomic World batch spawn with protected reverse deletion rollback |
| AX-EVT-024 | `preparePresentationEffectLane` | APPROVED | reversible injected Scene/UI canonical key-value effect adapter |
| AX-EVT-025 | `prepareEventChainEffectLane` | APPROVED | validated ordered child scheduling with reverse cancellation rollback |
| AX-EVT-026 | `createAuthoredEventChainPreparer` | APPROVED | frozen chain lane bound to private authored runtime scheduler |
| AX-EVT-027 | `createEventRetryPolicy` | APPROVED | bounded retry-attempt and dead-letter ownership |
| AX-EVT-028 | `recordEventFailure` | APPROVED | deterministic capped exponential retry or dead-letter decision |
| AX-EVT-029 | `readEventDeadLetters` | APPROVED | independent bounded oldest-to-newest dead-letter snapshot |
| AX-EVT-030 | `destroyEventRetryPolicy` | APPROVED | exact retry/dead-letter storage teardown |
| AX-EVT-031 | `serviceAuthoredEventRuntimeWithRetry` | APPROVED | condition-aware transactional retry/reschedule/dead-letter service |
| AX-EVT-032 | `composeObjectiveOutcomeEffects` | APPROVED | authored outcome to generic Data/UI/optional Scene-route effect lanes |
| AX-EVT-033 | `prepareSceneRouteEffectLane` | APPROVED | validated Scene route token capture, ordered apply and exact restore adapter |
| AX-EVT-034 | `instantiateEventSubgraph` | APPROVED | deterministic parameterized subgraph expansion into ordinary runtime events |
| AX-EVT-035 | `createEventDebugSession` | APPROVED | isolated deterministic authored Event dry-run owner |
| AX-EVT-036 | `setEventDebugBreakpoint` | APPROVED | known-event breakpoint toggle without runtime mutation |
| AX-EVT-037 | `seekEventDebugSession` | APPROVED | bounded simulate-from-here cursor seek |
| AX-EVT-038 | `stepEventDebugSession` | APPROVED | one-event condition simulation with would-run receipt |
| AX-EVT-039 | `destroyEventDebugSession` | APPROVED | exact idempotent debugger resource release |
| AX-EVT-040 | `compileEventConditionDrafts` | APPROVED | semantic Data/Input/Contact/Area/Asset/Time lowering to primitive conditions |
| AX-EVT-041 | `prepareAuthoredStateEffectLane` | APPROVED | reversible typed Transform/Animation/Audio state transaction adapter |
| AX-EVT-042 | `queryEventEffectCapabilities` | APPROVED | bounded machine-readable Event effect capability discovery |
| AX-EVT-043 | `validateAndStageEventEffect` | APPROVED | structured field-specific Event effect validation and staging receipt |
| AX-EVT-044 | `queryEventConditionCapabilities` | APPROVED | machine-readable condition field and operator discovery |
| AX-EVT-045 | `prepareTypedActionEffectLane` | APPROVED | candidate-first reversible VFX/AI/objective/checkpoint/cinematic action coordination |
| AX-EVT-046 | `projectAuthoredEventGraph` | APPROVED | deterministic depth, exact edges and plain-language authored Event graph projection |
| AX-EVT-047 | `compileEventNodeRuntimeAuthority` | APPROVED | canonical stable-node keyed condition/effect authority compilation |
| AX-EVT-048 | `lowerEventNodeRuntimeAuthority` | APPROVED | exact authored node runtime definition lowering |
| AX-APP-253 | `publishEventDeadLetters` | APPROVED | bounded dead-letter health count in Event readiness status |
| AX-APP-254 | `createSceneRouteEffectAuthority` | APPROVED | explicit production Scene route ownership hooks without hidden state |
| AX-APP-255 | `initializeEventDebugUi` | APPROVED | visible subgraph parameter compilation and isolated debugger controls |
| AX-APP-256 | `destroyEventDebugUi` | APPROVED | exact Event debugger listener and owner release |
| AX-APP-258 | `projectViewportGroundPoint` | APPROVED | allocation-free forward viewport-ray ground intersection |
| AX-APP-259 | `setViewportWorldPointPublisher` | APPROVED | owned viewport-click World-point publication hook |
| AX-APP-260 | `initializeViewportSpatialAuthoringUi` | APPROVED | explicit volume/path capture with transactional World publication and Event reference |
| AX-APP-261 | `destroyViewportSpatialAuthoringUi` | APPROVED | exact capture listener, publisher and candidate release |
| AX-APP-273 | `setEventAuthoringUnsupportedEffects` | APPROVED | disable catalog-visible unbound effects with exact production reason |
| AX-APP-251 | `createScenePresentationEffectAuthority` | APPROVED | whitelisted visual exposure adapter through approved Scene API |
| AX-APP-252 | `createUiPresentationEffectAuthority` | APPROVED | whitelisted plain-text Event status adapter without HTML access |
| AX-APP-250 | `createGameDataEffectAuthority` | APPROVED | stable player/stat IDs to active production Data coordinator read/write adapter |
| AX-APP-247 | `publishEventRuntimeTrace` | APPROVED | bounded causal receipt totals projected into Event live status |
| AX-APP-248 | `initializeEventRuntimeRowUi` | APPROVED | visible typed condition/effect scalar rows validated through AX-EVT-021 |
| AX-APP-249 | `destroyEventRuntimeRowUi` | APPROVED | exact structured Event row listener/state teardown |
| AX-UI-001 | `compileHudDataBindings` | APPROVED | bounded declarative typed-data HUD binding ownership |
| AX-UI-002 | `evaluateHudDataBindings` | APPROVED | deterministic typed HUD update and problem evaluation |
| AX-UI-003 | `destroyHudDataBindings` | APPROVED | exact idempotent HUD binding release |
| AX-UI-004 | `compileHudLayout` | APPROVED | bounded responsive HUD widget, focus and localization ownership |
| AX-UI-005 | `copyHudLayout` | APPROVED | deeply frozen independent HUD layout snapshot |
| AX-UI-006 | `destroyHudLayout` | APPROVED | exact idempotent HUD layout release |
| AX-APP-357 | `applyHudLayoutDraft` | APPROVED | visible candidate-first HUD layout/focus/localization replacement |
| AX-CIN-001 | `compileCinematicSequence` | APPROVED | bounded immutable multitrack cinematic timeline ownership |
| AX-CIN-002 | `sampleCinematicSequence` | APPROVED | deterministic latest-key-per-track cinematic sampling |
| AX-CIN-003 | `destroyCinematicSequence` | APPROVED | exact idempotent cinematic timeline release |
| AX-CIN-004 | `sampleCinematicInterpolation` | APPROVED | exact per-track interpolation span and normalized alpha |
| AX-CIN-005 | `exportCinematicSequence` | APPROVED | canonical owned UTF-8 cinematic sequence export |
| AX-APP-358 | `initializeCinematicSequencerUi` | APPROVED | visible candidate-first multitrack cinematic authoring and preview |
| AX-APP-359 | `destroyCinematicSequencerUi` | APPROVED | exact cinematic editor listener and timeline teardown |
| AX-APP-364 | `setDataAuthoringChangePublisher` | APPROVED | owned typed Data snapshot publication after committed edits/restores |
| AX-APP-158 | `initializeEventAuthoringUi` | APPROVED | bounded typed event-list authoring UI ownership |
| AX-APP-159 | `readEventAuthoringNodes` | APPROVED | independent authored event-node snapshot |
| AX-APP-160 | `destroyEventAuthoringUi` | APPROVED | exact idempotent event-authoring UI teardown |
| AX-PRJ-053 | `commitWorkspaceWorldScene` | APPROVED | failure-atomic scene-document project replacement through journal/checkpoint authority |
| AX-PRJ-066 | `copyWorkspaceWorldScene` | APPROVED | unique current scene entry retrieval as an independently canonicalized payload for candidate Open publication |
| AX-PRJ-067 | `composeMultiSceneProjectCandidate` | APPROVED | immutable create/rename/duplicate/reorder/delete/start-scene project candidate with stable-ID validation |
| AX-PRJ-068 | `commitWorkspaceMultiSceneEdit` | APPROVED | journaled checkpoint-first multi-scene candidate publication with complete inverse envelope |
| AX-PRJ-093 | `analyzeSceneDependencies` | APPROVED | bounded durable asset/source and cross-scene missing-reference analysis |
| AX-PRJ-094 | `composeSceneStreamingPlan` | APPROVED | deterministic active/preload scene asset residency plan with explicit budget |
| AX-STR-001 | `createSceneStreamingRuntime` | APPROVED | isolated bounded scene asset residency owner with explicit loader |
| AX-STR-002 | `applySceneStreamingPlan` | APPROVED | acquire-before-publish residency replacement and partial-load rollback |
| AX-STR-003 | `destroySceneStreamingRuntime` | APPROVED | deterministic reverse-order resource release and callback detachment |
| AX-PRJ-095 | `commitWorkspaceProceduralTerrain` | APPROVED | journaled canonical terrain and biome graph replacement |
| AX-PRJ-096 | `copyWorkspaceProceduralTerrain` | APPROVED | independently compiled/copied procedural terrain project snapshot |
| AX-APP-383 | `setTerrainGraphPublisher` | APPROVED | nullable async procedural terrain project publication boundary |
| AX-APP-384 | `replaceTerrainBrushGraphs` | APPROVED | candidate-first terrain/biome Open/New UI rehydration |
| AX-TER-036 | `applyTerrainChunkBiomeMaterial` | APPROVED | bounded height/slope biome bake into owned 3D terrain texture |
| AX-APP-385 | `replaceOutdoorTerrainBiomeGraph` | APPROVED | candidate-first active terrain biome material authority replacement |
| AX-APP-387 | `setAssetLibraryOrganization` | APPROVED | persistent folder/favorite/trash replacement with frozen complete metadata receipt |
| AX-APP-388 | `setSceneMaterialFactorOverride` | APPROVED | fixed-table non-destructive PBR factor preview override without decoded-asset mutation |
| AX-APP-404 | `setAssetViewerTexturePublisher` | APPROVED | nullable injected baked-texture project publication boundary with projectless isolation |
| AX-APP-390 | `invokeWorkbenchProblemAction` | APPROVED | callable exact Problems focus/fix action with frozen typed target receipt |
| AX-APP-391 | `invokeWorkbenchActionCatalog` | APPROVED | callable exact Workbench command invocation with frozen identity receipt |
| AX-APP-392 | `requestProjectTemplateCreate` | APPROVED | callable busy-fenced template composition with numbered frozen completion receipt |
| AX-APP-411 | `applyEventRuntimeRowDraft` | APPROVED | selected-node runtime condition/effect candidate publication with frozen exact receipt |
| AX-APP-412 | `requestPrefabPlacement` | APPROVED | callable ordinary prefab-array placement with frozen identities/revision receipt |
| AX-APP-413 | `requestMultiSceneCommand` | APPROVED | callable scene create/rename/duplicate/delete/start/reorder with frozen identity receipt |
| AX-APP-414 | `applyWorldPartitionPreview` | APPROVED | callable candidate partition/query publication with frozen streaming receipt |
| AX-APP-415 | `applySceneLightDraft` | APPROVED | callable candidate light publication with frozen budget/binding receipt |
| AX-APP-416 | `removeSceneLightDraft` | APPROVED | callable light removal with frozen budget/binding receipt |
| AX-APP-430 | `applyNavigationGridPreview` | APPROVED | callable costed grid/link candidate publication with frozen topology receipt |
| AX-APP-431 | `requestCameraRigPreview` | APPROVED | callable authored rig/shot preview with frozen effective camera receipt |
| AX-APP-432 | `applyTerrainBrushCommand` | APPROVED | callable sculpt/flatten/smooth/biome command with correlated generation, dirty-chunk, sample and preview receipt |
| AX-APP-433 | `publishTerrainGraphCommand` | APPROVED | candidate-first callable terrain/biome graph publication with frozen product-count receipt |
| AX-APP-417 | `readSemanticInputBindings` | APPROVED | independent complete semantic binding snapshot for conflict management |
| AX-ANI-039 | `compileAnimationAsset` | APPROVED | immutable clip/curve/event/mask/additive/root-motion/blend/retarget/state-graph authority |
| AX-ANI-040 | `sampleAnimationAssetTrack` | APPROVED | deterministic step/linear/smooth curve preview sampling |
| AX-ANI-041 | `encodeAnimationAssetArtifact` | APPROVED | canonical bounded Animation Asset artifact export |
| AX-ANI-042 | `decodeAnimationAssetArtifact` | APPROVED | hostile-safe canonical Animation Asset artifact restoration |
| AX-APP-421 | `initializeAnimationAssetEditorUi` | APPROVED | visible JSON, dope-sheet, curve-policy, preview and artifact export ownership |
| AX-APP-422 | `destroyAnimationAssetEditorUi` | APPROVED | exact Animation Asset editor listener and candidate teardown |
| AX-APP-423 | `initializePhysicsAssetUi` | APPROVED | visible AXPHYS1 validation, preview, export and project publication owner |
| AX-APP-424 | `setPhysicsAssetPublisher` | APPROVED | nullable injected candidate-first physics project publication boundary |
| AX-APP-425 | `readPhysicsAssetUiDocument` | APPROVED | frozen current validated physics asset receipt |
| AX-APP-426 | `destroyPhysicsAssetUi` | APPROVED | exact physics editor listener, document and callback teardown |
| AX-APP-427 | `readAnimationAssetEditorDefinition` | APPROVED | independently recompiled current Animation Asset candidate |
| AX-APP-428 | `replaceAnimationAssetEditorDefinition` | APPROVED | candidate-first visible Animation Asset restoration and preview |
| AX-APP-429 | `setAnimationAssetEditorPublisher` | APPROVED | nullable asynchronous project publication boundary |
| AX-PRJ-103 | `commitWorkspaceAnimationAsset` | APPROVED | journaled checkpoint-first canonical Animation Asset replacement |
| AX-PRJ-104 | `copyWorkspaceAnimationAsset` | APPROVED | independently decoded current Animation Asset authority |
| AX-AST-105 | `compileAuthoredMediaAssets` | APPROVED | immutable bounded audio/font/localization/UI/shader/particle/cinematic authority |
| AX-AST-106 | `previewAuthoredMediaAsset` | APPROVED | frozen kind-aware authored media preview receipt |
| AX-AST-107 | `encodeAuthoredMediaAssets` | APPROVED | canonical AXMEDIA1 artifact encoding |
| AX-AST-108 | `decodeAuthoredMediaAssets` | APPROVED | validated AXMEDIA1 artifact decoding |
| AX-APP-434 | `initializeAuthoredMediaAssetUi` | APPROVED | visible validation, preview, publication, and artifact export owner |
| AX-APP-435 | `replaceAuthoredMediaAssets` | APPROVED | candidate-first visible project restoration |
| AX-APP-436 | `setAuthoredMediaAssetPublisher` | APPROVED | nullable asynchronous project publication boundary |
| AX-APP-437 | `destroyAuthoredMediaAssetUi` | APPROVED | exact media editor listener and authority teardown |
| AX-APP-438 | `requestMultiSceneActivation` | APPROVED | shared visible/agent awaited runtime scene activation with frozen prior/next/change receipt |
| AX-APP-439 | `previewSceneNodeLocalMatrix` | APPROVED | failure-atomic finite affine local-matrix viewport preview and correlated pose-generation receipt |
| AX-APP-447 | `requestViewportTransformCommit` | APPROVED | shared visible/agent translate/rotate/scale commit with frozen request/entity/revision receipt |
| AX-APP-448 | `copyNavigationGridDebugCells` | APPROVED | independent frozen rank/walkability/cost records matching the visible navigation debug viewport |
| AX-APP-450 | `rebuildNavigationGridDirtyCells` | APPROVED | candidate-first bounded dirty-cell rebuild with exact count and runtime-generation receipt |
| AX-APP-451 | `copyNavigationGridRuntimeSnapshot` | APPROVED | frozen generation/node/edge/tile/byte snapshot from the bound navigation runtime world |
| AX-APP-456 | `applyWorldPartitionRuntimeWindow` | APPROVED | generation-fenced active-cell consumption with exact acquired/released/active receipt |
| AX-APP-457 | `applyWorldPartitionPortalPreview` | APPROVED | visible authored portal line and frozen adjacency/runtime-generation receipt |
| AX-TER-041 | `compileProceduralTerrainMaterial` | APPROVED | bounded immutable tint/roughness/metallic/normal-strength material graph candidate |
| AX-TER-042 | `bakeProceduralTerrainMaterial` | APPROVED | caller-owned LOD/resolution-aware base-color/ORM/normal bake and frozen byte receipt |
| AX-TER-043 | `copyProceduralTerrainMaterialDefinition` | APPROVED | independent frozen material graph definition |
| AX-TER-044 | `destroyProceduralTerrainMaterial` | APPROVED | idempotent terrain material graph release |
| AX-PRJ-111 | `commitWorkspaceTerrainMaterial` | APPROVED | journaled AXTERMAT1 project publication with candidate validation and checkpoint receipt |
| AX-PRJ-112 | `copyWorkspaceTerrainMaterial` | APPROVED | independent validated terrain material Save/Open restoration |
| AX-APP-458 | `initializeTerrainMaterialUi` | APPROVED | visible editable material graph, LOD controls and shared bake owner |
| AX-APP-459 | `setTerrainMaterialPublisher` | APPROVED | nullable renderer/project terrain material publication boundary |
| AX-APP-465 | `requestTerrainMaterialBake` | APPROVED | callable LOD-aware three-channel PBR bake with frozen pixel/byte/factor receipt |
| AX-APP-466 | `destroyTerrainMaterialUi` | APPROVED | exact material graph listener, publisher and canvas teardown |
| AX-PRJ-105 | `commitWorkspaceAuthoredMediaAssets` | APPROVED | journaled checkpoint-first authored media replacement |
| AX-PRJ-106 | `copyWorkspaceAuthoredMediaAssets` | APPROVED | independently decoded current authored media authority |
| AX-AST-105 | `compileAuthoredMediaAssets` | APPROVED | bounded immutable audio/font/localization/UI/shader/particle/cinematic asset compilation |
| AX-AST-106 | `previewAuthoredMediaAsset` | APPROVED | generic typed media-asset preview receipt |
| AX-AST-107 | `encodeAuthoredMediaAssets` | APPROVED | canonical bounded media-asset artifact export |
| AX-AST-108 | `decodeAuthoredMediaAssets` | APPROVED | hostile-safe media-asset artifact restoration |
| AX-APP-400 | `requestComponentAssemblyAdd` | APPROVED | callable schema-default component add with frozen World revision receipt |
| AX-APP-401 | `requestComponentAssemblyRemove` | APPROVED | callable component removal with frozen World revision receipt |
| AX-APP-405 | `requestWorldCameraProjection` | APPROVED | callable camera projection mutation with frozen effective-value receipt |
| AX-APP-406 | `requestWorldOrbitCamera` | APPROVED | callable orbit camera mutation with frozen effective-pose receipt |
| AX-APP-407 | `requestWorldLightDirection` | APPROVED | callable normalized light direction mutation with frozen effective-value receipt |
| AX-NAR-004 | `compileNarrativeDetails` | APPROVED | exact localized choice-condition and technology-layout authority compilation |
| AX-NAR-005 | `projectNarrativeTechTree` | APPROVED | deterministic visible technology-node and prerequisite projection |
| AX-NAR-006 | `evaluateNarrativeChoice` | APPROVED | runtime choice availability through the ordinary typed Event condition gate |
| AX-APP-408 | `readNarrativeAuthoringDetails` | APPROVED | independent canonical dialogue and technology detail snapshot |
| AX-APP-409 | `replaceNarrativeAuthoringDetails` | APPROVED | candidate-first exact detail restoration against current narrative nodes |
| AX-APP-420 | `setAssetRigProfilePublisher` | APPROVED | nullable injected AXRIG1 project publication boundary |
| AX-PRJ-101 | `commitWorkspaceNarrativeDetails` | APPROVED | journaled checkpoint-first localized dialogue and technology detail replacement |
| AX-PRJ-102 | `copyWorkspaceNarrativeDetails` | APPROVED | independently compiled current Narrative detail authority |
| AX-BND-001 | `projectDataBinding` | APPROVED | immutable typed value projection for text, progress and visibility widgets |
| AX-BND-002 | `compileTypedDataBindings` | APPROVED | bounded exact-type nine-authority binding compilation |
| AX-BND-003 | `projectTypedDataBindings` | APPROVED | immutable exact-target typed command projection |
| AX-BND-004 | `destroyTypedDataBindings` | APPROVED | exact typed binding owner closure |
| AX-BND-005 | `copyTypedDataBindingDefinitions` | APPROVED | independently owned typed binding definition snapshot |
| AX-TBU-001 | `initializeTypedDataBindingEditorUi` | APPROVED | candidate-first nine-target binding editor ownership |
| AX-TBU-002 | `readTypedDataBindingEditorDefinitions` | APPROVED | owned current editor definition snapshot |
| AX-TBU-003 | `replaceTypedDataBindingEditorDefinitions` | APPROVED | candidate-first editor definition replacement |
| AX-TBU-004 | `destroyTypedDataBindingEditorUi` | APPROVED | exact binding editor listener and owner teardown |
| AX-WCH-001 | `createRuntimeWatch` | APPROVED | bounded private Runtime Watch ring ownership |
| AX-WCH-002 | `appendRuntimeWatch` | APPROVED | monotonic typed change observation with provenance |
| AX-WCH-003 | `queryRuntimeWatch` | APPROVED | bounded newest-first source/key-filtered watch snapshot |
| AX-WCH-004 | `clearRuntimeWatch` | APPROVED | explicit retained-owner observation reset |
| AX-WCH-005 | `destroyRuntimeWatch` | APPROVED | exact Runtime Watch record release and owner closure |
| AX-WCH-006 | `setRuntimeWatchBreakpoint` | APPROVED | exact source/key break-on-change control receipt |
| AX-WCH-007 | `applyRuntimeWatchOverride` | APPROVED | typed temporary override with causal/replay evidence |
| AX-WCH-008 | `readRuntimeWatchReplay` | APPROVED | bounded causal/replay-correlated watch projection |
| AX-DUI-001 | `initializeDataRuntimeWatchUi` | APPROVED | lifecycle-owned text-safe binding previews and filtered watch history |
| AX-DUI-002 | `refreshDataRuntimeWatchUi` | APPROVED | explicit current data/watch snapshot republish |
| AX-DUI-003 | `destroyDataRuntimeWatchUi` | APPROVED | exact filter-listener and borrowed-authority release |
| AX-PHY-099 | `readCompoundRigidSimulationDebugSnapshot` | APPROVED | deeply immutable body/contact/cache simulation diagnostics |
| AX-PHY-100 | `configureCompoundRigidSimulation` | APPROVED | candidate-first budget tier and stable distance-constraint publication |
| AX-PHY-101 | `applyCompoundRigidBodyTorque` | APPROVED | durable-ID torque routing through authoritative inertia integration |
| AX-PHY-102 | `stepCompoundRigidSimulationBudgeted` | APPROVED | deterministic tiered CCD substeps, constraints, contacts and hash receipt |
| AX-PHY-103 | `executeAdvancedJointStep` | APPROVED | deterministic bounded hinge, slider, and motor joint runtime step |
| AX-PDI-001 | `initializePhysicsDebugInspectorUi` | APPROVED | read-only compound simulation inspector ownership |
| AX-PDI-002 | `refreshPhysicsDebugInspectorUi` | APPROVED | explicit current simulation diagnostics republish |
| AX-PDI-003 | `destroyPhysicsDebugInspectorUi` | APPROVED | exact rendered-row and borrowed simulation release |
| AX-PDI-004 | `replacePhysicsDebugInspectorSimulation` | APPROVED | live nullable simulation attachment and immediate diagnostic publication |
| AX-SAV-001 | `createSaveProfileAuthority` | APPROVED | bounded storage-neutral versioned slot authority |
| AX-SAV-002 | `saveProfileSlot` | APPROVED | canonical integrity-hashed failure-atomic slot publication |
| AX-SAV-003 | `loadProfileSlot` | APPROVED | integrity-first contiguous migration and owned value restore |
| AX-SAV-004 | `listProfileSlots` | APPROVED | stable immutable metadata-only slot inventory |
| AX-SAV-005 | `removeProfileSlot` | APPROVED | explicit slot removal with generation advancement |
| AX-SAV-006 | `destroySaveProfileAuthority` | APPROVED | exact retained bytes and callback release |
| AX-SAV-007 | `copyProfileStorageRecords` | APPROVED | independently owned integrity-bearing storage adapter records |
| AX-SAV-008 | `replaceProfileStorageRecords` | APPROVED | integrity-checked failure-atomic storage adapter restore |
| AX-SAV-009 | `createSaveProfileAutosavePolicy` | APPROVED | bounded cadence and rotating recovery-slot policy |
| AX-SAV-010 | `serviceSaveProfileAutosave` | APPROVED | due-only failure-atomic autosave receipt and rotation |
| AX-SAV-011 | `destroySaveProfileAutosavePolicy` | APPROVED | exact autosave policy closure |
| AX-SLS-001 | `persistProfilesToLocalStorage` | APPROVED | bounded base64 local slot persistence with owned canonical records |
| AX-SLS-002 | `restoreProfilesFromLocalStorage` | APPROVED | bounded local restore through integrity-checked atomic authority replacement |
| AX-SPU-001 | `initializeSaveProfileUi` | APPROVED | serialized named-slot Save/Load/Delete UI ownership |
| AX-SPU-002 | `refreshSaveProfileUi` | APPROVED | explicit current save metadata republish |
| AX-SPU-003 | `destroySaveProfileUi` | APPROVED | exact listeners and borrowed callback/authority release |
| AX-FLG-001 | `createCampaignFlagAuthority` | APPROVED | typed lifetime/reset-declared flag authority compilation |
| AX-FLG-002 | `setCampaignFlag` | APPROVED | optimistic atomic typed write with provenance |
| AX-FLG-003 | `readCampaignFlagSnapshot` | APPROVED | deeply immutable stable current flag snapshot |
| AX-FLG-004 | `readCampaignFlagHistory` | APPROVED | bounded newest matching provenance history |
| AX-FLG-005 | `resetCampaignFlags` | APPROVED | declared-boundary atomic reset with provenance |
| AX-FLG-006 | `destroyCampaignFlagAuthority` | APPROVED | exact values, definitions and history release |
| AX-FLG-007 | `readCampaignFlagBranches` | APPROVED | stable lifetime/value/change/source branch projection |
| AX-FLG-008 | `findCampaignFlagReferences` | APPROVED | bounded project-text reference projection per declared flag |
| AX-FLG-009 | `replaceCampaignFlagSnapshot` | APPROVED | optimistic exact-key typed snapshot restore with provenance |
| AX-FUI-001 | `initializeCampaignFlagsUi` | APPROVED | generic typed flag table and boundary reset UI ownership |
| AX-FUI-002 | `refreshCampaignFlagsUi` | APPROVED | explicit current flag state republish |
| AX-FUI-003 | `destroyCampaignFlagsUi` | APPROVED | exact listeners and borrowed authority release |
| AX-DER-001 | `compileDerivedValueGraph` | APPROVED | bounded typed acyclic numeric expression graph compilation |
| AX-DER-002 | `evaluateDerivedValueGraph` | APPROVED | deterministic finite snapshot expression evaluation |
| AX-DER-003 | `copyDerivedValueDefinitions` | APPROVED | independently owned definition snapshot for persistence/editor use |
| AX-DER-004 | `destroyDerivedValueGraph` | APPROVED | exact compiled lookup release |
| AX-DER-005 | `encodeDerivedValueDefinitions` | APPROVED | canonical validated definition encoding |
| AX-DER-006 | `decodeDerivedValueDefinitions` | APPROVED | canonical decode, deep freeze and candidate compilation |
| AX-DER-007 | `profileDerivedValueGraph` | APPROVED | identity-cached values with deterministic order and operation count |
| AX-DER-008 | `explainDerivedValueGraph` | APPROVED | stable per-node value, typed dependency and operation explanations |
| AX-DER-009 | `evaluateDerivedValueGraphIncremental` | APPROVED | exact changed-source transitive recomputation frontier and reuse receipt |
| AX-DEX-001 | `initializeDerivedValueEditorUi` | APPROVED | candidate-first JSON expression editor ownership |
| AX-DEX-002 | `replaceDerivedValueEditorDefinitions` | APPROVED | validated active editor graph replacement |
| AX-DEX-003 | `readDerivedValueEditorDefinitions` | APPROVED | independently owned current editor definition snapshot |
| AX-DEX-004 | `destroyDerivedValueEditorUi` | APPROVED | exact listener, callback and compiled graph release |
| AX-PRJ-069 | `commitWorkspaceDerivedValues` | APPROVED | journaled checkpoint-first canonical derived-value replacement |
| AX-PRJ-070 | `copyWorkspaceDerivedValues` | APPROVED | independently decoded validated current derived definitions |
| AX-PRJ-079 | `commitWorkspaceEnvironmentProfile` | APPROVED | journaled checkpoint-first canonical World environment replacement |
| AX-PRJ-097 | `encodeEventNodeRuntimeSection` | APPROVED | canonical stable-node Event runtime authority encoding |
| AX-PRJ-098 | `decodeEventNodeRuntimeSection` | APPROVED | independently compiled Event runtime authority restoration |
| AX-PRJ-080 | `copyWorkspaceEnvironmentProfile` | APPROVED | independently decoded validated authored environment definition |
| AX-PRJ-083 | `commitWorkspaceSceneLights` | APPROVED | journaled checkpoint-first canonical World scene-light replacement |
| AX-PRJ-084 | `copyWorkspaceSceneLights` | APPROVED | independently decoded validated current scene-light definitions |
| AX-TER-031 | `compileProceduralBiomeGraph` | APPROVED | bounded immutable height/slope biome-channel graph compilation |
| AX-TER-032 | `writeProceduralBiomePixel` | APPROVED | allocation-free deterministic normalized biome tint evaluation into caller RGBA8 |
| AX-TER-033 | `bakeProceduralBiomePreview` | APPROVED | bounded caller-owned height/slope grid to complete RGBA8 texture publication |
| AX-TER-034 | `copyProceduralBiomeGraphDefinition` | APPROVED | independently owned deeply frozen biome graph definition snapshot |
| AX-TER-035 | `destroyProceduralBiomeGraph` | APPROVED | exact compiled biome layer storage release and owner closure |
| AX-GEN-029 | `composeIndoorAuthoringProducts` | APPROVED | immutable room/corridor/door/stair/floor/collision/navigation summary from verified scene-plan snapshot |
| AX-GEN-030 | `composeIndoorLightingProbes` | APPROVED | bounded deterministic room-centroid probe placement with floor and portal-degree metadata |
| AX-GEN-031 | `composeIndoorRoomTranslationEdit` | APPROVED | immutable semantic generated-room translation candidate with synchronized bounds and paired portals |
| AX-GEN-032 | `assignEditedIndoorScenePlan` | APPROVED | authentic assigned-plan replacement from validated semantic edit with stable entity IDs and recomputed identity |
| AX-TBL-001 | `createDataTable` | APPROVED | bounded typed schema and stable-row authority compilation |
| AX-TBL-002 | `commitDataTableRow` | APPROVED | optimistic atomic validated row insert/replacement |
| AX-TBL-003 | `removeDataTableRow` | APPROVED | optimistic stable-ID row removal |
| AX-TBL-004 | `readDataTableWindow` | APPROVED | immutable stable-order bounded virtualization window |
| AX-TBL-005 | `exportDataTable` | APPROVED | canonical schema and row export |
| AX-TBL-006 | `importDataTable` | APPROVED | canonical candidate-validated atomic table replacement |
| AX-TBL-007 | `destroyDataTable` | APPROVED | exact schema and retained row release |
| AX-TBL-008 | `createDataTableFromBytes` | APPROVED | canonical schema/row-validated table restoration |
| AX-TBL-009 | `commitDataTableRows` | APPROVED | bounded generation-checked atomic bulk row upsert |
| AX-TBL-010 | `diffDataTableBytes` | APPROVED | stable added/removed/changed row identity diff against portable bytes |
| AX-TBL-011 | `copyDataTableColumns` | APPROVED | immutable authored column schema projection for friendly record forms |
| AX-TBL-012 | `exportDataTableCsv` | APPROVED | deterministic formula-safe UTF-8 CSV export with stable row and column order |
| AX-TBE-001 | `initializeDataTableEditorUi` | APPROVED | bounded-window import/export table editor ownership |
| AX-TBE-002 | `refreshDataTableEditorUi` | APPROVED | explicit current virtualized window republish |
| AX-TBE-003 | `destroyDataTableEditorUi` | APPROVED | exact listeners and borrowed table release |
| AX-TBE-004 | `applyDataTableEditorRow` | APPROVED | validated spreadsheet row upsert with exact generation receipt |
| AX-TBE-005 | `removeDataTableEditorRow` | APPROVED | stable-ID spreadsheet row removal receipt |
| AX-TBE-006 | `previewDataTableEditorDiff` | APPROVED | non-mutating portable table diff preview |
| AX-PRJ-071 | `commitWorkspaceDataTable` | APPROVED | journaled checkpoint-first canonical table replacement |
| AX-PRJ-072 | `copyWorkspaceDataTable` | APPROVED | independently validated current table authority restoration |
| AX-GSC-001 | `compileGenericSchema` | APPROVED | bounded versioned descriptor and migration compilation |
| AX-GSC-002 | `validateGenericSchemaValue` | APPROVED | exact deeply owned typed value validation |
| AX-GSC-003 | `copyGenericSchemaDefinition` | APPROVED | independently owned schema definition snapshot |
| AX-GSC-004 | `migrateGenericSchemaValue` | APPROVED | contiguous isolated migration and target validation |
| AX-GSC-005 | `encodeGenericSchemaValue` | APPROVED | canonical validated value encoding |
| AX-GSC-006 | `decodeGenericSchemaValue` | APPROVED | bounded canonical decode and typed validation |
| AX-GSC-007 | `destroyGenericSchema` | APPROVED | exact retained schema release |
| AX-GSP-001 | `encodeGenericSchemaDefinition` | APPROVED | canonical compiled portable schema encoding |
| AX-GSP-002 | `decodeGenericSchemaDefinition` | APPROVED | bounded deep-frozen portable schema decode/compile |
| AX-GSE-001 | `initializeGenericSchemaEditorUi` | APPROVED | candidate-first portable JSON schema editor ownership |
| AX-GSE-002 | `replaceGenericSchemaEditorDefinition` | APPROVED | validated active editor schema replacement |
| AX-GSE-003 | `readGenericSchemaEditorDefinition` | APPROVED | independently owned editor schema snapshot |
| AX-GSE-004 | `destroyGenericSchemaEditorUi` | APPROVED | exact listener, callback and schema release |
| AX-PRJ-073 | `commitWorkspaceGenericSchema` | APPROVED | journaled checkpoint-first portable schema replacement |
| AX-PRJ-074 | `copyWorkspaceGenericSchema` | APPROVED | independently decoded and compiled current schema definition |
| AX-SCP-001 | `compileDeclaredScopes` | APPROVED | bounded schema-linked lifetime/reset/migration policy compilation |
| AX-SCP-002 | `copyDeclaredScopes` | APPROVED | independently owned stable declaration snapshot |
| AX-SCP-003 | `queryScopeReset` | APPROVED | stable IDs matching an explicit reset boundary |
| AX-SCP-004 | `migrateDeclaredScopeRecord` | APPROVED | portable contiguous non-mutating record migration |
| AX-SCP-005 | `encodeDeclaredScopes` | APPROVED | canonical portable scope policy encoding |
| AX-SCP-006 | `decodeDeclaredScopes` | APPROVED | bounded canonical policy decode and compilation |
| AX-SCP-007 | `destroyDeclaredScopes` | APPROVED | exact retained policy lookup release |
| AX-SCE-001 | `initializeDeclaredScopeEditorUi` | APPROVED | candidate-first portable scope JSON editor ownership |
| AX-SCE-002 | `replaceDeclaredScopeEditorDefinitions` | APPROVED | validated active scope authority replacement |
| AX-SCE-003 | `readDeclaredScopeEditorDefinitions` | APPROVED | independently owned current scope definitions |
| AX-SCE-004 | `destroyDeclaredScopeEditorUi` | APPROVED | exact listener, callback and authority release |
| AX-PRJ-075 | `commitWorkspaceDeclaredScopes` | APPROVED | journaled checkpoint-first portable scope replacement |
| AX-PRJ-076 | `copyWorkspaceDeclaredScopes` | APPROVED | independently decoded current scope declarations |
| AX-DSF-001 | `compileDataSafetyPolicy` | APPROVED | bounded privacy/export/budget policy compilation |
| AX-DSF-002 | `auditDataSafetyValue` | APPROVED | iterative hostile graph and resource-budget audit |
| AX-DSF-003 | `projectDataSafetyExport` | APPROVED | audited include/redact/omit export projection |
| AX-DSF-004 | `copyDataSafetyPolicies` | APPROVED | independently owned policy metadata snapshot |
| AX-DSF-005 | `destroyDataSafetyPolicy` | APPROVED | exact retained policy lookup release |
| AX-DPS-001 | `initializeDataSafetyDiagnosticsUi` | APPROVED | value-free privacy and budget diagnostics UI ownership |
| AX-DPS-002 | `refreshDataSafetyDiagnosticsUi` | APPROVED | explicit current safety audit republish |
| AX-DPS-003 | `destroyDataSafetyDiagnosticsUi` | APPROVED | exact borrowed policy/value callback release |
| AX-REF-001 | `compileReferenceFinder` | APPROVED | bounded explicit cross-domain edge/index compilation |
| AX-REF-002 | `queryIncomingReferences` | APPROVED | immutable stable incoming edge query |
| AX-REF-003 | `queryOutgoingReferences` | APPROVED | immutable stable outgoing edge query |
| AX-REF-004 | `queryUnresolvedReferences` | APPROVED | immutable stable unresolved edge query |
| AX-REF-005 | `destroyReferenceFinder` | APPROVED | exact retained index release |
| AX-RFU-001 | `initializeReferenceFinderUi` | APPROVED | text-safe reference query and navigation UI ownership |
| AX-RFU-002 | `showReferenceFinderQuery` | APPROVED | explicit incoming/outgoing/unresolved query presentation |
| AX-RFU-003 | `setReferenceFinderPublisher` | APPROVED | nullable domain/source deep-link boundary |
| AX-RFU-004 | `destroyReferenceFinderUi` | APPROVED | exact listeners and borrowed finder/publisher release |
| AX-LCT-001 | `compileLocalizationCatalog` | APPROVED | bounded locale/message/plain-template catalog compilation |
| AX-LCT-002 | `formatCatalogMessage` | APPROVED | exact-argument fallback-aware plain-text formatting |
| AX-LCT-003 | `copyLocalizationCatalog` | APPROVED | independently owned catalog definition snapshot |
| AX-LCT-004 | `encodeLocalizationCatalog` | APPROVED | canonical portable catalog encoding |
| AX-LCT-005 | `decodeLocalizationCatalog` | APPROVED | bounded canonical catalog decode and compilation |
| AX-LCT-006 | `destroyLocalizationCatalog` | APPROVED | exact retained message index release |
| AX-LCT-007 | `localizeDataPresentation` | APPROVED | immutable localized text with preserved progress/visibility |
| AX-LCT-008 | `composeLocalizationReferenceEdges` | APPROVED | explicit typed localization edges and known-key target catalog |
| AX-CAP-001 | `compileLocalizedCaptionTrack` | APPROVED | bounded immutable localized caption timeline compilation |
| AX-CAP-002 | `resolveLocalizedCaptions` | APPROVED | deterministic active-cue lookup and localized text resolution |
| AX-CAP-003 | `copyLocalizedCaptionCues` | APPROVED | independently owned caption cue snapshot |
| AX-CAP-004 | `destroyLocalizedCaptionTrack` | APPROVED | exact retained caption timeline release |
| AX-CAP-005 | `encodeLocalizedCaptionTrack` | APPROVED | canonical bounded portable caption encoding |
| AX-CAP-006 | `decodeLocalizedCaptionTrack` | APPROVED | defensive bounded caption decoding and compilation |
| AX-CAP-007 | `composeLocalizedCaptionReferenceEdges` | APPROVED | typed cue-to-message reference edges for missing-key diagnostics |
| AX-CPE-001 | `initializeLocalizedCaptionEditorUi` | APPROVED | candidate-first subtitle list and locale/time preview ownership |
| AX-CPE-002 | `replaceLocalizedCaptionEditorCues` | APPROVED | validated active subtitle replacement |
| AX-CPE-003 | `replaceLocalizedCaptionEditorCatalog` | APPROVED | validated localization preview catalog replacement |
| AX-CPE-004 | `readLocalizedCaptionEditorCues` | APPROVED | independently owned subtitle cue snapshot |
| AX-CPE-005 | `focusLocalizedCaptionCue` | APPROVED | stable cue deep-link and preview-time selection |
| AX-CPE-006 | `destroyLocalizedCaptionEditorUi` | APPROVED | exact listener, track and callback release |
| AX-PRJ-085 | `commitWorkspaceLocalizedCaptions` | APPROVED | journaled checkpoint-first canonical subtitle replacement |
| AX-PRJ-086 | `copyWorkspaceLocalizedCaptions` | APPROVED | independently decoded current subtitle cue list |
| AX-ITM-001 | `compileItemCatalog` | APPROVED | bounded immutable generic item-definition compilation |
| AX-ITM-002 | `queryItemDefinition` | APPROVED | durable-ID or authoring-key item lookup with owned result |
| AX-ITM-003 | `copyItemDefinitions` | APPROVED | stable independently owned item catalog snapshot |
| AX-ITM-004 | `encodeItemCatalog` | APPROVED | canonical bounded portable item catalog encoding |
| AX-ITM-005 | `decodeItemCatalog` | APPROVED | hostile-input-bounded item catalog decoding and compilation |
| AX-ITM-006 | `destroyItemCatalog` | APPROVED | exact retained item index release |
| AX-LCE-001 | `initializeLocalizationCatalogEditorUi` | APPROVED | candidate-first catalog editor and locale preview ownership |
| AX-LCE-002 | `replaceLocalizationCatalogEditorDefinition` | APPROVED | validated active editor catalog replacement |
| AX-LCE-003 | `readLocalizationCatalogEditorDefinition` | APPROVED | independently owned editor catalog snapshot |
| AX-LCE-004 | `destroyLocalizationCatalogEditorUi` | APPROVED | exact listeners, callback and catalog release |
| AX-PRJ-081 | `commitWorkspaceLocalizationCatalog` | APPROVED | journaled checkpoint-first canonical localization replacement |
| AX-PRJ-082 | `copyWorkspaceLocalizationCatalog` | APPROVED | independently decoded current localization definition |
| AX-APP-368 | `bindRuntimeDocumentPlayAuthorities` | APPROVED | immutable typed World/Asset Play snapshot binding |
| AX-APP-369 | `replaceRuntimeDocumentPlayAuthorities` | APPROVED | validated live Play authority snapshot replacement |
| AX-APP-370 | `reviewRuntimeDocumentAuthorityChanges` | APPROVED | stable entity/asset-ID World and Asset change review |
| AX-APP-371 | `composeRuntimeDocumentSelectedAuthorityChanges` | APPROVED | candidate-first selected World/Asset record composition |
| AX-APP-372 | `addSemanticInputAlternative` | APPROVED | candidate-first live equivalent-source resolver replacement |
| AX-INP-022 | `composeAuthoredSemanticAccessibilityAlternative` | APPROVED | validated equivalent physical-source binding composition |
| AX-APP-376 | `captureSemanticUiPhysical` | APPROVED | authenticated touch/assistive physical-value routing through the live semantic resolver |
| AX-APP-378 | `composeCustomizedProjectTemplateDescriptor` | APPROVED | validated genre-neutral title and summary candidate composition |
| AX-APP-380 | `setGameAiCoordinatorSchedulingBudget` | APPROVED | bounded live AI scheduler budget publication and snapshot receipt |
| AX-FLW-019 | `assessGameFlowRouteCompleteness` | APPROVED | exact authored scene/ending intent coverage, target-scene resolution and required-route evidence |
| AX-FLW-020 | `replaceGameFlowRouteCatalog` | APPROVED | candidate-validated atomic live route-catalog replacement |
| AX-APP-381 | `initializeGameFlowRouteEditorUi` | APPROVED | visible JSON route editing, authoritative completeness validation and persisted publication |
| AX-APP-382 | `destroyGameFlowRouteEditorUi` | APPROVED | exact visible route editor listener and DOM release |
| AX-UI-007 | `resolveHudDirectionalFocus` | APPROVED | deterministic geometric directional HUD focus resolution |
| AX-SES-001 | `createApplicationSessionGroup` | APPROVED | exact Hub/Project Session/Asset Viewer teardown-boundary ownership |
| AX-SES-002 | `destroyApplicationSessionGroup` | APPROVED | reverse-order idempotent aggregate session teardown with complete failure collection |
| AX-SES-003 | `createHubApplicationSession` | APPROVED | isolated Hub construction through its authenticated owner factory |
| AX-SES-004 | `createAssetViewerApplicationSession` | APPROVED | isolated projectless Asset Viewer construction through its owner factory |
| AX-SES-005 | `createProjectApplicationSession` | APPROVED | asynchronous failure-atomic Project Session construction through its owner factory |
| AX-ACC-001 | `auditAccessibilitySurface` | APPROVED | callable frozen keyboard/label/status/touch-size/touch-action/gamepad/reduced-motion browser audit snapshot |
| AX-ACC-002 | `installAccessibilityAuditBridge` | APPROVED | install correlated document-event accessibility audit bridge for isolated browser automation worlds |
| AX-ACC-003 | `destroyAccessibilityAuditBridge` | APPROVED | idempotently remove the document-event accessibility audit bridge during runtime teardown |
| AX-APP-386 | `setCameraRigPublisher` | APPROVED | nullable authored camera-rig pose publication boundary |
| AX-PLY-036 | `createVehiclePlayOwner` | APPROVED | isolated rigid-body vehicle candidate authority |
| AX-PLY-037 | `driveVehiclePlayOwner` | APPROVED | candidate-only impulse/steering step and immutable before/after receipt |
| AX-PLY-038 | `commitVehiclePlayOwner` | APPROVED | exact prior vehicle candidate retirement |
| AX-PLY-039 | `rollbackVehiclePlayOwner` | APPROVED | exact prior rigid-body owner restoration |
| AX-PLY-040 | `destroyVehiclePlayOwner` | APPROVED | exact current/prior rigid-body teardown |
| AX-PRJ-099 | `commitWorkspaceEventNodeRuntime` | APPROVED | journaled checkpoint-first stable-node Event runtime authority replacement |
| AX-PRJ-100 | `copyWorkspaceEventNodeRuntime` | APPROVED | independently decoded current Event runtime authority |
| AX-EVT-049 | `createAuthoredEventPlayOwner` | APPROVED | Play-isolated lowering and ownership of authored Event execution |
| AX-EVT-050 | `publishAuthoredEventConditions` | APPROVED | generation-fenced live data, input and contact condition publication |
| AX-EVT-051 | `readAuthoredEventConditions` | APPROVED | independent immutable live condition snapshot |
| AX-EVT-052 | `serviceAuthoredEventPlayOwner` | APPROVED | bounded due-event service through reversible typed effect lanes |
| AX-EVT-053 | `destroyAuthoredEventPlayOwner` | APPROVED | exact runtime, condition and preparer authority teardown |
| AX-APP-393 | `setEventAuthoringSelectionPublisher` | APPROVED | selected stable-node publication without DOM discovery |
| AX-APP-394 | `selectEventRuntimeRowNode` | APPROVED | stable-node binding of visible structured runtime fields |
| AX-APP-395 | `readEventRuntimeRowRecords` | APPROVED | canonical complete stable-node runtime authority snapshot |
| AX-APP-397 | `replaceEventRuntimeRowNodes` | APPROVED | candidate-first exact authored-node coverage synchronization |
| AX-EVT-054 | `publishLiveEventConditionSources` | APPROVED | complete owned inventory/animation/AI/scene/contact/input/clock condition publication |
| AX-EVT-055 | `createReversibleActionEffectAuthority` | APPROVED | reversible VFX, AI-command, checkpoint-intent and cinematic-intent owner |
| AX-EVT-056 | `readReversibleActionSnapshot` | APPROVED | immutable active action intent and generation receipt |
| AX-EVT-057 | `destroyReversibleActionEffectAuthority` | APPROVED | exact action intent authority teardown |
| AX-EVT-058 | `createRoutedActionEffectAuthority` | APPROVED | typed action dispatch to exact reversible authorities |
| AX-EVT-059 | `eraseTypedActionEffectAuthority` | APPROVED | closure-owned safe token erasure for heterogeneous action routing |
| AX-APP-443 | `setAssetViewerDebugOverlay` | APPROVED | callable skeleton, weight, LOD and collision viewport-overlay selection |
| AX-ADB-081 | `compileAssetVariantRecipe` | APPROVED | explicit safe/balanced/showcase and none/RLE derivation policy |
| AX-ADB-082 | `deriveAssetVariant` | APPROVED | caller-owned deterministic none or bounded RLE artifact derivation |
| AX-ADB-083 | `createAssetDerivedCache` | APPROVED | byte-budgeted deterministic derived artifact owner |
| AX-ADB-084 | `putAssetDerivedCache` | APPROVED | candidate-first source-hash and recipe-keyed cache replacement |
| AX-ADB-085 | `copyAssetDerivedCacheEntry` | APPROVED | independent derived artifact bytes or null miss |
| AX-ADB-086 | `copyAssetDerivedCacheReceipts` | APPROVED | frozen sorted cache records for agents and UI |
| AX-ADB-087 | `encodeAssetDerivedCache` | APPROVED | canonical AXDDC1 project persistence encoding |
| AX-ADB-088 | `destroyAssetDerivedCache` | APPROVED | deterministic cache byte and record teardown |
| AX-ADB-089 | `decodeAssetDerivedCache` | APPROVED | hostile canonical AXDDC1 project persistence decoding |
| AX-APP-444 | `copyAssetLibraryDerivedCacheReceipts` | APPROVED | frozen platform/compression cache records for automation |
| AX-APP-445 | `encodeAssetLibraryDerivedCache` | APPROVED | independent canonical current Asset Library AXDDC1 bytes |
| AX-APP-446 | `replaceAssetLibraryDerivedCache` | APPROVED | candidate-first exact derived-cache restoration |
| AX-PRJ-107 | `commitWorkspaceAssetDerivedCache` | APPROVED | journaled atomic AXDDC1 project Asset replacement |
| AX-PRJ-108 | `copyWorkspaceAssetDerivedCache` | APPROVED | validated independent AXDDC1 project snapshot |
| AX-WLD-055 | `propagateWorldPrefabSelection` | APPROVED | atomic named-variant asset update preserving sparse overrides |
| AX-WLD-056 | `unpackWorldPrefabSelection` | APPROVED | atomic selected-instance detachment into ordinary entities |
| AX-WLD-062 | `validateWorldSceneAuthorityV2` | APPROVED | exact Scene authority with complete durable component-instance identity ledger |
| AX-WLD-063 | `encodeWorldSceneAuthorityV2` | APPROVED | canonical Scene-v2 authority persistence without changing legacy Scene bytes |
| AX-WLD-064 | `decodeWorldSceneAuthorityV2` | APPROVED | bounded canonical Scene-v2 decode and complete-ledger validation |
| AX-WLD-065 | `migrateWorldSceneDocumentV1` | APPROVED | reproducible project-namespaced UUIDv8 component identity enrichment with receipt |
| AX-WLD-066 | `queryWorldComponentIdentity` | APPROVED | typed stable component-ID lookup by durable entity and component-kind locator |
| AX-WLD-067 | `createWorldSceneReferenceResources` | APPROVED | reorder-stable Scene, Entity, and component resources and ownership edges for project closure |
| AX-APP-452 | `applyAssetLibraryBulkOperation` | APPROVED | atomic filtered rename/move/source-status publication with frozen receipt |
| AX-APP-453 | `encodeAssetLibraryOperations` | APPROVED | canonical AXASSETOPS1 editor-operation persistence |
| AX-APP-454 | `replaceAssetLibraryOperations` | APPROVED | candidate-first exact bulk/source-status restoration |
| AX-APP-455 | `copyAssetLibrarySourceControl` | APPROVED | frozen sorted asset alias/folder/source-status receipts |
| AX-PRJ-109 | `commitWorkspaceAssetOperations` | APPROVED | journaled atomic AXASSETOPS1 project replacement |
| AX-PRJ-110 | `copyWorkspaceAssetOperations` | APPROVED | independent exact AXASSETOPS1 project bytes |
| AX-SRF-001 | `createDeformableSurfaceTrails` | APPROVED | bounded persistent deformable-surface trail owner |
| AX-SRF-002 | `stampSurfaceTrail` | APPROVED | spaced pressure-scaled immutable trail sampling |
| AX-SRF-003 | `stepSurfaceTrails` | APPROVED | bounded lifetime aging and deterministic expiry |
| AX-SRF-004 | `readSurfaceTrails` | APPROVED | immutable public trail snapshot |
| AX-SRF-005 | `clearSurfaceTrails` | APPROVED | exact reusable trail reset |
| AX-SRF-006 | `destroyDeformableSurfaceTrails` | APPROVED | deterministic surface-trail teardown |
| AX-CRS-001 | `createTimedScoreCourse` | APPROVED | validated generic timed score-course owner |
| AX-CRS-002 | `startTimedScoreCourse` | APPROVED | ready-to-running course transition |
| AX-CRS-003 | `advanceTimedScoreCourse` | APPROVED | bounded distance/time advancement and outcomes |
| AX-CRS-004 | `awardCourseTrick` | APPROVED | feature-weighted landed trick combo scoring |
| AX-CRS-005 | `restartTimedScoreCourse` | APPROVED | atomic course state reset |
| AX-CRS-006 | `readTimedScoreCourse` | APPROVED | immutable course snapshot |
| AX-CRS-007 | `destroyTimedScoreCourse` | APPROVED | deterministic course teardown |
| AX-BLD-001 | `validatePoolNavigation` | APPROVED | exact dry-deck, starting-block, swim-lane and pool-edge transition contract |
| AX-BLD-002 | `validatePoolAssetEvidence` | APPROVED | requires three authentic skins, fifteen semantic clips and stable pool/navigation nodes |
| AX-BLD-003 | `createPoolRace` | APPROVED | frozen selected-swimmer presentation state with authentic semantic clip binding |
| AX-BLD-004 | `advancePoolRace` | APPROVED | deterministic walk/dive/swim/finish/get-out/podium progression receipt |
| AX-BLD-005 | `previewBlenderPatch` | APPROVED | revision/digest/stable-ID fenced Blender patch preview without publication |
| AX-BLD-006 | `commitBlenderPatch` | APPROVED | atomic adoption of an exact previously validated Blender patch preview |
| AX-BLD-007 | `assessPoolBudget` | APPROVED | exact Safe/Balanced/Showcase pool asset budget findings |
| AX-BLD-008 | `compileCharacterAnimationRoleMap` | APPROVED | atomic multi-character semantic clip mapping with ambiguity and skeleton-compatibility findings |
| AX-BLD-009 | `assessBlenderSceneReadiness` | APPROVED | actionable identity, axes, rig, camera, bounds, decoded-image and particle pre-publication gate |
| AX-APP-467 | `initializeBlenderPoolWorkbenchUi` | APPROVED | visible authentic rig/clip/navigation/material inspection and pool presentation controls |
| AX-APP-468 | `destroyBlenderPoolWorkbenchUi` | APPROVED | exact pool workbench listener and DOM teardown |
| AX-APP-469 | `setBlenderPoolWorkbenchPublisher` | APPROVED | nullable authentic pool Asset Library and viewport publication boundary |
| AX-APP-470 | `setBlenderPoolRacePublisher` | APPROVED | nullable semantic pool phase to live animation/camera publication boundary |
| AX-SNO-001 | `sampleSummitTerrain` | APPROVED | deterministic bounded downhill heightfield with rollers and authored jump lips |
| AX-SNO-002 | `createSummitRushState` | APPROVED | frozen deterministic downhill race initial state |
| AX-SNO-003 | `advanceSummitRush` | APPROVED | bounded carving, jump, rail, combo, checkpoint and paired-edge deformation simulation |
| AX-SNO-004 | `formatSummitTime` | APPROVED | stable downhill HUD race-clock formatting |
| AX-APP-471 | `initializeSummitRushUi` | APPROVED | title-launched HUD and semantic input owner publishing into the Axiom SceneEngine world |
| AX-APP-573 | `bindCompiledSummitRushRuntime` | APPROVED | exact four-domain compiled Summit Rush authority binding for shared editor and standalone runtime |
| AX-APP-574 | `initializeCompiledSummitRushUi` | APPROVED | shared Summit Rush HUD/input runtime initializer used by editor-hosted and portable runtime hosts |
| AX-PRJ-192 | `validateProjectRuntimeBundle` | APPROVED | immutable project-specific reachable runtime module and blob closure boundary |
| AX-PRJ-193 | `start` | APPROVED | offline Summit Rush GLB, shared SceneEngine, gameplay UI and graphical-ready standalone entry |
| AX-TOOL-BLD-004 | `buildProjectRuntimeClosure` | APPROVED | deterministic compiled production dependency closure rewriting with reachable runtime blobs |
| AX-TOOL-BLD-005 | `buildSummitReferenceStandalone` | APPROVED | native Summit fixture compilation, graphical runtime closure and atomic standalone publication |
| AX-TOOL-CAP-001 | `validateCapabilityRequest` | APPROVED | hostile-input validation and immutable canonicalization of AXCAPREQ1 agent capability proposals |
| AX-TOOL-CAP-002 | `transitionCapabilityRequest` | APPROVED | permitted append-only capability lifecycle transition with independent approval and hashed evidence receipt |
| AX-TOOL-CAP-003 | `loadValidatedCapabilityManifests` | APPROVED | strict explicit capability loading with registry parity, evidence freshness, facade, dependency, and cycle verification |
| AX-TOOL-CAP-004 | `publishCapabilityRequest` | APPROVED | collision-safe staged request and request-created receipt publication with canonical request hash |
| AX-TOOL-CAP-005 | `scaffoldCapabilityCandidate` | APPROVED | hash-fenced isolated experimental candidate package and append-only scaffold receipt publication |
| AX-TOOL-CAP-006 | `publishCapabilityTransition` | APPROVED | full immutable receipt-chain replay before collision-safe lifecycle transition append |
| AX-TOOL-CAP-007 | `readCapabilityRequestState` | APPROVED | immutable current capability state derived only by canonical full-chain replay and request-hash verification |
| AX-TOOL-CAP-008 | `verifyCapabilityCandidateEvidence` | APPROVED | verified-state, gate, planned-evidence, hash, benchmark, and baseline-regression approval review |
| AX-TOOL-CAP-009 | `approveCapabilityCandidate` | APPROVED | independently reviewed exact-evidence approval append without candidate production publication |
| AX-TOOL-CAP-015 | `loadValidatedCapabilityEvidence` | APPROVED | per-capability immutable manifest, artifact, gate, benchmark, provenance, and stale-hash verification |
| AX-TOOL-CAP-016 | `validateCapabilityProjectLockV2` | APPROVED | canonical Project-ID-bound capability lock with revision and exact evidence/file hashes |
| AX-TOOL-CAP-017 | `adoptPublishedCapabilityV2` | APPROVED | repeatable multi-project revision-fenced adoption of one approved publication with independent receipts |
| AX-TOOL-CAP-018 | `recoverCapabilityPublication` | APPROVED | journal-verified completion or inverse restoration after interrupted capability publication |
| AX-TOOL-CAP-019 | `composeCapabilityEvidenceComparison` | APPROVED | deterministic artifact, gate, benchmark, and creator-risk comparison without mutating approval evidence |
| AX-TOOL-CAP-020 | `resolveApprovedProjectCapabilityLock` | APPROVED | exact portable Manifest-v2 capability pins resolved only through current explicit catalog entries and byte-verified production evidence |
| AX-TOOL-CAP-021 | `authorizeCapabilityLifecycleAction` | APPROVED | role, independent-review, session expiry, reauthentication, CSRF, state, sequence, evidence, publication, and writable-Project authorization decision |
| AX-TOOL-CAP-022 | `createCapabilityLifecycleSessionHost` | APPROVED | startup-configured canonical local-development principal, one-use bootstrap authority, and private in-memory session owner |
| AX-TOOL-CAP-023 | `exchangeCapabilityLifecycleBootstrap` | APPROVED | one-use bootstrap exchange into opaque HttpOnly-cookie material, JS-memory CSRF, bounded expiry, and honest local assurance |
| AX-TOOL-CAP-024 | `authenticateCapabilityLifecycleSession` | APPROVED | opaque cookie, CSRF, absolute expiry, and thirty-minute idle validation into immutable authorization session evidence |
| AX-TOOL-CAP-025 | `destroyCapabilityLifecycleSessionHost` | APPROVED | idempotent session invalidation and bootstrap-hash zeroization |
| AX-TOOL-CAP-010 | `publishApprovedCapability` | APPROVED | reviewed-plan, complete-set, bounded rollback-safe engine capability publication with explicit-manifest reload |
| AX-TOOL-CAP-011 | `adoptPublishedCapability` | APPROVED | fresh-publication exact version/hash project lock, adoption receipt, and adopted lifecycle transaction with rollback |
| AX-TOOL-CAP-013 | `prepareCapabilityPublication` | APPROVED | verified-candidate generator for reviewed runtime/test/manifest plus derived facade, registry, catalog, import map, and allowlist publication set |
| AX-AST-109 | `createAssetSmartCollectionAuthority` | APPROVED | bounded editor-only stable-ID saved-query authority |
| AX-AST-110 | `requestAssetSmartCollectionCommand` | APPROVED | canonical failure-atomic create, rename, replace-query, duplicate, and delete commands with frozen receipts |
| AX-AST-111 | `copyAssetSmartCollectionSnapshot` | APPROVED | independently owned revisioned smart-collection snapshot |
| AX-AST-112 | `resolveAssetSmartCollection` | APPROVED | deterministic catalog-generation-fenced query resolution to sorted stable Asset IDs |
| AX-AST-113 | `encodeAssetSmartCollections` | APPROVED | bounded portable editor-organization query document |
| AX-AST-114 | `decodeAssetSmartCollections` | APPROVED | defensive smart-collection document decode and normalization |
| AX-AST-115 | `replaceAssetSmartCollections` | APPROVED | candidate-first complete authority replacement |
| AX-AST-116 | `destroyAssetSmartCollectionAuthority` | APPROVED | idempotent owner teardown and retained-state release |
| AX-AST-117 | `matchAssetReimportFiles` | APPROVED | deterministic embedded-ID, exact-source-name, unique normalized-name, and review-only display-name replacement matching without visual-order guessing |
| AX-AST-118 | `readEmbeddedAxiomAssetId` | APPROVED | bounded GLB root/scene/node extras identity reader with invalid and conflicting ID rejection |
| AX-AST-119 | `createAssetValidationEvidenceAuthority` | APPROVED | bounded editor evidence owner with revisioned private records |
| AX-AST-120 | `commitAssetValidationEvidence` | APPROVED | revision-fenced candidate-first batch evidence publication keyed by stable Asset ID, source hash, artifact key, and validator version |
| AX-AST-121 | `copyAssetValidationEvidence` | APPROVED | deeply owned deterministic validation evidence snapshot |
| AX-AST-122 | `resolveCurrentAssetValidationEvidence` | APPROVED | exact source/artifact-key current-evidence lookup that makes changed assets unvalidated |
| AX-AST-123 | `encodeAssetValidationEvidence` | APPROVED | canonical bounded editor validation evidence artifact |
| AX-AST-124 | `decodeAssetValidationEvidence` | APPROVED | defensive canonical evidence decode with hostile and noncanonical rejection |
| AX-AST-125 | `replaceAssetValidationEvidence` | APPROVED | candidate-first complete evidence authority replacement |
| AX-AST-126 | `destroyAssetValidationEvidenceAuthority` | APPROVED | idempotent validation evidence teardown |
| AX-APP-488 | `copyAssetLibraryValidationEvidence` | APPROVED | Asset workspace evidence save projection |
| AX-APP-489 | `encodeAssetLibraryValidationEvidence` | APPROVED | canonical Asset workspace evidence encoding |
| AX-APP-490 | `replaceAssetLibraryValidationEvidence` | APPROVED | project-open evidence replacement and honest current/stale badge refresh |
| AX-PRJ-117 | `commitWorkspaceAssetValidationEvidence` | APPROVED | journaled checkpoint-first editor validation evidence persistence |
| AX-PRJ-118 | `copyWorkspaceAssetValidationEvidence` | APPROVED | independently decoded current validation evidence project section |
| AX-AST-127 | `composeAssetExportPlan` | APPROVED | deterministic catalog-generation-fenced dependency closure, dependency-first order, stable-ID paths, and selected-only exclusion findings |
| AX-AST-128 | `prepareAssetExportPackage` | APPROVED | bounded exact-source hash verification and canonical self-describing package construction without destination mutation |
| AX-AST-129 | `verifyAssetExportPackage` | APPROVED | independent canonical manifest, identity, topology, bounds, containment, and payload hash verification |
| AX-AST-130 | `openVerifiedAssetPackage` | APPROVED | verify-first package opening with independently owned manifest records and exact source bytes |
| AX-AST-131 | `createAssetProvenanceManifest` | APPROVED | bounded stable-ID/source-hash provenance and license authority with deterministic ownership and ordering |
| AX-AST-132 | `encodeAssetProvenanceManifest` | APPROVED | canonical bounded portable provenance document without host paths or timestamps |
| AX-AST-133 | `decodeAssetProvenanceManifest` | APPROVED | defensive canonical UTF-8 provenance decode with hostile input rejection |
| AX-AST-134 | `resolveAssetPackageRights` | APPROVED | deterministic source-hash-fenced package rights projection with explicit missing, stale, unknown, redistribution, and attribution blockers |
| AX-AST-135 | `createAssetPackageRightsEvidence` | APPROVED | canonical provenance-revision and exact-package hash evidence emitted only when every packaged source is redistributable and attributed |
| AX-AST-136 | `verifyAssetPackageRightsEvidence` | APPROVED | independent canonical rights evidence verification against exact package, plan, source identities, and hashes |
| AX-AST-137 | `composeAssetPackageImportPlan` | APPROVED | verify-first destination plan that preserves free stable IDs, reuses only identical records, and requires explicit collision remaps |
| AX-AST-138 | `verifyAssetPackageImportPlanCurrent` | APPROVED | destination-generation and action precondition fence before an import transaction may begin |
| AX-AST-139 | `createAssetPackageImportReceipt` | APPROVED | immutable exact package, rights, generation, stable-ID mapping, action, and two-owner commit evidence |
| AX-AST-140 | `encodeAssetPackageImportReceipt` | APPROVED | canonical bounded durable import receipt bytes |
| AX-AST-141 | `decodeAssetPackageImportReceipt` | APPROVED | defensive canonical decode with independently recomputed receipt identity |
| AX-AST-142 | `verifyAssetPackageImportReceipt` | APPROVED | exact package and rights evidence binding plus imported/reused outcome projection |
| AX-APP-491 | `previewAssetLibraryPackageExport` | APPROVED | shared creator/agent exact selection package plan with required dependencies and byte budget |
| AX-APP-492 | `exportAssetLibraryPackage` | APPROVED | single-use selection/catalog-fenced package preparation plus independent verification and owned bytes receipt |
| AX-APP-496 | `copyAssetLibraryReimportDifferences` | APPROVED | read-only current-preview structural GLB before/after facts keyed by visible stable Asset ID, with explicit unavailable comparison categories |
| AX-APP-478 | `requestAssetLibrarySmartCollection` | APPROVED | UI and agent shared saved-search command boundary |
| AX-APP-479 | `copyAssetLibrarySmartCollections` | APPROVED | editor save projection of smart-collection truth |
| AX-APP-480 | `replaceAssetLibrarySmartCollections` | APPROVED | project-open replacement without cross-project query leakage |
| AX-APP-482 | `previewAssetLibrarySelectionOperation` | APPROVED | read-only exact selection/catalog/organization-fenced move, tag, favorite, and trash applicability preview with categorized stable IDs |
| AX-APP-483 | `previewAssetLibraryContentOperation` | APPROVED | read-only exact selection and catalog-fenced Validate or Selected Files export applicability preview |
| AX-APP-484 | `validateAssetLibrarySelection` | APPROVED | read-only current-published GLB validation with per-Asset-ID failures and no repair or publication claim |
| AX-APP-485 | `exportAssetLibrarySelection` | APPROVED | independently owned exact published source products for bounded Selected Files export; not a standalone or dependency-complete package |
| AX-APP-486 | `previewAssetLibraryReimport` | APPROVED | owned replacement-byte staging with stable-ID matching, validator availability, conflict review, and candidate validation before apply |
| AX-APP-487 | `applyAssetLibraryReimport` | APPROVED | explicitly non-atomic per-asset replacement using last-valid-preserving import publication and exact changed/failed/excluded receipt |
| AX-APP-481 | `createAssetLibraryQuerySelectionSnapshot` | APPROVED | shared UI/agent exact query digest, catalog generation, count, and sorted stable Asset IDs |
| AX-PRJ-115 | `commitWorkspaceAssetSmartCollections` | APPROVED | journaled checkpoint-first editor-only smart-collection persistence |
| AX-PRJ-116 | `copyWorkspaceAssetSmartCollections` | APPROVED | independently decoded current saved-query project section |
| AX-APP-472 | `projectCapabilityRequestCreatorState` | APPROVED | internal lifecycle to plain-language creator progress without premature availability claims |
| AX-APP-473 | `initializeCapabilityRequestsUi` | APPROVED | keyboard-native project Requests surface with fallback, affected item, technical disclosure, Copy ID, and retry actions |
| AX-APP-474 | `replaceCapabilityRequestsUi` | APPROVED | candidate-first bounded immutable project request projection |
| AX-APP-475 | `setCapabilityRequestsUiPublisher` | APPROVED | nullable shared action publication boundary for open, Copy ID, and retry |
| AX-APP-476 | `destroyCapabilityRequestsUi` | APPROVED | idempotent Requests listener, record, DOM, and publisher teardown |
| AX-TOOL-CAP-012 | `searchValidatedCapabilities` | APPROVED | deterministic intent/domain catalog search with exact-ID precedence, ranked reasons, and catalog-hash receipt |
| AX-TOOL-CAP-014 | `evaluateValidatedCapabilityCompositions` | APPROVED | bounded rejected-composition evidence resolved from exact near matches, catalog/search hashes, typed blocking constraints, and deterministic evidence hash |
| AX-APP-477 | `applyAssetLibrarySelectionOperation` | APPROVED | current-preview-only atomic Asset-ID move, favorite, or recoverable-trash metadata publication with exact changed/unchanged receipt |
| AX-PRJ-127 | `validateProjectManifestV2` | APPROVED | exact canonical four-domain index, stable globally unique root IDs, revision fence |
| AX-PRJ-128 | `encodeProjectManifestV2` | APPROVED | validated canonical owned manifest bytes |
| AX-PRJ-129 | `decodeProjectManifestV2` | APPROVED | bounded owned-byte decode and independent validation |
| AX-PRJ-130 | `createWorkspaceArchiveManifest` | APPROVED | bounded exact recoverable/evidence-only inventory with unique safe paths |
| AX-PRJ-131 | `encodeWorkspaceArchiveManifest` | APPROVED | canonical owned AXWORKSPACEARCHIVE1 bytes |
| AX-PRJ-132 | `decodeWorkspaceArchiveManifest` | APPROVED | bounded canonical decode with hostile-input rejection |
| AX-PRJ-133 | `verifyWorkspaceArchiveEntry` | APPROVED | exact two-path state classification and digest fence |
| AX-PRJ-134 | `prepareWorkspaceArchiveTransfer` | APPROVED | no-overwrite exact-state archive/restore plan |
| AX-PRJ-135 | `prepareWorkspaceAssetPackageImport` | APPROVED | candidate-first one-revision Asset entries, content-addressed blobs, and canonical import-receipt collection participant with abort and inverse rollback |
| AX-PRJ-136 | `validateProjectStableId` | APPROVED | exact owned typed durable identity with established-format compatibility and no guessing or rewriting |
| AX-PRJ-137 | `projectStableIdKey` | APPROVED | validated deterministic kind-qualified identity key |
| AX-PRJ-138 | `encodeProjectStableId` | APPROVED | bounded canonical owned typed-ID bytes |
| AX-PRJ-139 | `decodeProjectStableId` | APPROVED | owned-byte canonical decode with independent typed-ID validation |
| AX-PRJ-140 | `createProjectReferenceClosure` | APPROVED | deterministic revision-fenced typed reference closure with explicit missing-target and illegal-direction findings |
| AX-PRJ-141 | `assertProjectReferenceClosure` | APPROVED | commit/build gate for clean current four-domain reference closure |
| AX-PRJ-142 | `createProjectV1MigrationPlan` | APPROVED | loss-accounted real-v1 mapping with preserved payloads/extensions/blobs/IDs, explicit blockers, and source/result hashes |
| AX-PRJ-143 | `verifyProjectV1MigrationPlan` | APPROVED | independent full recomputation of a migration plan and receipt from its v1 source |
| AX-PRJ-144 | `verifyProjectV1MigrationPlanIntegrity` | APPROVED | source-independent result, payload, ID, and count integrity verification for reopenable v2 packaging |
| AX-PRJ-145 | `finalizeProjectPackageV2` | APPROVED | clean-closure-gated final v2 source package with typed roots, build settings, migration provenance, and retained authored content |
| AX-PRJ-146 | `encodeProjectPackageV2` | APPROVED | independently validated bounded canonical v2 source-package bytes |
| AX-PRJ-147 | `decodeProjectPackageV2` | APPROVED | owned-byte reopen with complete migration, closure, manifest, root, and canonical integrity verification |
| AX-PRJ-148 | `readProjectDocumentDual` | APPROVED | owned v1 file/bundle or v2 manifest-package read into one frozen provenance-retaining authored projection |
| AX-PRJ-149 | `deriveNormalizedProjectTrace` | APPROVED | canonical schema-independent authored trace hash for migration parity evidence |
| AX-PRJ-150 | `hasProjectBundleV2Magic` | APPROVED | bounded exact v2 outer-bundle format detection without parsing or mutation |
| AX-PRJ-151 | `encodeProjectBundleV2` | APPROVED | generation-fenced canonical package plus exact content-addressed blob-store encoding |
| AX-PRJ-152 | `decodeProjectBundleV2` | APPROVED | owned blobful v2 reopen with header, padding, package, descriptor, digest, abort, and recovery validation |
| AX-PRJ-153 | `deriveProjectRuntimeInputTrace` | APPROVED | schema-independent entry-Game/start-Scene and authored runtime-product parity trace |
| AX-PRJ-154 | `exportWorkspaceProjectV2Candidate` | APPROVED | live-project/blob-generation-fenced workspace candidate export requiring reviewed closure and build settings |
| AX-PRJ-155 | `createNormalizedProjectPlayFork` | APPROVED | runtime-input-validated schema-independent isolated project Play fork |
| AX-PRJ-156 | `serviceNormalizedProjectPlayEntry` | APPROVED | one-shot deterministic project/revision/entry launch receipt with zero authored mutation |
| AX-PRJ-157 | `destroyNormalizedProjectPlayFork` | APPROVED | explicit idempotent discard and later-service rejection for normalized Play |
| AX-PRJ-158 | `compileGameIr` | APPROVED | entry-rooted typed-closure reachability compiler with exact approved-capability lock and no editor/runtime owners |
| AX-PRJ-159 | `encodeGameIr` | APPROVED | canonical bounded data-only standalone game IR bytes |
| AX-PRJ-160 | `decodeGameIr` | APPROVED | canonical and SHA-256-verified standalone game IR reopen |
| AX-PRJ-161 | `buildStandaloneGameHtml` | APPROVED | deterministic CSP-restricted offline single-file game IR runner with integrity receipt and no editor dependencies |
| AX-PRJ-162 | `reconstructProjectEnvelopeV1` | APPROVED | exact source-order-preserving legacy authority projection from independently verified v2 migration evidence |
| AX-PRJ-163 | `createProjectV2PersistenceContext` | APPROVED | explicit reviewed reference/build authority fenced to exact project revision and blob generation without legacy inference |
| AX-PRJ-164 | `prepareProjectV2PersistenceSnapshot` | APPROVED | shared Save/checkpoint v2 package preparation with exact reconstruction, source-hash, revision, and blob-generation proof |
| AX-PRJ-165 | `configureWorkspaceProjectV2Persistence` | APPROVED | explicit reviewed v2 reference/build context installation fenced to the live workspace project and blob generation |
| AX-PRJ-166 | `saveWorkspaceProjectV2` | APPROVED | portable canonical v2 Save using the same prepared authority intended for checkpoint publication |
| AX-PRJ-167 | `commitPreparedProjectV2Checkpoint` | APPROVED | publication-last two-generation checkpoint of exact independently decoded prepared v2 bytes and hash |
| AX-PRJ-168 | `createProjectSessionV2` | APPROVED | writer-fenced session creation that checkpoints exact prepared v2 authority without downgrading to legacy bytes |
| AX-PRJ-169 | `checkpointProjectSessionV2` | APPROVED | newer-revision prepared v2 session checkpoint with publication-last project/context advancement |
| AX-PRJ-170 | `restoreProjectV2FromStore` | APPROVED | hash/package/reconstruction-verified two-generation recovery of matching normalized project and v2 context |
| AX-PRJ-171 | `restoreProjectWorkspaceFromStore` | APPROVED | head-order-authoritative dual v1/v2 generation recovery without schema preference overriding revision authority |
| AX-PRJ-172 | `commitWorkspaceProjectCommandV2` | APPROVED | one validated project mutation plus explicit post-command closure/build authority and publication-last v2 checkpoint |
| AX-PRJ-173 | `commitWorkspaceProjectCommandV2UnchangedReferences` | APPROVED | graph-preserving v2 command path requiring current reviewed authority and exact stable resource-set equality |
| AX-PRJ-174 | `renameWorkspaceProjectV2` | APPROVED | one v2-checkpointed project-name edit retaining exact reviewed reference topology and reversible command evidence |
| AX-PRJ-175 | `createProjectDomainQuerySnapshot` | APPROVED | deterministic revision-fenced immutable query/result snapshot for one typed creator domain |
| AX-PRJ-176 | `createProjectDomainMutationCommand` | APPROVED | shared UI/agent mutation envelope with expected revision, typed affected IDs, canonical payload, and digest |
| AX-PRJ-177 | `createProjectDomainMutationReceipt` | APPROVED | exact changed/unchanged partition, revision outcome, command binding, and immutable receipt digest |
| AX-PRJ-178 | `queryProjectGameDocuments` | APPROVED | immutable revision-fenced Game document query adapter over canonical authored gameplay entries |
| AX-PRJ-179 | `queryProjectSceneHierarchy` | APPROVED | immutable revision-fenced Scene hierarchy-window query adapter with typed Entity results |
| AX-PRJ-180 | `queryProjectAssets` | APPROVED | immutable generation-fenced Asset catalog search adapter with typed Asset results |
| AX-PRJ-181 | `queryProjectDataTable` | APPROVED | immutable generation-fenced Data table window adapter with typed schema-qualified record results |
| AX-PRJ-182 | `renameProjectSceneEntity` | APPROVED | shared Scene entity-rename command/receipt boundary over the validated World session owner |
| AX-PRJ-183 | `publishProjectAssetCatalogRecord` | APPROVED | shared Asset catalog publication command/receipt boundary with exact generation and payload binding |
| AX-PRJ-184 | `upsertProjectDataTableRow` | APPROVED | shared Data row upsert command/receipt boundary with schema-qualified typed record identity |
| AX-PRJ-185 | `renameWorkspaceGameDocumentV2` | APPROVED | shared Game document rename receipt and unchanged-reference v2 ProjectWorkspace checkpoint boundary |
| AX-PRJ-186 | `createProjectReferenceRepairPlan` | APPROVED | deterministic closure-fenced replace/trash/delete/migrate rewrites or incoming-reference blockers without mutation |
| AX-PRJ-187 | `assertProjectReferenceRepairPlan` | APPROVED | independent closure recomputation and exact plan digest/content verification before repair adoption |
| AX-PRJ-188 | `createProjectSceneDeleteRepairPlan` | APPROVED | project-wide incoming-reference blockers bound to an exact validated Scene entity deletion preview |
| AX-PRJ-189 | `createProjectAssetRepairPlan` | APPROVED | typed Asset replace/trash/delete/migrate review plan with explicit rewrites or blockers |
| AX-PRJ-190 | `adoptWorkspaceCapabilityV2` | APPROVED | exact evidence-bound capability pin adopted through the portable Manifest-v2 Project authority with revision fencing and deterministic receipt |
| AX-PRJ-227 | `enumerateProjectSchemaReferences` | APPROVED | schema-declared typed reference and revision enumeration without payload inference |
| AX-PRJ-228 | `prepareProjectDomainTransaction` | APPROVED | dependency-ordered four-domain preparation with reverse abort on every preparation failpoint |
| AX-PRJ-229 | `commitProjectDomainTransaction` | APPROVED | reconciled publication, reverse rollback, and explicit outcome-unknown containment |
| AX-PRJ-230 | `abortProjectDomainTransaction` | APPROVED | idempotent reverse-order cancellation of prepared domain participants |
| AX-PRJ-231 | `applyProjectReferenceRepairPlan` | APPROVED | closure-verified blocker-free repair partitioned into one atomic cross-domain transaction |
| AX-PRJ-232 | `createProjectSemanticRebaseline` | APPROVED | normalized authored-trace parity without rewriting historical byte-equality claims |
| AX-PRJ-233 | `assertLegacyProjectWriterRetired` | APPROVED | v2 legacy-writer rejection and parity-gated v1 migration input |
| AX-PRJ-234 | `createSchemaOwnedProjectV2PersistenceContext` | APPROVED | schema-enumerated closure composition into the existing v2 Save/checkpoint authority |
| AX-APP-493 | `prepareAssetProjectReimportTransaction` | APPROVED | two prepared failure-atomic owners, exact frozen transaction state |
| AX-APP-494 | `commitAssetProjectReimportTransaction` | APPROVED | catalog-first publication, project failure reverse rollback, aggregate rollback failure |
| AX-APP-495 | `abortAssetProjectReimportTransaction` | APPROVED | project-first abort, idempotent prepared cancellation |
| AX-APP-501 | `prepareAssetPackageImport` | APPROVED | verify-first rights-fenced staging of exact owned package sources and mapped catalog records behind two failure-atomic destination owners |
| AX-APP-502 | `commitAssetPackageImport` | APPROVED | single-use catalog/source publication with reverse catalog rollback when source publication fails |
| AX-APP-503 | `abortAssetPackageImport` | APPROVED | idempotent source-first cancellation of an uncommitted package import |
| AX-APP-504 | `reviewAssetPackageImport` | APPROVED | verify-first creator review exposing full package/destination Asset IDs, rights state, dependencies, reuse, collisions, explicit remaps, and plain-language disabled reasons before mutation |
| AX-APP-505 | `applyReviewedAssetPackageImport` | APPROVED | single reviewed-plan apply port with destination-generation recheck and no UI-side catalog or source mutation |
| AX-APP-506 | `initializeAssetPackageImportUi` | APPROVED | keyboard-accessible package and rights selection, explicit collision-remap inputs, review region, live status, and unavailable-adapter explanation |
| AX-APP-507 | `destroyAssetPackageImportUi` | APPROVED | listener teardown, async supersession, and package/evidence byte release |
| AX-APP-508 | `createAssetPackageImportDestinationAdapter` | APPROVED | concrete one-revision durable workspace and one-generation live-manager package import participant composition |
| AX-APP-509 | `setWorkbenchCapabilitySearch` | APPROVED | governed agent-search receipt projection and missing-capability request fallback in the creator command palette |
| AX-APP-510 | `renderCapabilityEvidenceComparison` | APPROVED | accessible artifact, gate, benchmark, and risk comparison inside the matching Capability Request card |
| AX-APP-511 | `confirmCapabilityLifecycleAction` | APPROVED | keyboard-accessible approve, decline, publish, recovery, and active-Project adoption dialog with required bounded rationale and explicit cancellation |
| AX-APP-512 | `renderCapabilityLifecycleStatus` | APPROVED | focused per-request pending, receipt, or failure status without optimistic lifecycle projection |
| AX-APP-513 | `renderCapabilityLifecycleSession` | APPROVED | visible authenticated actor, roles, honest local-development assurance, and expiry projection |
| AX-APP-514 | `renderCapabilityLifecycleReceipt` | APPROVED | bounded text-only canonical receipt disclosure with copy action and focused heading |
| AX-TOOL-CAP-026 | `beginCapabilityLifecycleOperation` | APPROVED | exclusive durable operation-intent journal with exact replay and outcome-unknown detection |
| AX-TOOL-CAP-027 | `completeCapabilityLifecycleOperation` | APPROVED | write-once exact lifecycle result publication and idempotent replay |
| AX-TOOL-CAP-028 | `readCapabilityLifecycleOperation` | APPROVED | non-mutating missing, outcome-unknown, or complete operation lookup |
| AX-TOOL-CAP-029 | `createProjectCapabilityAdoptionAuthorization` | APPROVED | Project-ID-bound portable adoption handoff from byte-verified published files and production evidence |
| AX-TOOL-CAP-033 | `createSourceEvidenceV3` | APPROVED | prospective structural, directive, API, dependency, test-set, compiler and Git source evidence |
| AX-TOOL-CAP-034 | `createOwnerSemanticRecoveryAssertion` | APPROVED | owner-authorized current semantic rebaseline without historical or independent-review claims |
| AX-TOOL-CAP-035 | `createFormatterEquivalenceReceipt` | APPROVED | append-only complete prospective formatter-equivalence receipt |
| AX-TOOL-CAP-036 | `verifyReleaseValidationEvidence` | APPROVED | canonical cross-platform, performance, resource, corpus, recovery, accessibility and security release validation |
| AX-TOOL-CAP-037 | `hashBuildTree` | APPROVED | canonical path, byte-length and SHA-256 build-tree digest |
| AX-TOOL-CAP-038 | `mergePlatformBuildEvidence` | APPROVED | exact deterministic Windows, macOS and Linux evidence merger |
| AX-TOOL-CAP-039 | `runRepeatBuildEvidence` | APPROVED | clean repeat-build execution and canonical platform evidence publication |
| AX-AST-143 | `createTypedAssetPlacementCapability` | APPROVED | Generated from independently reviewed AX-REQ-20260824-ASPLACE01. |
| AX-AST-144 | `describeAssetSourceImport` | APPROVED | bounded signature/MIME classification for self-contained glTF, image, and audio source imports |
| AX-AST-145 | `deriveAutomaticAssetCollider` | APPROVED | deterministic box, sphere, or capsule collider recipe derived from reusable blockout bounds |
| AX-AST-146 | `createAssetSupplementalMetadata` | APPROVED | stable-ID provenance, license, primitive recipe, and manual/automatic collider metadata authority |
| AX-AST-147 | `encodeAssetSupplementalMetadata` | APPROVED | canonical portable supplemental Asset metadata encoding |
| AX-AST-148 | `decodeAssetSupplementalMetadata` | APPROVED | bounded canonical supplemental Asset metadata restoration |
| AX-APP-590 | `setAssetLibrarySupplementalMetadata` | APPROVED | stable-ID creator supplemental Asset metadata publication into the live library |
| AX-APP-591 | `copyAssetLibrarySupplementalMetadata` | APPROVED | immutable supplemental Asset metadata projection for Project persistence |
| AX-APP-592 | `replaceAssetLibrarySupplementalMetadata` | APPROVED | validated Project-open replacement of live supplemental Asset metadata |
| AX-APP-593 | `initializeAssetSupplementalMetadataUi` | APPROVED | creator provenance, primitive, and automatic/manual collider form ownership |
| AX-APP-594 | `destroyAssetSupplementalMetadataUi` | APPROVED | exact supplemental Asset form listener teardown |
| AX-APP-595 | `setBlenderWorkbenchCompatibility` | APPROVED | explicit live Blender compatibility lane publication |
| AX-APP-596 | `copyBlenderWorkbenchTaskHistory` | APPROVED | immutable creator/agent Blender task history parity projection |
| AX-AST-149 | `inspectBlenderCompatibility` | APPROVED | Legacy version-only Blender probe that fails closed without an exact build identity |
| AX-AST-150 | `createBlenderRoundtripQueue` | APPROVED | private revisioned advanced Asset task and history authority |
| AX-AST-151 | `enqueueBlenderRoundtripJobs` | APPROVED | atomic bounded stable-ID Blender Asset batch enqueue |
| AX-AST-152 | `transitionBlenderRoundtripJob` | APPROVED | revision-fenced Blender job lifecycle transition |
| AX-AST-153 | `copyBlenderRoundtripHistory` | APPROVED | immutable stable-ID Blender task history projection |
| AX-AST-154 | `destroyBlenderRoundtripQueue` | APPROVED | exact Blender job history and authority teardown |
| AX-AST-155 | `compileAdvancedAssetRecipes` | APPROVED | typed bounded impostor, material, retarget, VFX, destruction, audio, and prefab variant recipes |
| AX-AST-156 | `encodeAdvancedAssetRecipes` | APPROVED | canonical portable advanced Asset recipe encoding |
| AX-AST-157 | `decodeAdvancedAssetRecipes` | APPROVED | bounded canonical advanced Asset recipe restoration |
| AX-AST-158 | `generateImpostorAtlas` | APPROVED | deterministic owned multi-view RGBA impostor atlas generation |
| AX-AST-159 | `compileMaterialVariants` | APPROVED | cycle-safe deterministic material graph ordering and variant source execution product |
| AX-AST-160 | `bakeRetargetSamples` | APPROVED | bounded deterministic linear retarget sample-rate baking |
| AX-AST-161 | `compileVfxRenderPlan` | APPROVED | bounded emitter, trail, and decal draw plan compilation |
| AX-AST-162 | `generateDestructionProduct` | APPROVED | deterministic bounded spatial chunk product and break threshold |
| AX-AST-163 | `processAudioSamples` | APPROVED | waveform extraction, PCM16 generation, and optional owned encoder product |
| AX-AST-164 | `previewPrefabPropagation` | APPROVED | revision-bound changed-property prefab propagation review |
| AX-AST-165 | `applyPrefabPropagation` | APPROVED | exact reviewed prefab propagation application with stale rejection |
| AX-APP-597 | `initializeAdvancedAssetRecipesUi` | APPROVED | creator JSON editor for all Phase 2 advanced Asset recipe types |
| AX-APP-598 | `replaceAdvancedAssetRecipesUi` | APPROVED | validated Project-open recipe replacement |
| AX-APP-599 | `configureAdvancedAssetRecipesPublisher` | APPROVED | shared UI/Project publication boundary configuration |
| AX-APP-600 | `destroyAdvancedAssetRecipesUi` | APPROVED | exact advanced recipe editor teardown |
| AX-APP-601 | `copyAdvancedAssetRecipesUi` | APPROVED | immutable advanced Asset recipe projection for Save and agents |
| AX-PRJ-224 | `commitWorkspaceAdvancedAssetRecipes` | APPROVED | dedicated Project v2 Asset recipe entry publication |
| AX-PRJ-225 | `copyWorkspaceAdvancedAssetRecipes` | APPROVED | canonical Project v2 advanced Asset recipe restoration |
| AX-PRJ-222 | `commitWorkspaceAssetSupplementalMetadata` | APPROVED | dedicated Project v2 Asset entry publication for supplemental metadata |
| AX-PRJ-223 | `copyWorkspaceAssetSupplementalMetadata` | APPROVED | canonical Project v2 supplemental Asset metadata restoration |
| AX-WLD-068 | `createWorldMediaEmitterPlacementDefinition` | APPROVED | Generated from independently reviewed AX-REQ-20260824-MEDPLACE01. |
| AX-APP-575 | `parseGameInputActionRows` | APPROVED | Compact keyboard-first semantic action rows with explicit bindings and immutable ownership. |
| AX-APP-576 | `parseGameObjectiveRows` | APPROVED | Compact objective rows with explicit completion-as-win semantics and immutable ownership. |
| AX-APP-577 | `initializeGameDocumentAuthoringUi` | APPROVED | Keyboard-operable stable-ID Game editor using the shared revision-fenced command and receipt boundary. |
| AX-PRJ-220 | `upsertWorkspaceGameDocumentV2` | APPROVED | Atomic create, rename, or edit of a typed Game document with start-Scene topology and portable v2 checkpoint authority. |
| AX-PRJ-221 | `validateGameAuthoringDocument` | APPROVED | Bounded canonical Game authoring authority for input, objectives, HUD, audio, captions, and start Scene. |
| AX-WLD-070 | `createCoreSceneComponentRecord` | APPROVED | Validated durable core and advanced Scene components for cameras/rails/viewports, collision/physics, navigation, lighting probes/bakes, variants, background compilation, models and spawn with stable typed references. |
| AX-APP-579 | `parseGameLoseConditionRows` | APPROVED | Compact keyboard-first lose-condition rows with explicit failure semantics and immutable ownership. |
| AX-APP-580 | `parseGameSceneTransitionRows` | APPROVED | Compact typed-event Scene transition rows preserving stable Scene identities. |
| AX-APP-583 | `evaluateSummitRushRuntimeFeedback` | APPROVED | Deterministic combined course-contact, typed finish-trigger, and accessible audio-denial feedback projection. |
| AX-APP-584 | `composeNativePlayReadinessProblems` | APPROVED | Read-only native Game and Scene structural readiness projected as creator-facing production Problems before Play. |
| AX-APP-585 | `refreshNavigationGridBakeStatus` | APPROVED | Read-only current, stale, or missing navigation bake status keyed to stable Project/Scene identity and Scene revision. |
| AX-TOOL-BLD-006 | `buildPhase2Release` | APPROVED | deterministic budgeted single-file web and portable desktop release set with cache, quality, recovery, and corpus report |
| AX-APP-586 | `parseGameInputContextRows` | APPROVED | Keyboard-first advanced input context policy for keyboard, gamepad, touch, priority, and accessibility profiles. |
| AX-PRJ-226 | `validateAdvancedGameSystems` | APPROVED | Bounded portable advanced Game authority for visual functions, behavior trees, abilities, multiplayer/replay, cinematics, responsive HUD focus, and audio mixes. |
| AX-APP-602 | `createBackgroundSceneCompileQueue` | APPROVED | Bounded asynchronous derived Scene compile queue with explicit pending ownership. |
| AX-APP-603 | `enqueueBackgroundSceneCompile` | APPROVED | Revision-keyed asynchronous Scene source compilation with duplicate/capacity fences and deterministic receipt. |
| AX-APP-604 | `destroyBackgroundSceneCompileQueue` | APPROVED | Exact idle-only background Scene compile queue teardown. |
| AX-APP-605 | `setFrontendHubReady` | APPROVED | One-way creator Hub readiness publication that prevents project actions before the application composition is complete. |
| AX-APP-606 | `initializeAgentAuthoringFacade` | APPROVED | Compact task-oriented agent facade over the same governed workbench commands used by creators. |
| AX-APP-607 | `inspectAgentProject` | APPROVED | Owned high-level Project, workspace, resource, Problem and next-action summary for agent orientation. |
| AX-APP-608 | `queryAgentAuthoringCommands` | APPROVED | Bounded intent search returning high-level authoring commands without exposing executable callbacks. |
| AX-APP-609 | `invokeAgentAuthoringCommand` | APPROVED | Awaited high-level invocation through the shared validated workbench command and receipt boundary. |
| AX-APP-610 | `destroyAgentAuthoringFacade` | APPROVED | Idempotent release of agent command and summary-provider ownership. |
| AX-APP-611 | `initializeCreatorStructuredGameUi` | APPROVED | Structured creator list editors that project Game rows into friendly fields while preserving the canonical validated Game command input. |
| AX-APP-612 | `destroyCreatorStructuredGameUi` | APPROVED | Exact structured Game editor listener and projection teardown. |
| AX-APP-613 | `findAgentResources` | APPROVED | Bounded Game, Scene, Asset and Data resource search returning stable typed IDs and creator names. |
| AX-AST-166 | `resolveBlenderCompatibility` | APPROVED | Exact-build Blender 4.5/5.2 LTS compatibility qualification with degraded, untested, blocked and unavailable fallbacks. |
| AX-AST-167 | `preflightBlenderAuthoring` | APPROVED | Immutable rig, skin and animation readiness check before Blender launch. |
| AX-AST-168 | `createBlenderAuthoringTask` | APPROVED | Bounded versioned authoring task with generation, expiry, nonce, inventory and byte limits. |
| AX-AST-169 | `verifyBlenderAuthoringResult` | APPROVED | Authenticated result, digest, inventory and traceback verification before candidate review. |
| AX-AST-170 | `createPortableVfxRecipe` | APPROVED | Portable mesh-based lightning and energy-projectile authoring recipes with explicit runtime boundaries. |
| AX-AST-171 | `createBlenderClipContract` | APPROVED | Explicit clip range, semantic role, loop, root motion and event metadata. |
| AX-AST-172 | `negotiateBlenderAuthoringBridge` | APPROVED | Exact protocol, Extension version/digest, supported-operation and output-ceiling negotiation. |
| AX-AST-173 | `diffBlenderCandidateIdentities` | APPROVED | Stable-ID semantic candidate diff across model, material, rig, animation, collision, LOD and bake products. |
| AX-AST-174 | `createDurableBlenderQueue` | APPROVED | Restorable bounded Blender task queue with immutable public ownership. |
| AX-AST-175 | `enqueueDurableBlenderTask` | APPROVED | Revision-fenced unique Blender task enqueue. |
| AX-AST-176 | `leaseDurableBlenderTask` | APPROVED | Bounded worker lease acquisition without duplicate execution. |
| AX-AST-177 | `requestDurableBlenderCancellation` | APPROVED | Explicit queued or leased task cancellation request. |
| AX-AST-178 | `settleDurableBlenderTask` | APPROVED | Worker-bound terminal settlement and cancellation acknowledgement. |
| AX-AST-179 | `recoverDurableBlenderQueue` | APPROVED | Deterministic expired-lease restart recovery to reviewed timeout. |
| AX-AST-180 | `retryDurableBlenderTask` | APPROVED | Explicit reviewed retry with monotonic attempt count. |
| AX-AST-181 | `copyDurableBlenderQueue` | APPROVED | Immutable persistence and UI projection of durable Blender tasks. |
| AX-AST-182 | `createBlenderCandidateReview` | APPROVED | Owned candidate impact, preview, Problems and performance review authority. |
| AX-AST-183 | `publishBlenderCandidate` | APPROVED | Explicit reviewed GLB publication through the ordinary atomic Asset transaction adapter. |
| AX-AST-184 | `rejectBlenderCandidate` | APPROVED | Non-mutating explicit candidate rejection receipt. |
| AX-AST-185 | `createReviewedHumanoidRigTemplate` | APPROVED | Semantic articulated-humanoid template and honestly limited presentation-root fallback. |
| AX-AST-186 | `bindBlenderClipChannels` | APPROVED | Explicit action/target/path ownership for every exported clip channel. |
| AX-APP-614 | `setBlenderWorkbenchInstallation` | APPROVED | Publish one verified Blender installation probe into the Asset workbench without granting task or publication authority. |
| AX-APP-615 | `inspectBlenderWorkbenchCompatibility` | APPROVED | Independently owned read-only Blender qualification for creator and compact agent orientation. |
| AX-TOOL-BLD-007 | `parseBlenderProbeOutput` | APPROVED | Parse one bounded marker-delimited Blender background probe without accepting ordinary process output as evidence. |
| AX-TOOL-BLD-008 | `discoverBlenderCandidates` | APPROVED | Deterministic configured and shallow standard-path Blender discovery without recursive executable search. |
| AX-TOOL-BLD-009 | `probeBlenderInstallation` | APPROVED | Bounded shell-free Blender background probe returning exact version, build, platform and Python facts or a contained failure. |
