# asset pipeline specifications

Status: ACTIVE — functions remain forbidden until individually approved  
Date: 2026-08-07

Research authority: `Research/ASSET_PIPELINE_RESEARCH.md`.

## Global limits and invariants

- Catalog capacity is `[1,100000]`; production editor initially caps at 4,096.
- Dependency edges are `[0,1000000]`; no self edge, duplicate edge, missing node,
  or cycle is representable.
- Input index `i -> dependency j` means `j` must build before `i`.
- Caller-packed adjacency offsets have exact length `nodeCount+1`, begin at zero,
  are nondecreasing, and end at `edgeCount`; each node's dependencies are strictly
  ascending to make duplicate/reorder rejection deterministic.
- No function invokes getters or coercion hooks on untrusted asset metadata.
- Asset source bytes, derived products, and snapshots never alias caller buffers.

## Phase A — dependency topology and invalidation

### AX-ADB-001 — `createAssetDependencyGraph`

- Input: `nodeCount` integer `[1,100000]`; `Uint32Array offsets` exact length
  `nodeCount+1`; `Uint32Array dependencies` length `edgeCount [0,1000000]`.
- Output: frozen opaque `AssetDependencyGraph` with live getters for node/edge
  counts and closed state. It independently copies inputs, builds packed reverse
  adjacency, deterministic dependency-first topological order, fixed queue, and
  generation-mark scratch.
- Validation: offsets/indices/ranges/order, self/duplicate edges, and cycles reject
  before facade publication. Kahn traversal uses ascending source discovery and
  packed ascending reverse edges; every valid graph yields one stable order.
- Ownership/performance: `O(nodes+edges)` time/memory at creation; no input alias.
  Aggregate owned typed-array bytes must remain a safe integer.

### AX-ADB-002 — `writeAssetTopologicalOrder`

- Input: live graph and caller-owned `Uint32Array out(nodeCount+)` whose buffer is
  distinct from graph creation inputs by construction.
- Output: same `out` containing every node exactly once, dependencies before
  dependents. No graph mutation/allocation, `O(nodes)`.
- Errors: wrong output/capacity or foreign/closed owner rejects before writing.

### AX-ADB-003 — `collectAssetInvalidation`

- Input: live graph, changed node `[0,nodeCount-1]`, caller-owned
  `Uint32Array out(nodeCount+)`.
- Output: invalidated count. Writes the changed node then every reverse-reachable
  dependent exactly once in deterministic breadth-first packed order.
- Mutation/performance: reuses graph queue and Uint32 generation marks; no
  allocation, `O(invalidated nodes + traversed reverse edges)`. Generation
  exhaustion clears marks once before traversal. Reentrant invocation rejects.
- Failure: validates all arguments before changing scratch or output.

### AX-ADB-004 — `destroyAssetDependencyGraph`

- Input: owned graph.
- Output: `void`; idempotently releases copied adjacency/topology/scratch owners
  and closes. Foreign owners reject; later reads reject.

Phase A tests require empty-edge, chain, diamond, disconnected, stable order,
reverse cone, exact capacity, maximum-depth iterative traversal, malformed offsets,
out-of-range/self/duplicate/cycle, foreign/closed/reentrant/generation exhaustion,
source-alias isolation, and 10,000-invalidation zero typed-array allocation.

AX-ADB-001 through AX-ADB-004 are APPROVED as isolated tested foundations after
all Phase A gates, including an iterative 100,000-node maximum-depth chain, passed.
They are not production-reachable until the catalog transaction owner is approved.

## Phase B — verified shared source ownership

### AX-ADB-005 — `sha256AssetBytes`

- Input: `Uint8Array bytes [1,268435456]`; async `AssetSha256Adapter` receiving an
  independent byte copy and returning `ArrayBuffer|Uint8Array` exactly 32 bytes.
- Output: promise of lowercase 64-hex SHA-256. Adapter input/output never alias the
  caller or retained state; adapter mutation/failure is contained.
- Errors: wrong/detached/excess bytes, non-callable adapter, rejection, wrong view,
  offset/length, or digest size rejects without publication.
- Complexity/allocation: `O(bytes)` and one input copy plus bounded digest view;
  import-only, never a frame operation. Browser adapter uses Web Crypto SHA-256.

### AX-ADB-006 — `createAssetSourceStore`

- Input: maximum distinct sources integer `[1,4096]`; retained byte budget safe
  integer `[1,1073741824]`.
- Output: frozen opaque `AssetSourceStore` with live source count, retained bytes,
  lease count, capacity/budget, and closed state. Empty private hash index.
- Allocation: bounded metadata only; source bytes allocate on acquisition.

### AX-ADB-007 — `acquireAssetSource`

- Input: live store, source bytes under AX-ADB-005, and digest adapter.
- Output: promise of frozen opaque `AssetSourceLease` exposing verified hash,
  byte length, and closed state. Hashing completes before store mutation.
- Deduplication: exact hash+length+byte equality shares one independently owned
  source buffer and increments its lease count. Same hash with unequal bytes
  rejects as collision/corruption. A new source copies bytes once into the store.
- Concurrency/failure: promise continuations recheck live store/capacity/budget;
  simultaneous equal acquisitions converge in the single-thread publication turn.
  Closing during hashing rejects without retained bytes. Capacity/budget overflow
  is failure-atomic.
- Complexity: SHA/collision check `O(bytes)`; hash lookup expected `O(1)`; cold only.

### AX-ADB-008 — `copyAssetSourceBytes`

- Input: live lease.
- Output: independent `Uint8Array` copy of exact source bytes. No store mutation;
  `O(bytes)`. This explicit copy prevents catalog/import consumers from mutating
  shared authority.

### AX-ADB-009 — `releaseAssetSource`

- Input: owned lease.
- Output: `void`; idempotently closes lease, decrements counts, and releases the
  source/hash entry exactly when its final lease closes. Foreign lease rejects.
- Complexity: expected `O(1)`; no caller bytes retained afterward.

### AX-ADB-010 — `destroyAssetSourceStore`

- Input: owned store.
- Output: `void`; idempotently invalidates every outstanding lease, releases all
  source owners/index entries, zeros counters, and closes. Foreign owners reject.

Phase B tests require standard SHA vectors, hostile/mutating adapters, source-copy
isolation, duplicate and concurrent sharing, deliberate same-hash unequal-byte
collision, capacity/byte boundaries, close-during-hash, adapter rejection, exact
lease counts, release orders, store teardown, foreign ownership, and no retained
state after every failure.

AX-ADB-005 through AX-ADB-010 are APPROVED as isolated tested foundations after
all Phase B gates passed. They remain non-production-reachable until the catalog
transaction owner is approved.

## Phase C — immutable catalog identity and snapshots

### AX-ADB-011 — `deriveAssetArtifactKey`

- Input: canonical lowercase 64-hex source and recipe hashes, an ordered readonly
  dependency-artifact-key list of `[0,256]` canonical 64-hex values, and the
  AX-ADB-005 digest adapter.
- Output: promise of a lowercase 64-hex key over the versioned binary tuple
  `AXIOM-ARTIFACT-v1`, source hash, recipe hash, dependency count, then dependency
  keys in semantic slot order. Caller arrays/strings and adapter storage are not
  retained or aliased.
- Errors: malformed hash, excessive list, sparse/accessor/mutating list, adapter
  failure, or digest mismatch rejects without publication.
- Complexity/allocation: `O(dependencies)` with at most 8,275 canonical bytes;
  import-only. Ordered dependencies intentionally distinguish material/animation
  slots even when they reference the same set.

### AX-ADB-012 — `createAssetCatalog`

- Input: maximum entries integer `[1,4096]`; maximum total dependency edges safe
  integer `[0,65536]`.
- Output: frozen opaque empty catalog exposing entry/edge counts, generation
  starting at zero, configured ceilings, and closed state.

### AX-ADB-013 — `publishAssetCatalogRecord`

- Input: live catalog; exact expected generation; frozen plain record containing
  canonical 32-lowercase-hex durable `assetId`, NFC display name of 1–128 Unicode
  scalars without controls, kind `model|image|animation|material|audio|scene`,
  canonical source/recipe/artifact hashes, and a dense frozen dependency-ID array
  of `[0,256]` unique IDs in semantic order.
- Output: next safe integer generation. The record is copied and deeply frozen.
  Existing IDs are atomically replaced; new IDs append stable insertion order.
- Validation/publication: every dependency must exist after the candidate upsert;
  self edges and cycles reject. Entry/edge ceilings and generation exhaustion
  reject before publication. Candidate validation cannot alter the live snapshot.
- Complexity/allocation: cold `O(entries+edges)` candidate copy and iterative cycle
  validation. No source bytes, decoded assets, DOM, or GPU owners are retained.

### AX-ADB-014 — `readAssetCatalogSnapshot`

- Input: live catalog.
- Output: deeply frozen immutable snapshot with generation and stable insertion-
  ordered record array. Snapshot records/arrays never alias mutable catalog state.
- Complexity/allocation: `O(entries+edges)` cold copy; prior snapshots remain valid
  across publication and catalog destruction.

### AX-ADB-015 — `destroyAssetCatalog`

- Input: owned catalog.
- Output: `void`; idempotently releases record/index ownership, zeros live counts
  and generation, and closes. Foreign owners reject; prior snapshots remain valid.

Phase C tests require artifact-key standard vectors/order sensitivity, malformed
and hostile dependency arrays, insertion/replacement order, missing/self/cyclic
dependencies, exact ceilings, stale/generation-exhausted publication, deep input
and output isolation, Unicode/control handling, prior-snapshot persistence,
maximum-depth iterative validation, teardown, and foreign ownership.

AX-ADB-011 through AX-ADB-015 are APPROVED as isolated tested foundations after
all Phase C gates passed. They remain non-production-reachable until transactional
source/catalog publication is approved.

## Phase D — transactional source/catalog publication

### AX-ADB-016 — `createAssetImportManager`

- Input: AX-ADB-006 source limits and AX-ADB-012 catalog limits.
- Cross-limit invariant: maximum catalog entries are `[1,4095]` and maximum
  sources must be at least `maximumEntries + 1`, reserving one distinct-source
  staging slot for failure-atomic reimport. Byte-budget headroom remains an
  explicit admission decision because source sizes vary.
- Output: frozen opaque manager owning exactly one private source store, catalog,
  and live asset-ID-to-source-lease map. Exposes live generation, asset/source/
  lease/retained-byte counts and closed state; initially empty at generation zero.
- Failure: invalid limit or partial child-owner construction is cleaned before
  rejection. This owner is the only production-intended mutation boundary.

### AX-ADB-017 — `importAssetSource`

- Input: live manager, exact expected generation, frozen data-only import request
  containing AX-ADB-013 metadata except source/artifact hashes, source bytes under
  AX-ADB-005, digest adapter, and async `AssetImportValidator`.
- Validator input: an independent source-byte copy and frozen proposed catalog
  record; output `Promise<void>`. It may parse/decode/check compatibility but may
  not publish DOM/GPU/live state. Throw/reject means validation failure.
- Output: promise of frozen `{generation, assetId, sourceHash, artifactKey,
  replaced}` after one atomic catalog publication and source-lease swap.
- Transaction order: validate manager/generation/request; acquire/deduplicate an
  isolated source lease; resolve every dependency from one catalog snapshot;
  derive ordered artifact key; run validator; recheck manager and generation;
  publish metadata; install candidate lease; release replaced lease. Every failure
  before publication releases the candidate and preserves catalog/live leases.
- Concurrency: imports sharing one expected generation may hash/validate in
  parallel but exactly one can publish. Manager destruction during await rejects
  and releases the candidate. Identical reimport is still a generation-changing
  explicit transaction with `replaced=true` and bounded temporary lease count.
- Complexity/allocation: cold `O(source bytes + entries + edges)`; never frame-time.

### AX-ADB-018 — `readAssetImportSnapshot`

- Input: live manager.
- Output: AX-ADB-014 immutable snapshot; no source bytes or leases escape.

### AX-ADB-019 — `copyImportedAssetSource`

- Input: live manager and canonical durable asset ID currently published.
- Output: independent exact source bytes through AX-ADB-008. Missing/closed/foreign
  ownership rejects without publication; cold `O(bytes)`.

### AX-ADB-020 — `destroyAssetImportManager`

- Input: owned manager.
- Output: `void`; idempotently closes the manager, releases each live lease once,
  destroys catalog then store, clears counts, and makes pending imports reject on
  resumption. Foreign owners reject.

Phase D tests inject failures at request, hash, dependency resolution, artifact
hash, validator, stale concurrent commit, and close-during-await boundaries. They
also require new/import/reimport/identical-source behavior, dependency-key changes,
exact count ledgers, validator-copy isolation, collision propagation, snapshot and
source-copy isolation, arbitrary replacement order, teardown, and foreign owners.

AX-ADB-016 through AX-ADB-020 are APPROVED as isolated tested foundations after
all Phase D gates passed. This is the first complete CPU-side transactional owner;
production UI/GLB integration remains gated on the adapter and browser phases.

## Phase E — GLB catalog validation adapter

### AX-AST-020 — `validateGlbAssetBytes`

- Input: `Uint8Array` GLB source `[20,268435456]` bytes.
- Output: deeply frozen `ValidatedGlbAsset` summary containing scene/node/mesh/
  primitive/material/image/skin/animation counts and selected scene index, each a
  bounded nonnegative safe integer. The input is copied before parsing.
- Validation: delegates only to approved AX-AST-004/005 structural, accessor,
  material, embedded-image-reference, node, skin, and animation parsing. It does
  not decode images or allocate DOM/GPU owners; image headers/pixels are checked
  later by AX-AST-006/011 during activation or thumbnail derivation.
- Failure/ownership: malformed bytes reject without retaining caller storage or
  publishing catalog state. Returned metadata cannot alias decoded scene arrays.
- Complexity/allocation: cold `O(GLB bytes + decoded metadata)` with one exact
  source copy; import-validator use only, never frame-time.

Tests require the immutable `animation.glb` profile, caller mutation isolation,
minimum/maximum/type limits, corrupted container/JSON/accessor/reference cases,
and frozen independent output.

AX-AST-020 is APPROVED as an isolated tested foundation after all Phase E gates
passed. Production asset-library integration may now use it as the validator in
AX-ADB-017 without creating image or GPU owners.

## Phase F — accessible asset-library UI

### AX-APP-048 — `initializeAssetLibraryUi`

- Input: `Document` containing `#asset-import`, `#asset-library`, `#asset-load`,
  `#asset-reimport`, `#asset-thumbnail`, and `#asset-status`; live AX-ADB-016 manager; synchronous
  canonical 32-hex `AssetIdProvider`; SHA-256 adapter; and async activation callback
  receiving an independent byte copy, display name, and durable asset ID.
- Output: frozen opaque binding owning input/change and button/click listeners,
  current selection, reimport intent, busy state, a private 3/4 MiB low/high
  residency manager, and thumbnail owners. Existing catalog snapshot is
  projected into native select options in stable insertion order.
- Import: accepts one named `.glb` File under 256 MiB, copies exact bytes, creates
  a durable ID, runs AX-ADB-017 with AX-AST-020 and recipe v1, refreshes selection,
  then activates the stored copy. Reimport uses the selected ID and preserves its
  display name. Concurrent gestures while busy are ignored.
- Load: activates a stored independent source copy without catalog mutation.
- Accessibility/failure: native labelled controls, atomic polite status, disabled
  state mirrors busy/empty selection, focus is not stolen. Validation/catalog
  failure leaves the former library and active engine unchanged; activation
  failure leaves the newly validated library asset available and reports failure.
- Compatibility: logic consumes the standard `File` interface and remains callable
  with programmatically supplied files in browser verification; no automation is
  expected to control the operating-system chooser itself.

### AX-APP-049 — `destroyAssetLibraryUi`

- Input: owned binding.
- Output: `void`; idempotently removes all listeners, invalidates pending UI
  publication via operation generation, clears generated options/state, and closes.
  It does not destroy the externally owned import manager. Foreign owners reject.

### AX-APP-050 — `importAssetLibraryFile`

- Input: live binding, standard `File`, and `reimportSelected` boolean.
- Output: promise of `void` after the same import/reimport path used by the native
  change listener. This explicit surface enables drag/drop and automated browser
  verification without controlling the operating-system chooser.
- Failure: rejects malformed metadata/read-length races and closed/foreign/busy
  bindings; catalog/activation errors are also published to the polite status.

### AX-APP-051 — `publishAssetLibraryThumbnail`

- Input: live binding, canonical published asset ID, RGBA framebuffer and source
  dimensions under AX-ADB-028, and measured rebuild microseconds under AX-ADB-022.
- Output: `void` after deterministic aspect-preserving fit within 128×128,
  AX-ADB-028 creation, exact replacement of any prior thumbnail, CPU residency
  registration, bounded sweep, and selected-preview canvas refresh.
- Ownership/failure: caller pixels are copied by the thumbnail owner. Residency
  callback destroys the exact thumbnail and removes it only if still current.
  Missing catalog IDs reject. Replacement never accumulates duplicate ledger keys.
  Context loss requires regeneration from source/scene; thumbnail pixels are not
  authoritative and are never included in artifact identity.

Tests require new import, reimport, load, programmatic File, malformed/wrong-type/
oversized files, validator and activation failure, concurrent suppression, stable
selection/order, status/accessibility/320 px layout, teardown during await, browser
reload, and standalone-over-HTTP. Native chooser population remains a manual
browser boundary; the underlying file path is automated.

AX-APP-048 through AX-APP-050 are APPROVED and production-reachable after focused
tests and the full real-Chrome accessibility, keyboard, programmatic-file, GLB
rendering, context-recovery, 320 px, DPR 2, clamp, and allocation gates passed.
The current deterministic standalone promotion is 8,957,219 bytes across 83 embedded
modules with SHA-256
`d84b860be629dca00f50f6461f275f7d1a159cda0a5f67d28d86004a7643ff5d`.

AX-APP-051 is APPROVED and production-reachable after real Chrome proved a
non-empty bounded preview from the imported framebuffer, with responsive,
accessibility, context-recovery, and warm-allocation gates still green.

## Phase G — measured bounded residency

The rebuild-value policy is not adopted: its 95% synthetic p95 stall improvement
caused 16.36% extra churn, violating the 5% gate. Phase G uses deterministic
stage-prioritized LRU and retains rebuild telemetry for later hardware traces.

### AX-ADB-021 — `createAssetResidencyManager`

- Input: maximum entries integer `[1,12288]`, low/high byte watermarks safe
  integers `1 <= low < high <= 1073741824`, and maximum releases per sweep integer
  `[1,256]`.
- Output: frozen opaque empty manager exposing entry/retained-byte/eviction/release-
  failure counts, monotonically increasing use generation, limits, and closed state.

### AX-ADB-022 — `adoptAssetResident`

- Input: live manager; frozen data-only record with canonical 32-hex asset ID,
  stage `gpu|cpu|source`, owned bytes `[1,1073741824]`, bounded measured rebuild
  microseconds `[0,3600000000]`, pin boolean, reference count `[0,65535]`; and a
  no-argument release callback.
- Output: `void` after adopting exactly one `(assetId,stage)` owner at the next use
  generation. Duplicate keys, capacity, total-byte overflow, malformed data, or
  reentrant mutation reject before ownership. Callback is not invoked on rejection.

### AX-ADB-023 — `touchAssetResident`

- Input: live manager, canonical asset ID, and stage.
- Output: next safe use generation assigned as last use. Missing owners and
  exhausted/reentrant generation reject atomically.

### AX-ADB-024 — `setAssetResidentProtection`

- Input: live manager/key, pin boolean, reference count `[0,65535]`.
- Output: `void`; atomically replaces protection. Pinned or referenced owners are
  never eligible for eviction.

### AX-ADB-025 — `sweepAssetResidency`

- Input: live manager.
- Output: frozen report `{releasedCount,releasedBytes,releaseFailures,
  budgetSatisfied}`. At or below high watermark is an exact no-op. Above high,
  release eligible owners until at/below low or the per-sweep cap is reached.
- Order: `gpu` before `cpu` before `source`, then oldest last-use generation, then
  lexical asset ID. Selection is recomputed from the current snapshot; pins and
  references are authoritative. Owners leave the ledger before callbacks run.
  Callback failure is advisory, counted, and cannot revive ownership; all selected
  releases are attempted exactly once. Reentrant manager calls reject.
- Complexity/allocation: cold `O(releases*entries)` bounded scan, no frame use;
  future heap adoption requires measurement.

### AX-ADB-026 — `readAssetResidencySnapshot`

- Input: live manager.
- Output: deeply frozen stable stage/asset-ID-ordered records without callbacks,
  plus counters/generation. No mutable owner state escapes.

### AX-ADB-027 — `destroyAssetResidencyManager`

- Input: owned manager.
- Output: `void`; idempotently removes all remaining owners in deterministic
  stage/asset order, invokes each callback once, counts advisory failures, zeros
  live bytes/count/generation, and closes. Foreign/reentrant owners reject.

### AX-ADB-031 — `releaseAssetResident`

- Input: live manager, canonical asset ID, and residency stage.
- Output: frozen `{releasedBytes,releaseFailed}` after removing that exact owner
  from the ledger and invoking its callback once. Explicit replacement/destruction
  does not increment the eviction counter. Missing/malformed owners reject before
  mutation. Callback failure is advisory and counted; reentrant manager use rejects.

Tests require watermark boundaries, stage/age/ID ties, pins/references, cap-driven
multi-sweep release, exact byte and callback ledgers, callback failure/reentrancy,
capacity/overflow/generation validation, snapshot isolation, arbitrary adoption
order determinism, teardown, and foreign ownership.

AX-ADB-021 through AX-ADB-027 are APPROVED as isolated tested foundations after
the rebuild-value rejection and all staged-LRU ownership gates passed. Production
integration remains gated on real thumbnail/derived-owner registration.

## Phase H — deterministic thumbnail pixels

### AX-ADB-028 — `createAssetThumbnail`

- Input: canonical 32-hex asset ID; `Uint8Array` tightly packed RGBA8 source;
  source width/height integers `[1,4096]` with exact safe `width*height*4` length;
  target width/height integers `[1,256]` not exceeding source dimensions; and
  `flipSourceY` boolean for WebGL framebuffer orientation.
- Output: frozen opaque `AssetThumbnail` owning exact target RGBA8 pixels and
  exposing asset ID, dimensions, byte length, and closed state.
- Filter: deterministic integer box filter. Each target texel averages every
  source texel whose integer cell intersects the corresponding proportional
  source rectangle, using safe integer channel sums and floor division. Optional
  Y flip is applied while reading, before filtering. No color-space conversion,
  encoder, canvas, DOM, GPU, or caller storage is retained.
- Complexity/allocation: cold `O(intersected source texels)` and one exact target
  allocation; maximum target ownership 262,144 bytes.

### AX-ADB-029 — `copyAssetThumbnailPixels`

- Input: live owned thumbnail.
- Output: independent exact RGBA8 copy; `O(target bytes)`. Closed/foreign owners
  reject without allocation.

### AX-ADB-030 — `destroyAssetThumbnail`

- Input: owned thumbnail.
- Output: `void`; idempotently releases pixel ownership, zeros live dimensions and
  byte length, and closes. Foreign owners reject.

Tests require identity/downscale/odd-ratio boxes, all four channels, Y flip,
caller/output mutation isolation, maximum dimensions/bytes, malformed lengths and
types, deterministic repeats, teardown, and foreign ownership.

AX-ADB-028 through AX-ADB-030 are APPROVED as isolated tested foundations after
all deterministic pixel ownership and maximum-source gates passed. Production
framebuffer capture/display and residency registration remain the integration gate.

AX-ADB-031 is APPROVED after exact keyed release, callback failure/reentrancy, and
eviction-ledger separation tests passed.

## Phase I — skeleton identity and safe rebase

### AX-ADB-032 — `createSkeletonSignatureDescriptor`

- Input: joint parent `Int16Array` count `[1,1024]` with roots `-1`, every other
  parent in `[0,joint)`; and `Float32Array` joint-local matrices of exact
  `count*16`, all finite affine column-major matrices with bottom row `[0,0,0,1]`.
- Output: frozen opaque descriptor owning copies and exposing joint count/closed.
  At least one root is required; forests are permitted for imported multi-root rigs.

### AX-ADB-033 — `deriveSkeletonSignatures`

- Input: live descriptor and AX-ADB-005 digest adapter.
- Output: promise of frozen `{topologyHash,restHash}` canonical lowercase SHA-256.
  Topology hashes versioned little-endian joint count and signed parents. Rest hash
  additionally includes canonical Float32 little-endian matrix bits with negative
  zero normalized. Names are intentionally excluded.
- Failure: adapter rejection/malformed digest or close during either await rejects;
  no signature is published from a changed/closed owner.

### AX-ADB-034 — `mapSkeletonRebase`

- Input: live base/target descriptors and caller `Uint16Array` capacity at least
  base joint count.
- Output: frozen report `{status:'exact'|'restChanged'|'reordered',
  restMismatchCount}` and base-to-target mapping in caller storage.
- Policy: equal parent arrays map ordinals; exact matrix equality distinguishes
  `exact` from `restChanged`. Reordered rigs map only when every versioned parent-
  relative matrix-path key is unique in both rigs and sets match exactly. Missing,
  extra, cyclic/malformed (rejected at creation), or duplicate/ambiguous keys reject
  before output mutation. Names and nearest-distance guesses are forbidden.
- Complexity/allocation: cold `O(joints*depth)` path construction, bounded at 1024;
  no recursion and no frame use.

### AX-ADB-035 — `destroySkeletonSignatureDescriptor`

- Input: owned descriptor.
- Output: `void`; idempotently releases arrays, zeros joint count, and closes.
  Foreign owners reject; outstanding signature promises recheck and reject.

Tests require standard signature vectors, rename invariance, changed-rest separation,
unique reorder mapping, missing/extra/ambiguous rejection, forests, maximum depth,
matrix/parent/type corruption, caller-output atomicity, adapter mutation/failure,
close during await, teardown, and foreign ownership.

AX-ADB-032 through AX-ADB-035 are APPROVED as isolated tested foundations after
the five-case rebase experiment and all signature/mapping ownership gates passed.
Editable override-layer publication remains the production gate.

## Phase J — non-destructive rig and animation overrides

### AX-ADB-036 — `createRigAnimationOverrideLayer`

- Input: canonical 32-hex base asset ID; canonical topology/rest SHA-256 hashes;
  joint count `[1,1024]`; and owned `Float32Array` clip durations count `[0,256]`,
  each finite `(0,86400]` seconds.
- Output: frozen opaque empty layer exposing base identity/signatures, joint/clip/
  event counts, generation zero, and closed state. It owns copied durations,
  neutral joint TRS corrections, empty names/events, unmodified clip policies,
  and all-one masks. Source bytes and decoded scene owners are never retained.

### AX-ADB-037 — `setRigJointOverride`

- Input: live layer, joint index, NFC trimmed rename of `[0,64]` scalars (empty
  clears), finite translation components `[-100000,100000]`, normalized quaternion
  components `[-1,1]` within `1e-4`, and scale multipliers in
  `[-1000,-0.001]|[0.001,1000]`.
- Output: `void`; atomically stores Float32-canonical TRS/name and increments the
  safe generation only on an exact change. Neutral TRS plus empty name clears the
  joint override. Quaternion sign is canonicalized to nonnegative W, then X/Y/Z.

### AX-ADB-038 — `setAnimationClipOverride`

- Input: live layer, clip index, finite trim `0 <= start < end <= sourceDuration`,
  loop boolean, and root-motion axes bit mask integer `[0,7]` (`X=1,Y=2,Z=4`).
- Output: `void`; exact changed-only generation publication. Full source interval,
  loop false, and mask zero is neutral. A trim excluding an existing event rejects.

### AX-ADB-039 — `setAnimationJointMask`

- Input: live layer, clip/joint indices and finite weight `[0,1]`.
- Output: `void`; stores canonical Float32 weight in the bounded clip-major mask
  and advances generation only on change. Weight one is neutral.

### AX-ADB-040 — `setAnimationEventMarker`

- Input: live layer; canonical 32-hex event ID; clip index; finite time inside the
  current inclusive trim interval; NFC trimmed event name `[1,64]` scalars.
- Output: `void`; inserts in stable creation order or atomically replaces the same
  ID, with maximum 1,024 events and changed-only generation.

### AX-ADB-041 — `removeAnimationEventMarker`

- Input: live layer and canonical event ID.
- Output: boolean; removes an existing event and advances generation, or returns
  false as an exact no-op. Malformed identity rejects.

### AX-ADB-042 — `rebaseRigAnimationOverrideLayer`

- Input: live layer; canonical target topology/rest hashes; caller-owned
  `Uint16Array` old-to-new joint mapping of exact joint count forming a permutation;
  and boolean `acceptRestChange`.
- Output: `void`; atomically remaps joint TRS/names and every clip mask, updates
  expected hashes, and advances generation once. Different rest hash rejects unless
  explicitly accepted. Same topology requires identity mapping; changed topology
  requires a non-identity mapping. Clip policies/events are preserved.
- Failure: duplicate/out-of-range mapping, unsafe rest change, malformed hashes,
  generation exhaustion, or allocation failure leaves the former layer exact.

### AX-ADB-043 — `readRigAnimationOverrideSnapshot`

- Input: live layer.
- Output: deeply frozen callback-free snapshot with generation, identities,
  overridden joint records, overridden clip policies, non-one mask entries, and
  stable event records. All arrays/records are independently owned.

### AX-ADB-044 — `destroyRigAnimationOverrideLayer`

- Input: owned layer.
- Output: `void`; idempotently releases every array/string/event owner, zeros live
  counts/generation/identities, and closes. Foreign owners reject.

Tests require neutral/changed/no-op behavior, quaternion sign and Float32 policy,
negative scale, trims/boundaries, masks, stable event insert/replace/remove,
capacity, exact and reordered rebase, explicit changed-rest acceptance, mapping
permutation rejection and rollback, snapshot isolation, maximum joint×clip/event
storage, generation/closed/foreign ownership, and immutable source evidence.

AX-ADB-036 through AX-ADB-044 are APPROVED as isolated tested foundations after
all bounded editing, sparse snapshot, maximum-storage, and failure-atomic rebase
gates passed. Asset-viewer integration and runtime/bake adapters remain gated.

## Phase K — glTF skin/signature binding

### AX-AST-021 — `createSceneSkeletonBinding`

- Input: approved decoded glTF scene and skin index.
- Output: frozen opaque binding owning one AX-ADB-032 descriptor plus descriptor-
  joint-to-skin-ordinal and descriptor-joint-to-scene-node mappings. Joints are
  reordered into stable parent-first order even when the glTF skin array is not.
- Topology: each joint parent is its nearest scene ancestor also present in the
  skin; intervening non-joint nodes are permitted. Forest roots and siblings are
  ordered by original skin ordinal. Duplicate/out-of-range joints, parent cycles,
  malformed node matrices, and unreachable ordering reject before ownership.
- Matrices: descriptor rest matrices are exact copied joint node local matrices.
  This intentionally fingerprints the authored joint-local rest hierarchy; future
  inclusion of intervening-node transforms requires a separately measured contract.

### AX-AST-022 — `copySceneSkeletonSkinOrdinals`

- Input: live binding and caller `Uint16Array` of at least joint count.
- Output: caller prefix mapping descriptor joint to original skin joint ordinal.

### AX-AST-023 — `copySceneSkeletonNodeIndices`

- Input: live binding and caller `Uint32Array` of at least joint count.
- Output: caller prefix mapping descriptor joint to decoded scene node index.

### AX-AST-024 — `destroySceneSkeletonBinding`

- Input: owned binding.
- Output: `void`; idempotently destroys the child signature descriptor, releases
  mappings, zeros counts, and closes. Foreign owners reject.

### AX-AST-025 — `deriveSceneSkeletonSignatures`

- Input: live binding and AX-ADB-005 digest adapter.
- Output: AX-ADB-033 signature promise while retaining child ownership; close
  during hashing rejects through the child descriptor lifecycle.

### AX-AST-026 — `mapSceneSkeletonRebase`

- Input: live base/target bindings and caller `Uint16Array` capacity.
- Output: AX-ADB-034 report plus descriptor-order mapping. Neither child descriptor
  escapes, preventing external destruction of binding-owned signature authority.

Tests require `animation.glb`, deliberately shuffled joints, intervening non-joint
ancestors, forests, duplicate/missing/cyclic/hostile scenes, mapping/output
isolation, maximum joints, child descriptor lifecycle, teardown, and foreign owners.

AX-AST-021 through AX-AST-026 are APPROVED as isolated tested foundations after
the real 24-joint `animation.glb` gate, stable arbitrary-order mapping, maximum-
joint iterative construction, malformed-scene rejection, and ownership teardown
tests passed. Asset-viewer/runtime integration remains gated.

## Phase L — non-destructive asset override editor

### AX-APP-052 — `initializeAssetOverrideUi`

- Input: document containing the specified native rig/clip/mask/event controls,
  and the AX-ADB-005 digest adapter.
- Output: frozen opaque UI owner in an unbound state. Initialization validates
  every control before installing listeners. The editor never owns source bytes,
  decoded images, renderer state, or an import-manager lease.
- Interaction: joint rename/TRS correction, clip trim/loop/root axes, per-joint
  mask weight, and event insertion/removal publish only to AX-ADB-036 ownership.
  Invalid edits preserve the prior layer and publish a polite error.

### AX-APP-053 — `bindAssetOverrideScene`

- Input: live UI owner, approved decoded scene, canonical 32-hex catalog asset
  identity, and skin index. Scenes require one skin and at least one animation.
- Output: promise of `void`; builds AX-AST-021, derives both signatures, then
  atomically replaces the prior binding/layer only if the UI operation generation
  is still current. Clip durations are copied as Float32 values. Superseded or
  failed binds destroy all partial ownership and cannot change the visible editor.
- Rebinding the same or another immutable source creates a fresh neutral override
  layer; source bytes and decoded scene arrays are never mutated.

### AX-APP-054 — `readAssetOverrideSnapshot`

- Input: live bound UI owner.
- Output: AX-ADB-043 deeply frozen snapshot. Unbound/closed owners reject. This is
  the sole production bridge for later runtime and explicit bake adapters.

### AX-APP-055 — `destroyAssetOverrideUi`

- Input: owned UI facade.
- Output: `void`; invalidates pending hashes, removes every listener, destroys the
  layer and skeleton binding, clears generated options/status, and closes
  idempotently. Foreign owners reject.

### AX-APP-056 — `clearAssetOverrideScene`

- Input: live UI owner and a bounded user-facing reason string of `[1,128]`
  Unicode scalars without control characters.
- Output: `void`; invalidates pending binds, destroys the current layer/binding,
  clears generated controls, and returns to a disabled unbound state. This lets
  static or unskinned imports replace an animated asset without stale edits.

Tests require missing/wrong controls, real `animation.glb`, all edit families,
invalid-edit rollback, immutable scene evidence, bind replacement/hash failure,
close during hashing, snapshot isolation, listener teardown, and foreign owners.

AX-APP-052 through AX-APP-055 are APPROVED as isolated tested foundations after
the real 24-joint/20-clip fixture, every override family, immutable-source,
failure-atomic hashing, closed-owner, and listener-lifecycle gates passed.
Production and browser integration remain gated.

AX-APP-056 is APPROVED after animated-to-static replacement, generated-control
clearing, reason validation, exact child release, and lifecycle tests passed.

## Phase M — compiled live animation override projection

### AX-ANI-023 — `createAnimationOverrideProgram`

- Input: AX-ADB-043 snapshot; selected clip index `[0,255]`; exact positive
  immutable source duration `(0,86400]` seconds; descriptor-joint-to-scene-node
  `Uint32Array` of `[1,1024]`; and scene node count `[1,65535]`.
- Output: frozen opaque program owning sorted sparse affected-node records,
  source clock policy, root-motion axes, source identity/signatures/generation,
  and closed state. Mapping nodes must be unique and in range. Duplicate sparse
  joint/clip/mask records, non-finite values, invalid quaternions, and mismatched
  joints reject before publication.
- Policy: absent clip policy preserves Axiom's source-loop behavior. An explicit
  policy maps into `[start,end]`, loops only when `loop=true`, and otherwise
  clamps. Masking blends sampled TRS toward the player's immutable base TRS.
  Correction translation adds, scale multiplies, and normalized correction
  rotation post-multiplies the masked local rotation. Rename/event metadata is
  excluded from pose work.
- Allocation: cold `O(joints + sparse overrides)` compilation. Storage is
  proportional only to pose-affected joints; no source tracks/keys are copied.

### AX-ANI-024 — `mapAnimationOverrideTime`

- Input: live program and finite non-negative absolute time `[0,Number.MAX_VALUE]`.
- Output: finite source-clip seconds. Inherited source looping uses modulo source
  duration; explicit looping uses modulo trimmed duration; explicit once clamps
  at the inclusive end. No allocation.

### AX-ANI-025 — `applyAnimationOverridePose`

- Input: live program and compatible AX-ANI-002 player already sampled at the
  AX-ANI-024 source time.
- Output: `void`; updates only compiled node TRS and matrices in descriptor-node
  order. Player duration/node capacity must match. No allocation and failure-
  atomic validation occurs before the first pose write.

### AX-ANI-026 — `sampleAnimationPlayerOverride`

- Input: compatible player, live program, and absolute time.
- Output: mapped source time; calls AX-ANI-003 exactly once then AX-ANI-025.
  No steady-state allocation.

### AX-ANI-027 — `readAnimationOverrideRootMotionAxes`

- Input: live program.
- Output: integer bit mask `[0,7]`; allocation-free.

### AX-ANI-028 — `destroyAnimationOverrideProgram`

- Input: owned program.
- Output: `void`; releases sparse arrays and identities, zeros facade values, and
  closes idempotently. Foreign owners reject.

### AX-ANI-029 — `sampleAnimationBlendOverride`

- Input: live active AX-ANI-010 blend workspace, fixed delta `[0,0.1]` seconds,
  and a live program compiled for the workspace target clip/player.
- Output: boolean completion result identical to AX-ANI-012. It advances the
  target absolute clock, maps/samples/patches the target pose, then performs the
  same smoothstep and node-mask blend into the production graph. Interrupted
  blends continue to use the already-visible output as their next source.
- Allocation: none after cold blend/program creation. Program/player/scene node
  counts and source duration are validated before any clock or pose mutation.

Tests require neutral equivalence, trim boundaries, inherited/explicit loop and
once clocks, masks `0/partial/1`, translation/rotation/negative-scale correction,
unanimated corrected joints, exact matrix recomposition, malformed/duplicate
snapshots and mappings, maximum joints, source immutability, 10,000 warm samples
without typed-array construction, teardown, and foreign ownership.

AX-ANI-023 through AX-ANI-028 are APPROVED as isolated tested foundations after
exact neutral equivalence, sparse/dense experiment equivalence, clock-policy,
pose math, immutable-source, malformed-input, unanimated-joint, maximum-storage,
10,000-sample allocation, and lifecycle gates passed. Scene-engine and editor
publication integration remain gated.

AX-ANI-029 is APPROVED after patched-target-before-blend, smoothstep midpoint,
exact completion pose, invalid delta/program compatibility, and stale-pose tests.

## Phase N — scene/editor override publication

### AX-ANI-030 — `configureSceneAnimationOverride`

- Input: live scene engine plus either `null` to clear, or an AX-ADB-043 snapshot
  and descriptor-joint-to-scene-node `Uint32Array` matching the asset skin.
- Output: `void`; candidate-compiles the active clip before atomically replacing
  current override ownership. The engine owns a mapping copy and the deeply frozen
  snapshot. Active blends are cancelled to their current source clip before an
  edit publication; root-motion state is rebuilt from joint zero only when the
  selected policy requests axes and the clip owns exactly one root translation.
- Failure: malformed/incompatible snapshot, allocation, program, or root-motion
  construction leaves the previous runtime override and visible pose exact.

### AX-ANI-031 — `sampleSceneAnimationOverride`

- Input: live engine, its current player, and non-negative absolute time.
- Output: boolean; `false` when unconfigured, otherwise samples the owned current
  program and returns `true`. No allocation.

### AX-ANI-032 — `beginSceneAnimationOverrideTransition`

- Input: live configured engine, target clip, and newly created blend-target player.
- Output: boolean configured flag; candidate-compiles target program and atomically
  replaces any interrupted target program. Unconfigured engines return false.

### AX-ANI-033 — `sampleSceneAnimationOverrideTransition`

- Input: live engine, active blend workspace, and fixed delta `[0,0.1]`.
- Output: `null` when unconfigured, otherwise AX-ANI-029 completion boolean.

### AX-ANI-034 — `commitSceneAnimationOverrideTransition`

- Input: live configured engine, target clip, and player being published.
- Output: `void`; verifies target ownership, destroys the former current program,
  and promotes target exactly once. Missing/mismatched target rejects atomically.

### AX-ANI-035 — `selectSceneAnimationOverrideClip`

- Input: live engine, selected clip, and compatible new current player.
- Output: boolean configured flag; candidate-compiles and atomically replaces the
  current program and clears an interrupted target. Unconfigured returns false.

### AX-ANI-036 — `readSceneAnimationOverrideRootMotionAxes`

- Input: live engine.
- Output: current axes `[0,7]`, or zero when unconfigured. No allocation.

### AX-ANI-037 — `destroySceneAnimationOverride`

- Input: scene engine identity.
- Output: `void`; destroys current/target programs and releases retained frozen
  snapshot/mapping exactly once. Engines without state are an idempotent no-op.

### AX-ANI-038 — `readSceneAnimationOverrideRootNode`

- Input: live engine identity.
- Output: descriptor joint-zero scene node `[0,65534]`, or `-1` when
  unconfigured. It is paired with AX-ANI-036 so scene runtime can rebuild
  root-motion extraction after configure, selection, or transition completion.
  No allocation.

### AX-APP-057 — `setAssetOverridePublisher`

- Input: live override UI and nullable callback accepting a deeply frozen
  AX-ADB-043 snapshot or `null` for an unbound/static asset.
- Output: `void`; replacement validates by synchronously publishing current state
  before ownership. Successful edits, binds, and clears publish once afterward.
  Callback failure never mutates immutable source/catalog ownership; an edit that
  was already authoritatively stored remains stored and the editor reports that
  preview publication failed so it can be retried rather than silently diverging.
- Allocation: callback/snapshot allocation occurs only on user edits/binds/clears,
  never per frame.

Integration tests require configure/clear, clip select, cross-fade completion and
interruption, edit during active blend, root axes, publisher replacement/failure,
static import clear, source immutability, engine teardown, context recovery, rapid
20-clip switching, and warm-frame allocation evidence.

AX-APP-057 is APPROVED after immediate publisher validation, bind/edit/clear
sequence, replacement callback failure, retained authoring state, diagnostic,
teardown, and no-frame-callback evidence passed.

AX-ANI-030 through AX-ANI-037 are APPROVED as isolated tested foundations after
configure/replace/clear, current sampling, cross-fade completion, interrupted
target replacement, immediate selection, stale identity, failure atomicity,
root-axis, inert-unconfigured, and idempotent lifecycle gates passed.

AX-ANI-038 is APPROVED after configured mapping, replacement, clear, and
unconfigured sentinel tests passed.

## Phase O — canonical immutable override bake/export

Phase O deliberately exports a lossless Axiom override artifact before any
resampled GLB exporter. glTF cannot directly encode Axiom masks, loop/root policy,
or events; an implicit GLB conversion would invent a sampling-quality policy.

### AX-ADB-045 — `encodeRigAnimationOverrideArtifact`

- Input: deeply frozen AX-ADB-043 snapshot and asynchronous SHA-256 adapter that
  accepts an owned `Uint8Array` and returns exactly 32 bytes.
- Output: promise of a deeply frozen result containing independently owned UTF-8
  bytes, lowercase 64-character digest, `.axiom-animation.json` media type, and
  deterministic filename. The canonical payload includes format/version,
  `lossless-sparse-v1` bake policy, base ID, topology/rest hashes, generation,
  joints, clips, masks, and events. Object keys and record arrays have fixed
  order; finite numbers use JSON's shortest round-trippable decimal form.
- Bounds: maximum 16 MiB UTF-8 payload, 1024 joints, 256 clips, 262,144 masks,
  1024 events, 64 Unicode scalars per name. Control characters, non-NFC strings,
  duplicate or unsorted record identities, invalid ranges, sparse arrays, and
  non-finite numbers reject before hashing.
- Ownership/failure: never mutates or retains the snapshot/adapter inputs. Hash
  or validation failure publishes nothing. Digest covers the canonical payload
  without a digest field; the final envelope embeds that digest as provenance.
  Cold-path only, `O(payload bytes)` time and memory.

### AX-ADB-046 — `verifyRigAnimationOverrideArtifact`

- Input: artifact bytes `[2,16 MiB]` and SHA-256 adapter.
- Output: promise of the deeply frozen validated AX-ADB-043 snapshot and digest.
  It requires the exact canonical byte representation, supported format/policy,
  embedded/computed digest equality, and every AX-ADB-045 structural bound.
- Failure: malformed UTF-8/JSON, extra/missing keys, unsupported version/policy,
  invalid ownership fields, noncanonical ordering/numbers, or digest mismatch
  rejects without retaining source bytes.

Phase O acceptance requires deterministic duplicate export, standard digest
adapter, hostile/mutating adapter, Unicode, maximum-bound, invalid ordering,
tamper/digest, snapshot isolation, and export/import round-trip tests before
either function may enter production.

AX-ADB-045 and AX-ADB-046 are APPROVED after deterministic duplicate export,
Web Crypto SHA-256, mutating-adapter isolation, NFC rejection, 1,024-joint
boundary, tamper, digest-length, record-order, noncanonical-byte, ownership, and
exact frozen round-trip gates passed.
