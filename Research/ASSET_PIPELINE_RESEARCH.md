# asset database and derived-product research

Status: RESEARCH COMPLETE — implementation requires specification and experiments  
Date: 2026-08-07

## Scope and constraints

M22 must turn local GLB import into an editor asset domain: stable catalog identity,
content deduplication, dependencies, transactional import/reimport, thumbnails,
staged CPU/GPU residency, bounded eviction, and non-destructive rig/animation
overrides. It remains dependency-free TypeScript and must work in the generated
single-HTML editor. Imported bytes and decoded owners are untrusted and bounded.

This phase does not create the M23 entity runtime or silently rewrite source GLB
files. Scene entities will eventually reference stable asset IDs; runtime builds
will compile those IDs to dense handles.

## Primary-source evidence

- The W3C File API defines `Blob` as immutable raw bytes, asynchronous main-thread
  reads, range `slice()`, streams, and independently owned `arrayBuffer()` results.
  Axiom may retain an immutable Blob/byte owner but must not trust filename, MIME,
  modified time, or a prior read as identity.
- Web Crypto Level 2 defines asynchronous SHA-256 digesting and copies the input
  BufferSource. Axiom already has a browser-compatible injected SHA-256 boundary;
  source content hashes should reuse it instead of creating a second hash policy.
- The HTML Standard makes transferred ArrayBuffers unusable in the sender. Worker
  decode therefore needs explicit transfer ownership and cancellation publication;
  a buffer cannot remain simultaneously authoritative on both sides.
- IndexedDB transactions abort on request/I/O/quota failures and durability varies.
  Browser storage is quota-bound and may be evicted; OPFS is likewise private and
  quota-bound. The portable `.axiom` project remains authoritative, while browser
  storage is cache/autosave acceleration with verified reconstruction.
- Unity's official Asset Database separates source metadata from artifact results
  and tracks artifact dependencies; dependency change triggers reimport.
- Godot's official import process keeps source assets distinct from hidden derived
  resources, records per-asset import configuration, automatically reimports on
  source checksum change, and treats derived cache deletion as recoverable.
  Godot's 3D import documentation also avoids saving over the original foreign
  scene, supporting Axiom's immutable-source/override rule.
- Khronos glTF 2.0 defines the source graph of buffers, buffer views, accessors,
  images, textures, materials, meshes, nodes, skins, and animations. A GLB's
  internal references are part of one source artifact; future external glTF URI
  support must surface explicit catalog dependencies and URI security policy.

Sources reviewed: W3C File API (2026 Working Draft), W3C Web Cryptography Level 2,
WHATWG HTML structured clone/transfer rules, IndexedDB and Storage quota guidance,
Khronos glTF 2.0, Unity Asset Database/refresh manuals, and Godot stable/latest
asset pipeline/import configuration manuals.

## Selected ownership model

Each catalog entry has four independent identities:

1. `assetId`: durable UUIDv7 project identity used by scenes, overrides, and saves.
2. `sourceHash`: lowercase SHA-256 of exact immutable source bytes.
3. `recipeHash`: SHA-256 of canonical typed import settings plus importer semantic
   version and target capability profile.
4. `artifactKey`: SHA-256 domain over source hash, recipe hash, ordered dependency
   artifact keys, artifact kind, and schema version.

Two entries may intentionally share source/artifact hashes while retaining distinct
asset IDs, labels, folders, references, and override layers. Filename and modified
time are display/change hints only. Deduplication shares immutable byte/artifact
owners by exact hash with explicit reference counts; it never merges authoring IDs.

Catalog snapshots are immutable. Mutation builds a complete candidate entry and
derived set, validates dependencies and byte ledgers, then publishes one new
snapshot. Failed import/reimport leaves the prior entry, scene references, current
GPU owners, thumbnails, and cache index intact. Old owners release only after the
new snapshot and live renderer replacement are both committed.

## Dependency graph

Dependencies are stable asset IDs with a declared role and minimum artifact kind.
Edges are sorted by ID/role for canonical hashing. Import constructs a candidate
graph and performs deterministic iterative color DFS/topological sorting:

- self edges and cycles reject with a bounded source-to-source diagnostic path;
- missing dependencies reject before decode;
- changing a dependency invalidates only reverse-reachable artifact keys;
- dependency hash, not modified time, controls rebuild;
- maximum entries, edges, depth, fan-out, diagnostic length, and rebuild work are
  fixed by the project schema before untrusted traversal.

GLB initially has no external catalog dependency because all supported resources
are embedded. Rig/animation override assets depend on their base model/rig by stable
ID and expected skeleton signature.

## Import and reimport transaction

1. Validate file name/type/declared size and cancellation before reading.
2. Read independently owned bounded bytes; verify the size did not race.
3. SHA-256 exact bytes and check the immutable source store.
4. Validate canonical recipe and compute recipe/artifact keys.
5. Decode into a private staging owner using the already-approved hostile GLB path.
6. Generate bounded metadata, dependency list, thumbnail input, and byte estimates.
7. Validate all outputs again at the publication boundary.
8. Persist source/artifact candidate and verify readback when storage is available.
9. Atomically publish catalog snapshot; notify live consumers transactionally.
10. Release replaced staging/derived owners only after consumer success.

Cancellation is honored through step 8. After catalog publication, success is
authoritative and cancellation cannot retrospectively invalidate it. Progress is
monotonic stage evidence, not an estimate derived from attacker-controlled counts.

## Derived products and thumbnails

Initial artifact kinds are metadata, decoded scene, thumbnail, collision proxy,
and future LOD. Every artifact is rebuildable from source+recipe+dependencies;
portable projects need source bytes or a declared external-source policy, not cache
internals.

Thumbnail generation uses the production renderer in a separate bounded target or
an isolated deterministic thumbnail scene. It waits for two stable frames, uses a
fixed camera/light/tone profile and maximum 256×256 output, then encodes a bounded
PNG/WebP only if supported. Thumbnail pixels are cosmetic and never participate in
artifact identity. Context loss invalidates GPU work and restarts from CPU artifact.

## Residency and eviction

Residency stages are `metadata`, `source-bytes`, `cpu-decoded`, and `gpu-resident`.
Each stage owns an exact byte ledger, reference/pin count, last-use generation, and
measured rebuild cost. Eviction is deterministic within a snapshot:

1. never evict pinned/live-scene owners;
2. evict zero-reference GPU owners before CPU/source owners;
3. score candidates by bytes freed divided by bounded rebuild-cost estimate, with
   last-use age and stable asset-ID tie breaks;
4. apply high/low watermarks and a per-frame release budget to prevent thrash;
5. retain source bytes only when portable project/cache policy permits it.

The quality governor may request residency budgets later, but it cannot alter
authoritative asset identity or scene references.

## Non-destructive rig and animation overrides

An override is a separate typed asset referencing a base asset ID, source skeleton
signature, and optional clip IDs. Operations are ordered, versioned, bounded data:
bone mapping/rename, rest-pose correction, clip trim, loop policy, event markers,
root-motion policy, masks, additive reference, and authored replacement tracks.

Reimport rebases overrides only when stable signatures match. Ambiguity or missing
bones produces a diagnostic and keeps the last valid artifact; it never guesses and
never edits source bytes. Explicit Bake creates a new source asset with a new asset
ID/hash and preserves provenance to base+override IDs.

## Worker decision

M22 first implements the deterministic synchronous catalog core independently of
DOM and workers. Worker decode is added only after measurement because current GLB
decode also creates browser image owners and production graphs. A worker protocol
must use exact messages, transferable byte ownership, monotonically fenced job IDs,
AbortSignal-to-message cancellation, maximum in-flight bytes, and result
revalidation. Main-thread publication remains authoritative.

Adopt worker decode only if a representative 20–100 MiB corpus reduces p95 input
latency by at least 50% while total import time regresses less than 15% and peak
combined memory stays below 1.25× the synchronous control. Otherwise retain staged
main-thread decode with visible progress.

## Novel hypotheses and rejection gates

1. **Merkle artifact keys:** dependency artifact keys make reverse invalidation
   implicit. Reject if canonical key computation exceeds 2% of import time or
   diagnostics cannot explain the first changed dependency.
2. **Two-phase live reimport:** stage CPU+GPU candidate beside old live owners and
   swap only at a frame boundary. Adopt if failure injection at every stage never
   loses a visible asset and peak memory is bounded by an explicit admission check.
3. **Skeleton signature layers:** hash parent-relative normalized bone topology and
   rest transforms separately from names. Adopt only if valid renamed rigs rebase
   deterministically while structurally ambiguous rigs always reject.
4. **Rebuild-value eviction:** bytes/rebuild-microsecond scoring may outperform LRU.
   Adopt only if trace replay cuts p95 reload stalls by 25% without >5% additional
   eviction churn or starvation.
5. **Progressive metadata-first GLB:** parse container/JSON and publish safe catalog
   metadata before geometry decode. Adopt only if cancellation and hostile-input
   validation cannot expose a catalog entry later invalidated by full decode; the
   entry must remain explicitly `staging`, never referenceable.
6. **Content-defined source chunks:** useful for future very large reimports, but
   reject in M22 unless duplicate-heavy corpus saves at least 20% storage after
   index overhead and does not complicate portable-file integrity.

## Required experiments before implementation promotion

- Duplicate-heavy corpus: distinct IDs sharing exact source/artifact owners and
  exact reference-count teardown.
- Transaction failure injection at every read/hash/decode/thumbnail/persist/swap
  stage, including callback failure and context loss.
- Reimport with identical bytes, changed recipe, changed dependency, corrupt source,
  cancelled source, and live renderer replacement.
- Adversarial dependency graphs: cycle, self-edge, missing node, maximum chain,
  maximum fan-out, reorder, duplicate edges, and reverse invalidation oracle.
- Residency trace: pinned owners, high/low watermarks, deterministic ties, thrash,
  quota denial, eviction/redecode accounting, and context reconstruction.
- Override corpus: renamed compatible skeleton, changed rest pose, missing/duplicate
  bones, clip replacement, source reimport, failed rebase, and explicit bake.
- Browser: native chooser manual boundary, programmatic File path, IndexedDB denial,
  reload, 320 px asset UI, thumbnail context loss, cancellation, memory tripwire,
  and standalone compatibility.

## Implementation order

1. Immutable bounded catalog entry/snapshot and source/artifact key types.
2. Dependency graph validation, topological order, and reverse invalidation.
3. Transactional staging/publication core with failure injection.
4. Source/artifact shared ownership and exact byte ledger.
5. Editor asset-library UI and existing GLB importer adapter.
6. Deterministic thumbnail owner and browser/context gates.
7. Residency policy experiment and measured adoption.
8. Non-destructive rig/animation override schema, rebase diagnostics, and UI.
9. Worker experiment; integrate only if its published gates pass.

No M22 function may enter production until its contract names exact types, limits,
ownership, failure atomicity, cancellation boundary, complexity, allocations,
dependencies, and tests.

## Experiment result

The deterministic 100,000-entry/1,000-unique-source corpus completed catalog
construction in 9.16 ms on the available host. Exact source sharing retained
4,096,000 bytes instead of 409,600,000 bytes (99% saving). Changing the first
non-root dependency invalidated the exact 65,535-entry reverse cone in 2.20 ms
without scanning source bytes. All 16 injected pre-publication failure stages kept
generation 7 and its state hash unchanged; the complete candidate published once
as generation 8. Repeated structural runs produced identical invalidation counts
and state hashes. This approves the selected shared-source, dense adjacency, and
candidate-before-publication directions for formal specification; it does not yet
approve any callable catalog function.

### Residency-policy experiment result

The deterministic 512-asset/50,000-request mixed-size trace compared ordinary LRU
with the proposed bytes-freed-per-rebuild-microsecond policy under the same 32 MiB
budget. Rebuild-value scoring reduced p95 reconstruction stall from 12,000 µs to
600 µs (95%), but caused 43,814 evictions versus LRU's 37,654: 16.36% additional
churn, exceeding the published 5% ceiling. The novel policy is therefore REJECTED
for M22. Axiom will initially use staged deterministic LRU, retain rebuild-cost
telemetry for future representative hardware traces, and avoid claiming a
synthetic latency win that fails the anti-thrash criterion.

### Skeleton rebase experiment result

The five-case deterministic corpus accepted name-only changes with exact ordinal
topology, separately detected one changed rest transform, and mapped a uniquely
identifiable reordered hierarchy. It rejected a missing-bone target and a reordered
structurally symmetric target whose mapping was ambiguous. This approves a
two-level policy: exact parent topology uses stable joint ordinals regardless of
names; reordered topology may rebase only through unique parent-relative rest-path
signatures. Duplicate signatures reject rather than using names or proximity as a
guess. Topology and rest hashes remain separate so changed rest pose is diagnostic,
not silently treated as the same bind skeleton.

### Live override projection research and experiment result

Primary-source review used the Khronos glTF 2.0 specification, Godot's stable
AnimationTree/root-motion documentation, and Unity's current Animation Clip and
Root Motion manuals:

- https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
- https://docs.godotengine.org/en/stable/tutorials/animation/animation_tree.html
- https://docs.unity.cn/Manual/class-AnimationClip.html
- https://docs.unity.cn/Manual/RootMotion.html

glTF defines immutable source sampler inputs/outputs and joint-node animation; it
does not define editor trims, masks, events, or root-motion policy. Established
engines therefore retain imported clips and project per-clip trim/loop/root/mask
metadata at playback. Axiom follows that separation and rejects track rewriting as
the default runtime representation because it duplicates source curves, weakens
reimport provenance, and makes every small edit an `O(keys)` rebuild.

The selected novel representation is a generation-compiled sparse pose patch
program. Clock policy maps absolute playback time into the immutable source clip;
the ordinary player samples once; then only joints with a non-neutral mask or TRS
correction are blended/corrected and have local matrices recomposed. Joint renames
remain editor metadata. Event traversal is a separate bounded interval query so
render sampling cannot trigger gameplay effects or allocate callback work.

The deterministic control experiment used 128 joints, eight patched joints, and
100,000 iterations. Sparse traversal completed in 11,897 microseconds versus
21,308 microseconds for a dense joint scan, a 1.79x speedup on the available host.
Its model storage was 368 bytes versus 5,632 bytes (93.47% less), and both paths
produced the same Float32 checksum `1256.911865234375`. Performance is supporting
evidence rather than a portable guarantee; exact-result, bounded-storage, and
zero-steady-state-allocation gates remain mandatory. Sparse compilation is adopted,
with a dense fallback explicitly rejected unless future traces show most joints
patched for sustained workloads.
# 2026-08-07 immutable animation bake/export review

Primary-source review confirms that glTF animation channels have a single target
node/path, strictly increasing floating-point time accessors, and only STEP,
LINEAR, or CUBICSPLINE interpolation. Partial masks, clip-loop policy, root-motion
policy, and event markers therefore cannot be losslessly represented by merely
editing existing glTF channel metadata. Baking them directly into a GLB requires
resampling and creates a quality/size policy that must never be implicit.

The selected first export is a canonical Axiom animation-override artifact, not a
silently lossy GLB rewrite. It contains the immutable sparse snapshot plus exact
base identity, topology/rest signatures, generation, format version, bake policy,
and a SHA-256 provenance digest. A later universal GLB exporter must expose its
sample rate and error tolerances and verify its generated GLB with the production
loader before publication.

Browser delivery uses an immutable `Blob` and a short-lived object URL with an
immediate download fallback. The File System Access picker is not the primary
path because it is limited-availability, secure-context-only, and requires
transient user activation; this would break Axiom's confirmed direct-file mode.

Novel decision: provenance is content-addressed over the canonical payload before
the digest field is attached. This makes export verification independent of file
name, download time, object URL, and host browser, while keeping generation as an
auditable authoring input. Rejection gates are nondeterministic bytes, mutation of
the live layer/base asset, a digest mismatch, an artifact above 16 MiB, or any
unbounded recursion/string growth.

Sources:

- Khronos glTF 2.0.1 specification, animation and asset metadata:
  https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
- W3C File API, immutable Blob and object-URL lifetime:
  https://www.w3.org/TR/FileAPI/
- MDN `showSaveFilePicker`, limited availability and secure/user-activation rules:
  https://developer.mozilla.org/en-US/docs/Web/API/Window/showSaveFilePicker
