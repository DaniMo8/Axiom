# entity, prefab, and spatial specifications

Status: ENTITY BINDING, SPATIAL VISIBILITY, OPAQUE ORDERING, RIGID EXACT PICKING, CORE INSTANCING, AND OUTLINE PRODUCTION-INTEGRATED — skinned outline visually certified; animated-skin picking, optional multi-draw, and large-scene certification pending.

## Adopted architecture

Durable authoring UUIDs compile in ascending bytewise order to world-local
generation handles. Runtime slots own hierarchy and component masks; hot systems
own packed active columns and slot-to-dense maps. Structural edits publish only
at deterministic command boundaries. Prefab inheritance is flattened during
compilation; spatial ownership is independent of component storage.

## Phase A — deterministic entity compilation

### AX-ENT-001 — `compileEntityWorld`

- Input: deeply frozen entity descriptors `[1,100000]`, capacity
  `[descriptor count,100000]`. Each descriptor has canonical lowercase UUID,
  optional parent UUID or `null`, component mask safe integer `[0,2^24-1]`, and
  finite Float32-compatible local translation `[-100000,100000]^3`.
- Output: frozen opaque world owning a generation handle pool, durable IDs sorted
  lexicographically, handle/slot maps, parent slots, component masks, local
  translations, stable parent-first traversal, and closed state. Descriptor
  order never affects output handles or traversal.
- Validation: exact own data keys; no accessors/symbols/sparse arrays; unique IDs;
  all parents present; no self-parent/cycles; depth at most 4096; no more than
  100,000 entities. Iterative validation only.
- Failure/ownership: candidate-first and failure atomic; copies every input;
  no caller value retained. Cold `O(n log n)` sort plus `O(n)` validation.

### AX-ENT-002 — `resolveEntityHandle`

- Input: live world and canonical UUID.
- Output: current positive safe-integer generation handle or zero if absent.
  No allocation; expected `O(log n)` binary search over sorted IDs.

### AX-ENT-003 — `readEntityWorldSnapshot`

- Input: live world.
- Output: deeply frozen stable-ID-order records containing ID, parent ID/null,
  handle, component mask, and independent translation arrays. Cold `O(n)`.

### AX-ENT-004 — `destroyEntityWorld`

- Input: owned world.
- Output: `void`; invalidates handles and releases all arrays/maps exactly once.
  Repeated destroy is a no-op; foreign facades reject.

Phase A gates: order metamorphism, chain/forest/cycle/missing/duplicate parents,
1 and 100,000 entities, depth 4096/4097, Float32/negative-zero normalization,
input/output mutation isolation, stale handle/lifecycle, deterministic byte
ledger, malformed data descriptors, and compile-time performance evidence.

AX-ENT-001 through AX-ENT-004 are APPROVED as non-production foundations after
order metamorphism, 100,000-entity compilation (325.69 ms reference run), exact
depth 4096/4097, forest/duplicate/missing/cycle/mutable-record rejection,
negative-zero normalization, frozen snapshot isolation, absent lookup, and
idempotent lifecycle gates passed. Scene/prefab integration remains prohibited.

## Phase A2 — explicit scene-node entity binding

### AX-ENT-013 — `createSceneEntityBinding`

- Input: deeply frozen scene-node descriptor array `[1,100000]`; deeply frozen
  complete UUID array of identical length; capacity `[node count,100000]`. Each
  descriptor owns exact `parent`, `mesh`, `skin`, and `translation` fields. Parent
  is `[-1,count-1]`, mesh/skin are booleans, and the frozen translation tuple is
  finite metres satisfying AX-ENT-001's `[-100000,100000]` range.
- Output: frozen opaque binding owning an AX-ENT-001 world and an eight-byte
  generation-handle column in original node order. Component mask bit 0 denotes
  transform, bit 1 mesh, and bit 2 skin. Exact byte length includes the node
  column and the compiled world's documented owned storage. No input retained.
- Identity: mappings are explicit authoring data. This function never derives,
  hashes, repairs, or guesses scene UUIDs from node index/name/path/content.
- Failure: malformed/mutable/incomplete/duplicate identity, invalid hierarchy,
  matrix/range/capacity, or compilation failure publishes nothing. Any created
  world is destroyed on later failure. Cold `O(n log n)` and at most five seconds
  for 100,000 nodes on the reference host.

### AX-ENT-014 — `resolveSceneNodeEntityHandle`

- Input: live binding and integer node index `[0,entityCount-1]`.
- Output: current positive generation handle. Allocation-free `O(1)`; malformed,
  out-of-range, foreign, or closed ownership rejects without mutation.

### AX-ENT-015 — `destroySceneEntityBinding`

- Input: owned binding. Output: invalidates/destroys its entity world, releases
  node-order storage, zeros the facade, and closes exactly once. Repeated owned
close is inert; foreign input rejects.

### AX-ENT-016 — `resolveSceneNodeEntityOrder`

- Input: live binding and integer node index `[0,entityCount-1]`.
- Output: dense stable-ID rank `[0,entityCount-1]`, independent of handle bit
  representation and input node order. Allocation-free `O(1)`; malformed,
  out-of-range, foreign, or closed ownership rejects without mutation.

Phase A2 gates: singleton/forest/deep hierarchy, shuffled UUID order, every mask
combination, matrix translation and negative-zero normalization, incomplete/
duplicate/mutable/malformed mapping, bad parent/matrix/range/capacity, input
mutation isolation, exact node/world handle agreement, byte ledger, 100,000-node
performance, allocation-free warm resolution, and stale/idempotent lifecycle.
Approval as an isolated foundation is required before production imports.

Approval — 2026-08-07: AX-ENT-013–016 passed deterministic handle/rank agreement,
complete/mutable/duplicate/cyclic/malformed/range rejection, byte ownership,
stale/idempotent lifecycle, and strict compilation gates. The 100,000-node case
completed in 431.7 ms on the latest full reference run. The binding is production-
integrated through the explicit preview-ID adapter, stable render rank, byte
ledger, rollback, teardown, in-app browser, and 86-module standalone gates.
Durable project-scene UUID authoring and exact picking remain separately gated.

## Phase B — immutable prefab templates and exact overrides

### AX-ENT-005 — `createPrefabTemplate`

- Input: canonical 32-hex prefab asset ID and frozen prefab-local descriptors
  `[1,10000]`. Each descriptor owns canonical 32-hex local ID, nullable parent
  local ID, 24-bit component mask, and frozen translation tuple using AX-ENT-001
  numeric bounds.
- Output: frozen opaque template owning stable-local-ID order, parent topology,
  masks, translations, byte ledger, and closed state. Order-invariant,
  candidate-first, iterative, maximum depth 1024. No scene UUID exists here.
- Failure: duplicate/missing/self/cyclic/deep topology, malformed data objects,
  capacity, or numeric failure publishes nothing and retains no input.

### AX-ENT-006 — `instantiatePrefab`

- Input: live template; frozen exact one-to-one local-ID → durable scene-UUID map;
  optional scene parent UUID for template roots; frozen sparse overrides sorted by
  `(localId, field)`. Initial fields are `componentMask`, `translation.x`,
  `translation.y`, and `translation.z`, with exact field-specific types/ranges.
- Output: deeply frozen AX-ENT-001 descriptors in template stable order plus a
  frozen consumption ledger. Template children map parent references through the
  explicit identity map; roots use the supplied scene parent. Every mapping and
  override is consumed exactly once.
- Failure: missing/extra/duplicate identities, duplicate/stale/unknown override,
  invalid value, or closed/foreign template rejects atomically. `O(n + o)` after
  validated stable ordering; no template mutation.

### AX-ENT-007 — `readPrefabTemplateSnapshot`

- Input: live template. Output: deeply frozen stable-order local descriptors and
  byte ledger with independent translation arrays. Cold `O(n)`.

### AX-ENT-008 — `destroyPrefabTemplate`

- Input: owned template. Output: exact release and zeroed facade; idempotent for
  owned closed templates and rejecting for foreign values.

Nested prefabs are a later Phase B extension represented as explicit template
dependencies with an acyclic dependency graph. AX-ENT-005–008 must not silently
flatten or partially accept nested data before those contracts exist.

AX-ENT-005 through AX-ENT-008 are APPROVED as non-production foundations after
order-independent template ownership, explicit complete identity maps, scene-root
parenting, exact override consumption, stale/duplicate/unsorted/type rejection,
10,000-entity and depth 1024/1025 boundaries, immutable snapshot isolation, and
idempotent lifecycle gates passed. Nested dependencies remain gated.

## Phase B2 — nested prefab dependency plans

### AX-ENT-009 — `createNestedPrefabPlan`

- Input: root prefab ID; deeply frozen live template array `[1,256]`; deeply
  frozen placement array `[0,10000]`. A placement owns exact keys
  `ownerPrefabId`, `placementId`, `childPrefabId`, and `parentLocalId`; all are
  canonical 32-hex IDs. Owner/child templates must exist, the parent local ID
  must exist in the owner, and `(ownerPrefabId,placementId)` is unique.
- Output: frozen opaque plan owning copied flattened occurrence records, parent
  slots, masks, translations, template/placement/expanded counts, bytes, and
  closed state. Occurrence keys are explicit slash-separated
  `rootPrefabId/placementId.../localId` paths. Templates form an acyclic DAG;
  diamonds and repeated child placements are legal and remain distinct by path.
- Limits: dependency depth at most 64, expanded entities `[1,100000]`, serialized
  occurrence key at most 4096 characters. Candidate-first, iterative, no caller
  storage retained. Cold `O(t+p+e log e)`.

### AX-ENT-010 — `instantiateNestedPrefabPlan`

- Input: live plan; deeply frozen complete mappings sorted by occurrence key,
  each with a unique canonical scene UUID; nullable scene parent UUID; deeply
  frozen overrides sorted by `(key,field)`. Fields/ranges match AX-ENT-006.
- Output: deeply frozen AX-ENT-001 descriptors in occurrence-key order and exact
  consumed override keys. Root-template roots use the scene parent; nested roots
  use their placement's explicit owner-local attachment. Every mapping and
  override is consumed exactly once.
- Failure: missing/extra/reordered/duplicate mapping, stale/duplicate/unsorted
  override, invalid value/UUID, or closed ownership rejects atomically. Cold
  `O(e+o)` after plan compilation; no plan/template mutation.

### AX-ENT-011 — `readNestedPrefabPlanSnapshot`

- Input: live plan. Output: deeply frozen independent occurrence provenance in
  stable key order: key, prefab ID, local ID, and nullable parent key. Cold `O(e)`.

### AX-ENT-012 — `destroyNestedPrefabPlan`

- Input: owned plan. Output: releases all arrays/strings, zeros the facade, and
  closes exactly once; repeated owned close is inert and foreign values reject.

Phase B2 gates: chain/diamond/repeated placement, input-order metamorphism,
root/multi-root attachment, complete mapping and override consumption, cycle/
self/missing/duplicate/stale/unsorted rejection, depth 64/65, expansion
100,000/100,001, immutable input/output isolation, byte ledger, lifecycle, and
tuple/path experiment agreement.

Approval — 2026-08-07: AX-ENT-009–012 passed every Phase B2 gate under strict
production, test, tooling, and experiment type checks. The exact 100,000-record
case completed in 164.2 ms on the reference machine; 100,001 rejected before
publication. These functions are approved as isolated foundations only. No
production orchestration may import them until entity-world/editor integration
has its own failure-atomicity, persistence, browser, and performance evidence.

## Phase C — pooled dynamic 3D AABB tree

The uniform grid experiment is retained only as a control. Production requires a
pooled binary dynamic AABB tree because scene objects may be clustered, span many
grid cells, move, or exist in large/negative coordinates.

### AX-SPA-001 — `createDynamicAabbTree`

- Input: leaf capacity `[1,100000]` and finite fat margin `[0,100]` metres.
- Output: frozen opaque owner preallocating exactly `2*capacity-1` node slots,
  generation-fenced proxy slots, six Float32 bound columns, parent/child/height,
  category mask, entity handle, free lists, query stack, byte ledger, and closed
  state. Empty root is `-1`; no callbacks are retained.

### AX-SPA-002 — `insertDynamicAabbProxy`

- Input: live tree, finite ordered min/max XYZ in `[-1e7,1e7]`, nonzero 32-bit
  category mask, positive safe-integer entity handle.
- Output: positive safe-integer generation proxy ID, or zero only when capacity is
  exhausted. Candidate validation precedes mutation. Bounds expand by the owned
  fat margin. Deterministic surface-area insertion uses node index for exact ties;
  local rotations maintain balance. No allocation.

### AX-SPA-003 — `moveDynamicAabbProxy`

- Input: live tree, current proxy ID, new exact AABB, displacement XYZ each
  `[-100000,100000]` metres.
- Output: `false` without mutation when the exact new box remains within its fat
  owner; otherwise removes/reinserts the same leaf, enlarging the fat box by the
  margin plus bounded directional displacement, and returns `true`. Stale proxy
  rejects. No allocation.

### AX-SPA-004 — `removeDynamicAabbProxy`

- Input: live tree and current proxy ID. Output: `true` after exact leaf/tree/free-
  list release; stale or malformed IDs return `false` without mutation. Generation
  advances before the slot can be reused. No allocation.

### AX-SPA-005 — `queryDynamicAabbTree`

- Input: live tree, exact query AABB, nonzero category mask, caller `Float64Array`
  proxy IDs and entity handles of equal length `[1,100000]`.
- Output: total matching count. Writes deterministic ascending entity-handle then
  proxy-ID order up to output capacity; if total exceeds capacity it still returns
  the total and writes the smallest ordered prefix. Query uses a preallocated tree
  stack and fixed owner scratch; no typed-array allocation. Inputs may not alias
  owned tree storage.

### AX-SPA-006 — `readDynamicAabbTreeMetrics`

- Input: live tree. Output: deeply frozen leaf/node counts, height, surface-area
  ratio, byte ledger, last query node/leaf visits, and mutation generation.
  Cold diagnostic allocation only; values are exact snapshots.

### AX-SPA-007 — `validateDynamicAabbTree`

- Input: live tree. Output: `true` or throws on root, free/live partition,
  generation, parent/child, height, bound containment, category, entity, count, or
  cycle corruption. Iterative and cold; may allocate bounded diagnostic scratch.

### AX-SPA-008 — `destroyDynamicAabbTree`

- Input: owned tree. Output: releases every array and invalidates every proxy;
  idempotent for owned closed trees, foreign values reject.

Phase C gates include empty/single/deep/adversarial insertion, identical boxes,
negative/huge coordinates, containment/no-op moves, displacement expansion,
stale reuse, every mask bit, zero/full/truncated outputs, order metamorphism,
brute-force exactness over 100 seeded corpora, clustered/large/moving 100,000-leaf
benchmarks, height/area bounds, 10,000 warm queries/moves with typed-array
tripwires, byte ledger, corruption validation, and lifecycle teardown.

AX-SPA-001 through AX-SPA-008 are APPROVED as non-production foundations after
20 deterministic brute-force corpora, exact masks/order/truncation, contained and
displaced moves, stale generation reuse and 65,535-generation slot retirement,
identical-box height below 20 at 10,000
leaves, 100,000-leaf build below 5 seconds, 10,000 warm allocation-tripwire
queries, byte/visit metrics, invariant validation, and lifecycle gates passed.

## Phase D — canonical opaque render-work ordering

Only opaque and alpha-mask items use this state-first ordering. Transparent items
remain in the existing stable back-to-front queue and are outside these functions.

### AX-REN-007 — `createCanonicalRenderWorkQueue`

- Input: integer capacity `[1,100000]`.
- Output: frozen owner with caller-readable ordered `Uint32Array`, count, capacity,
  exact byte ledger, and closed state. It preallocates two index buffers, one packed
  state-key column, and 256 counters. No callbacks or caller storage are retained.

### AX-REN-008 — `buildCanonicalRenderWorkQueue`

- Input: live queue; item count `[0,capacity]`; pass `[0,3]`, program `[0,31]`,
  material `[0,4095]`, primitive `[0,4095]`, and stable compiled entity order
  columns with at least `count` entries.
- Output: sorted count. Publishes stable indices ordered lexicographically by
  pass/program/material/primitive/entity/source index. Validation is candidate-
  first. Eight stable LSD byte passes use only owned fixed scratch; no allocation.
- Aliasing: input columns may alias each other only when their values satisfy every
  corresponding range; none may alias owned output/scratch storage.

### AX-REN-009 — `readCanonicalRenderWorkMetrics`

- Input: live queue. Output: frozen count/capacity/byte/generation snapshot.
  Diagnostic allocation only.

### AX-REN-010 — `validateCanonicalRenderWorkQueue`

- Input: live queue and the same source columns used for its current generation.
- Output: `true` or throws on range, duplicate/missing index, or non-monotonic key.
  Cold bounded scratch allocation is permitted.

### AX-REN-011 — `destroyCanonicalRenderWorkQueue`

- Input: owned queue. Output: releases all arrays and invalidates the facade;
  repeated close is inert and foreign values reject.

Phase D advances only after exact comparison-control equivalence for singleton,
equal-key, reverse, random, and 100,000-item corpora; malformed/alias rejection;
repeated entity-order/source-index ties; twelve-byte-per-item-plus-1-KiB scratch;
generation exhaustion; 10,000 warm small builds and repeated 100,000-item builds
without typed-array construction; lifecycle tests; and at least 20% warm improvement
over stable comparison sorting. Production adoption remains separately gated on
repeated-draw browser submission evidence.

AX-REN-007 through AX-REN-011 are APPROVED and production-integrated after
exact stable comparison equivalence, packed-field boundaries, empty/single/100,000
capacities, candidate validation and alias rejection, immutable metrics, 10,000
warm allocation-tripwire builds, invariant validation, lifecycle, preparation-byte
ledger, teardown, deterministic standalone, complete regression, and automated
browser gates passed. Transparent ordering remains unchanged.

## Phase E — exact indexed-triangle picking refinement

### AX-RAY-003 — `intersectIndexedTriangleRay`

- Input: finite ray origin and nonzero direction `Float32Array` views of at least
  three values; finite interleaved `Float32Array` vertex storage; `Uint16Array` or
  `Uint32Array` triangle indices; triangle ordinal; vertex stride `[3,32]` floats;
  position offset `[0,stride-3]`; epsilon `[1e-12,1e-3]`; cull mode `0` none,
  `1` back faces, or `2` front faces; caller `Float64Array` output length at least 4.
- Output: `true` and `[rayParameter,u,v,facingSign]`, where the parameter is
  nonnegative and barycentrics are conservatively epsilon-inclusive. Direction is
  intentionally not normalized: inverse-affine transformation therefore preserves
  the world-ray parameter. `facingSign` is `1` for positive determinant and `-1`
  otherwise. Miss returns `false` without output mutation.
- Validation: exact typed storage, non-aliasing output, in-range triangle and
  referenced vertices, finite referenced positions/ray, nonzero direction, and
  all numeric bounds validate before publication. Malformed input throws without
  output mutation. Degenerate/parallel triangles are ordinary misses.
- Complexity/allocation: constant time, no allocation, no precomputed plane or
  world-space vertex ownership. Compatible with WebGL2 indexed triangle lists.

Phase E gates: front/back/none culling, hit/miss/edge/vertex/behind/parallel/
degenerate cases, 16/32-bit indices, interleaved offsets, non-normalized and
inverse-affine rays, winding metamorphism, malformed/index/NaN/alias failure
atomicity, and 100,000 warm intersections without typed-array construction.

AX-RAY-003 is APPROVED as a non-production foundation after exact 16/32-bit,
interleaved-offset, non-normalized parameter, front/back/no-cull, edge, winding,
miss, behind, parallel, degenerate, malformed/index/alias failure-atomicity, and
100,000 warm allocation-tripwire gates passed. Production scene refinement and
per-primitive acceleration remain separately gated.

### Phase E1 — immutable per-primitive median BVH

The coherent-block experiment is rejected because adversarial primitive order
degraded to a full scan. The deterministic median-split experiment is selected:
on the locked 20,000-triangle grid it preserved the exact affine ray parameter
for coherent and shuffled storage while visiting at most 16 triangles. Its
persistent structure is bounded to 20 bytes per triangle plus 128 bytes; cold
centroid/build scratch is released before publication.

#### AX-RAY-004 — `createTriangleBvh`

- Input: finite interleaved `Float32Array` vertices, triangle-list `Uint16Array`
  or `Uint32Array` indices with `1..2,000,000` triangles, stride `[3,32]`,
  position offset `[0,stride-3]`, and leaf size `[8,32]`.
- Output: frozen opaque owner exposing triangle/node counts, exact persistent
  bytes, and closed state. It borrows the immutable geometry views; their buffers
  must outlive the owner. It owns deterministic triangle order, Float32 node
  bounds, encoded child/leaf columns, and a bounded traversal stack. Persistent
  storage is bounded to `20 * triangleCount + 176` bytes.
- Failure: the complete referenced-position/index corpus validates before owner
  publication. Failure publishes no owner. Construction is cold-path only.

#### AX-RAY-005 — `intersectTriangleBvhRay`

- Input: live owner; finite nonzero origin/direction views; epsilon
  `[1e-12,1e-3]`; cull mode `0..2`; caller `Float64Array(5)`.
- Output: `true` and `[triangle,rayParameter,u,v,facingSign]` for the nearest
  nonnegative hit. Equal parameters select the smaller source triangle ordinal.
  Miss returns `false` without output mutation.
- Complexity: branch-and-bound traversal plus exact AX-RAY-003 leaf refinement;
  allocation-free after warm-up. Direction remains unnormalised so transforms
  preserve the ray parameter.

#### AX-RAY-006 — `readTriangleBvhMetrics`

- Input: live owner. Output: frozen snapshot containing counts, bytes, last node
  visits, and last triangle visits. Snapshot allocation is diagnostic/cold only.

#### AX-RAY-007 — `validateTriangleBvh`

- Input: live owner. Output: `true` after cold iterative validation of topology,
  leaf partition, bounds containment, triangle permutation, and byte ledger;
  corrupt ownership throws.

#### AX-RAY-008 — `destroyTriangleBvh`

- Input: owned BVH. Output: releases owned typed storage, drops borrowed geometry,
  zeros the facade, and invalidates queries. Repeated destroy is inert; foreign
  values reject.

Approval gates are brute-force equivalence over deterministic corpora, coherent
versus shuffled metamorphism, hit/miss/culling/edge/tie cases, 16/32-bit and
interleaved geometry, malformed/NaN/index/alias failure atomicity, `1` and
`2,000,000` triangle boundaries, invariant corruption tests, lifecycle, exact
byte accounting, and 10,000 warm queries without typed-array construction.
Production scene integration remains gated separately.

AX-RAY-004 through AX-RAY-008 are APPROVED and production-integrated after all gates
passed. The two-million-triangle accepted boundary built and validated in 3.79 s
on the reference host; the 20,000-triangle shuffled/coherent corpus visited no
more than 16 leaf triangles. The full approval baseline is 450 tests.

### Phase E3 — production exact-picking integration amendment

AX-APP-013 creates one AX-RAY-004 owner per unique primitive using stride 8,
position offset 0, and leaf size 8. AX-APP-016 destroys every owner exactly once;
AX-APP-022 includes its non-aliased persistent bytes. AX-APP-033 first writes the
world camera ray, transforms it into each rigid instance's local coordinates via
AX-MAT-007, and applies AX-RAY-005. The unnormalised transformed direction keeps
the world-ray parameter comparable across differently scaled instances. Static
hits compare by parameter, then entity order, then instance and triangle.

Skinned primitives deliberately retain conservative animated-sphere picking until
an animated-vertex/refit experiment meets the same exactness and frame budget.
Singular rigid transforms also fall back to the sphere. Mixed results compare in
the same world-ray parameter. Production gates add transformed, shared-primitive,
skinned fallback, singular fallback, false-positive rejection, preparation-byte,
rollback, teardown, context recovery, allocation, browser, and standalone tests.

## Phase E2 — production entity-binding amendment

AX-APP-013 accepts an optional canonical 32-hex preview identity seed. It builds
one deeply frozen AX-ENT-013 descriptor and UUID per decoded node before engine
publication, owns the resulting binding, and resolves one compiled handle per
render instance. The main application must pass the selected asset ID; omission
is retained only for deterministic isolated harnesses and uses the locked default
fixture seed. Preview UUIDs combine a 72-bit seed prefix with a 48-bit node index,
then set RFC 9562 version-8 and variant bits. They are content-scoped viewer
identity, never durable project/prefab/save identity.

Spatial leaves retain unique instance ordinals because one entity may own several
primitive bounds. Canonical render work uses the compiled entity handle instead
of glTF node order, with source index preserving deterministic ties. AX-APP-016
destroys the binding exactly once. AX-APP-022 counts binding and instance-handle
storage without aliases. Production gates: explicit/default seed equivalence,
same-asset stability, different-seed separation, multi-primitive same-entity
handles, render ordering, spatial exactness, picking node identity, failed-engine
rollback, teardown, context recovery, warm allocation, browser and standalone.

## Phase G — portable rigid-instance submission

The browser experiment adopts full-matrix core WebGL2 instancing for adjacent
canonical opaque/MASK runs of at least four identical rigid primitive/material/
program items. Short, transparent, and skinned runs retain ordinary draws. The
optimization must never alter canonical entity ordering, visibility, materials,
selection identity, triangle diagnostics, or fallback correctness.

### AX-GPU-025 — `createRigidInstanceBuffer`

- Input: live WebGL2 context and capacity integer `[1,100000]`.
- Output: mutable owner containing one dynamic ARRAY_BUFFER of exactly
  `capacity*64` bytes, immutable capacity/estimated bytes, and nullable buffer.
- Failure: validate before allocation; delete partial allocation before throw.

### AX-GPU-026 — `uploadRigidInstanceMatrices`

- Input: context, live owner, caller `Float32Array` containing `count*16` finite
  affine matrices from offset zero, and count `[1,capacity]`.
- Output: uploaded byte count `count*64`. Validation of the complete uploaded
  prefix occurs before binding or mutation. Uses the WebGL2 source-offset/length
  overload and creates no typed-array view.

### AX-GPU-027 — `attachRigidInstanceAttributes`

- Input: context, live owner, live mesh VAO.
- Output: locations 5–8 configured as four Float32 vec4 columns with 64-byte
  stride and divisor 1; restores null VAO/ARRAY_BUFFER bindings.

### AX-GPU-028 — `destroyRigidInstanceBuffer`

- Input: context and owner. Output: deletes once, nulls the buffer; repeat is
  inert. Foreign/malformed owners reject through exact field validation.

AX-GPU-015 gains locations `u_instanced` and vertex attributes 5–8. The vertex
shader selects `u_model` for ordinary/skinned draws and the four instance columns
for rigid instanced draws. Production submission groups only consecutive canonical
items, uploads matrices into one preallocated scene scratch column, issues one
drawElementsInstanced call, and advances by the exact run length.

Approval gates: capacities 1/100000, exact 64-byte ledger, affine/NaN/count/
closed/foreign validation, partial allocation cleanup, upload offsets, attribute
locations/stride/divisors and binding restoration, idempotent destroy, shader
compile/link, ordinary/instanced framebuffer equivalence, run lengths 1/3/4/100000,
mixed primitives/materials/skins, triangle counts, context recovery, allocation,
browser P95/GPU budget, deterministic standalone, and complete regression.

AX-GPU-025 through AX-GPU-028 are APPROVED as tested foundations after the
isolated capacity, byte-ledger, validation, cleanup, upload, attribute, binding,
lifecycle, and 10,000-upload allocation gates passed. Shader/framebuffer and
production run-group integration remain separately gated.

Production integration is APPROVED after three-item ordinary and four-item
instanced boundary tests, exact triangle totals, GPU/preparation ledgers, partial
rollback, context recovery, shader compilation, complete 463-test regression,
and modular/standalone Chrome runtime gates passed. The Chrome 151 research
control measured four completed ordinary groups at approximately 0.147 ms versus
0.002 ms instanced. Transparent and skinned submission remain unchanged.

## Phase H — depth-aware selected-node outline

The first production candidate uses the drawing-buffer stencil attachment rather
than a full-resolution mask texture. It renders every selected node primitive at
zero expansion into stencil with colour/depth writes disabled, then renders a
screen-space normal expansion only where stencil is not one. Depth testing remains
enabled, so scene occlusion is preserved. The pass restores colour/depth/stencil/
cull/program state required by the next frame. Tier policy fixes width to 2 CSS
pixels scaled into drawing-buffer pixels and clamps it to `[1,8]` physical pixels.

### AX-GPU-029 — `createSelectionOutlineProgram`

- Input: live WebGL2 context.
- Output: mutable owner of one linked program and required locations for view-
  projection, model, joints/skinning, viewport, expansion width, and linear colour.
- Shader: supports the same 32-joint linear skinning as AX-GPU-015. It transforms
  geometric normals to world space and converts their projected direction into a
  constant-pixel clip-space offset. Degenerate projected directions use zero offset.
- Failure: partial shader/program ownership is deleted before throw.

### AX-GPU-030 — `destroySelectionOutlineProgram`

- Input: context and owner. Output: exactly-once program deletion and null owner.

### AX-APP-058 — `setSceneSelectedNode`

- Input: live engine and node `-1` or `[0,nodeCount-1]`.
- Output: publishes the selected source node used by the outline pass; `-1` clears.
  Repeated values are inert. It changes no authoring state or generation.

AX-PLT-001 requests a stencil attachment. AX-APP-013/016 own and release the
outline program across normal, failed, lost, and restored contexts. AX-APP-021
draws the pass only for selected visible instances after opaque/blend submission;
triangle diagnostics continue to count scene geometry, not editor overlays.

Approval gates: shader/link cleanup, joint/rigid paths, width/DPR/distance bounds,
empty/multi-primitive selection, occluded/visible silhouettes, thin and negative-
scale geometry, stencil absence failure, exact GL-state restoration, context loss,
zero-selection frame equivalence, browser screenshots, P95/GPU delta, and standalone.
Alpha-cutout interior contours are not claimed by this first candidate and remain
pending a texture-aware stencil-mask amendment.

AX-GPU-029/030 are APPROVED after shader-source, required-location, partial cleanup,
exactly-once lifecycle, production stencil state, context recovery, standalone, and
in-app Chromium visual gates. Alpha-cutout interior contours remain outside scope.

## Phase F — conservative frustum traversal of the pooled tree

### AX-SPA-009 — `queryDynamicAabbTreeFrustum`

- Input: live tree; normalized inward-facing six-plane `Float32Array` storage
  with at least 24 finite values; equal caller `Float64Array` proxy/entity outputs
  of length `[1,100000]`.
- Output: total intersecting leaf count and the smallest deterministic prefix
  ordered by entity then proxy. A node is rejected only when its positive AABB
  vertex is strictly outside any plane, so intersecting/tangent boxes remain.
  Traversal uses the owned stack and writes no owner storage other than visit
  diagnostics; no typed-array allocation.
- Validation: each normal length is within `1e-4` of one, all coefficients are
  finite in `[-1e7,1e7]`, outputs are exact equal-length non-owned storage, and
  capacity/alias rules match AX-SPA-005. Failure precedes output mutation.
- Complexity: expected hierarchy traversal plus bounded ordered-prefix insertion;
  worst case visits all live nodes. Compatible with WebGL clip-frustum planes.

Phase F gates: exact brute-force AABB/plane agreement across at least 100 seeded
corpora, tangent/inside/outside/huge/negative boxes, every plane orientation,
empty/full/truncated queues, order metamorphism, malformed/non-normalized planes,
alias failure atomicity, 100,000 leaves, and 10,000 warm queries without typed-
array construction. Production capacity remains 4,096 until this query and tree
mutation are integrated and browser/performance evidence passes.

AX-SPA-009 is APPROVED as a non-production foundation after 100 seeded exact
brute-force corpora, six plane orientations, tangent inclusion, deterministic
truncation, malformed normalization and output-alias rejection, visit accounting,
and 10,000 warm allocation-tripwire queries passed. Production integration remains
gated on tree mutation, capacity, browser, and measured frame evidence.

AX-SPA-001–009 are now production-integrated for scene visibility after exact
sphere refinement, 4,097-instance acceptance, 100,001 rejection, complete byte
ledger/teardown, deterministic standalone, regression, and default automated
browser gates passed. A representative large-scene browser performance fixture
remains required before Milestone 23 closure.
