# project identity and persistence specifications

Status: AUTOMATED COMPLETE — DIRECT-FILE MANUAL GATE PENDING  
Version: 0.1.0  
Date: 2026-08-06

These contracts consume `Research/PROJECT_PERSISTENCE_RESEARCH.md`.
AX-PRJ-001 through AX-PRJ-030 and AX-APP-023 through AX-APP-024 passed focused,
hostile, deterministic, performance, type, governance, regression, accessibility,
and integrated Chrome gates on 2026-08-07. They are approved and production
integrated. Hosted rebuilt standalone New/Open and embedded reload pass; direct-file
chosen-location Save/reopen remains a manual compatibility gate.

## Shared limits and ownership

- Project UTF-8 manifest: `[2,67,108,864]` bytes.
- Tree: depth `[1,128]`, values `[1,4,000,000]`, string length
  `[0,1,048,576]` UTF-16 code units.
- Schema versions: positive safe integers; this implementation initially owns v1.
- Revision: safe integer `[0,Number.MAX_SAFE_INTEGER]`, monotonically increasing.
- Durable ID: lowercase RFC 9562 UUIDv7 canonical text, exactly 36 ASCII characters.
- Digests: lowercase SHA-256 hexadecimal, exactly 64 characters.
- Inputs are read-only unless a caller-owned output/state mutation is explicit.
- Validation is failure-atomic; partial documents, commands, journals, or
  checkpoints never escape.

## Phase A — identity and canonical encoding

### AX-PRJ-001 — `createProjectIdGenerator`

- Input: optional initial Unix millisecond timestamp safe integer
  `[0,2^48-1]` and initial sequence `[0,4095]`; default state is uninitialized.
- Output: newly owned `ProjectIdGenerator` with last timestamp, sequence, and a
  reusable 8-byte entropy workspace.
- Mutation: none outside the returned owner; one cold allocation.
- Errors: `RangeError` for invalid or incoherent initial state.

### AX-PRJ-002 — `generateProjectUuidV7`

- Input: owned generator, Unix milliseconds `[0,2^48-1]`, and
  `ProjectEntropySource(output: Uint8Array): void` which must fill every byte.
- Output: canonical lowercase UUIDv7 string.
- Mutation: atomically advances generator timestamp/sequence after entropy and
  output validation. Clock rollback uses the last timestamp; same-millisecond
  calls increment the 12-bit sequence. Sequence exhaustion throws and does not
  wrap or mutate. Entropy workspace is overwritten and retained.
- Errors: invalid state/time, entropy callback failure, non-byte/detached output,
  exhaustion. No host clock or global random source is read internally.
- Complexity: O(1); returned string is the only required per-ID allocation.

### AX-PRJ-003 — `canonicalizeProjectValue`

- Input: engine-owned value and immutable `ProjectCanonicalLimits` within shared
  maxima. Domain is null, boolean, string, finite number, dense array, or plain
  own-data-property object with string keys. Accessors, symbols, foreign
  prototypes, cycles, holes, unsupported values, NaN/infinity, and excess limits
  reject. Hostile portable data must enter through AX-PRJ-004; proxies are not a
  valid input because ECMAScript cannot identify them without executing traps.
- Output: newly owned JCS-compatible canonical JSON string. Object keys sort by
  UTF-16 code units; arrays retain order; negative zero becomes `0`; numbers use
  ECMAScript JSON serialization. No Unicode normalization.
- Failure atomicity: no source mutation; no partial string returned.
- Complexity: O(nodes + total key sort cost + UTF-8 bytes), cold allocation.

### AX-PRJ-004 — `decodeCanonicalProjectValue`

- Input: UTF-8 `Uint8Array` `[2,67,108,864]` and canonical limits.
- Output: newly owned bounded JSON-domain tree only when strict UTF-8 parsing and
  AX-PRJ-003 re-encoding exactly match the input bytes.
- Rejects BOM, invalid UTF-8, duplicate/noncanonical key order or whitespace,
  invalid JSON/domain/limits, noncanonical numbers, and byte mismatch.
- Complexity: O(bytes + nodes); source bytes remain caller-owned.

### AX-PRJ-005 — `sha256ProjectBytes`

- Input: `Uint8Array` `[0,4,294,967,295]` and a documented asynchronous SHA-256
  adapter returning exactly 32 owned bytes. Production browser adapter uses
  `crypto.subtle.digest`; deterministic tests inject a fixture adapter.
- Output: promise of lowercase 64-character digest.
- Rejects adapter failure or malformed result without publishing a digest.

## Phase B — schema and migration

### AX-PRJ-006 — `validateProjectEnvelope`

- Input: bounded decoded tree and optional pair of expected/actual SHA-256 text.
- Output: newly owned immutable-by-contract `ProjectEnvelopeV1` containing magic,
  schema, UUIDv7 project ID, revision, five section arrays (`worlds`, `assets`,
  `scenes`, `gameplay`, `data`), extension map, and immutable blob descriptors.
  Every section entry is `{id,name,kind,payload}`: UUIDv7 ID, UTF-16-valid name
  `[1,256]`, lowercase ASCII kind `[1,64]`, and an engine-owned canonical-domain
  payload. Blob descriptors are `{sha256,byteLength,mime}` with byte length
  `[0,2^32-1]` and lowercase ASCII MIME `[1,127]`. Section limits are 65,535;
  blobs 262,144; extensions 1,024 namespaced keys with canonical-domain values.
- Rejects unknown required fields, duplicate durable IDs,
  counts/ranges/digests/MIME, unsupported schema, mismatched digest pair, and
  accessors/custom prototypes. Recursively freezes the new ownership graph;
  typed/binary blobs remain external and hash-addressed.

### AX-PRJ-007 — `migrateProjectEnvelope`

- Input: bounded canonical-domain historical envelope, target schema version,
  ordered contiguous pure `ProjectMigration` steps, and a
  `ProjectEnvelopeValidator(value,version)` callback.
- Output: newly owned current envelope after each intermediate result passes its
  version validator.
- Rejects invalid target `[1,256]`, gaps, cycles, wrong output versions, source
  mutation detected by canonical source bytes, or any invalid intermediate. At
  most 256 steps. Determinism is verified by the approval suite replaying each
  migration; runtime performs one migration path.

## Phase C — commands, journal, and recovery

AX-PRJ-008, AX-PRJ-009, and AX-PRJ-014 passed focused canonical, boundary,
malformed, accessors-without-invocation, aliasing, capacity, byte-cap,
duplicate, divergence, and failure-atomic tests on 2026-08-06.

### AX-PRJ-008 — `createProjectJournal`

- Input: validated project ID, base revision/hash, entry capacity `[1,65,536]`,
  retained-byte cap `[1 KiB,64 MiB]`.
- Output: frozen opaque `ProjectJournal` facade with read-only live counters;
  mutable preallocated entry slots and command-ID set remain private in a
  `WeakMap`. Project ID must be UUIDv7 and hash SHA-256 text.

### AX-PRJ-009 — `appendProjectCommand`

- Input: journal and immutable command record with exact keys: UUIDv7 `id`, exact
  `baseRevision`, `resultRevision = base + 1`, SHA-256 `previousHash` and
  `resultHash`, canonical-domain `payload`, canonical-domain `inverse` or null,
  boolean `checkpointBarrier`, and ascending unique UUIDv7 `readIds/writeIds`.
- Output: new journal count/revision.
- Mutation: canonical-clones and recursively freezes the command, measures its
  exact UTF-8 bytes, then publishes one entry atomically. A barrier requires null
  inverse; an undoable command requires non-null inverse. Duplicate IDs,
  divergent bases/hashes, capacity/byte/safe-integer overflow, malformed fields,
  and unsorted/duplicate sets reject.

### AX-PRJ-010 — `recoverProjectJournal`

Approval: APPROVED tested foundation on 2026-08-06 after complete/corrupt/
reordered/duplicate/truncated replay, callback and digest failure containment,
accessor-without-invocation, ownership, cadence invariance, type, and full 226-test
regression gates passed.

- Input: checkpoint envelope, claimed lowercase SHA-256 hash, dense unadorned
  array of at most 65,536 untrusted journal records, pure
  `ProjectCommandApplier(envelope,command): unknown`,
  `ProjectRecoveryValidator(value): ProjectEnvelopeV1`, and AX-PRJ-005 SHA-256
  adapter. The checkpoint is independently canonical-cloned, validated, and
  hash-verified before callbacks run.
- Output: promise of frozen `{envelope,verifiedCount,hash,quarantine}`. Envelope
  is the last independently owned validated state. Quarantine is null after a
  complete replay or frozen `{startIndex,count,commandId,reason}` for the entire
  suffix beginning at the first invalid record; commandId is the canonical UUID
  when safely observable, otherwise null, and reason is bounded to 256 code
  units without exposing callback or adapter internals.
- Requires contiguous revision, previous/result hash chain, command ID uniqueness,
  project-ID stability, validator revision equality, and post-apply canonical
  hash equality. Stops exactly at first failure. Each callback receives owned
  frozen input; callback mutation cannot alter the accepted recovery state.
- Errors: invalid dependencies, checkpoint, checkpoint hash, or records container
  reject the promise. Per-record validation, callback, canonicalization, digest,
  or semantic failure is quarantined and resolves with the prior state.
- Complexity: O(checkpoint bytes + verified record/state bytes); one current
  envelope plus bounded command ownership is retained, never a replay-state list.

### AX-PRJ-014 — `snapshotProjectJournal`

- Input: owned `ProjectJournal`, start index `[0,count]`, maximum entries
  `[0,65,536]`.
- Output: newly owned frozen array containing independent frozen command clones
  from the requested half-open bounded range.
- The live journal and prior snapshots cannot alias mutable command ownership;
  invalid/foreign journals or ranges reject before allocation publication.

### AX-PRJ-011 — `selectProjectCheckpoint`

Approval: APPROVED tested foundation on 2026-08-06 after current/previous,
corruption fallback, exact empty storage, duplicate/unlisted/hybrid/accessor,
forged revision, ownership, type, and full 231-test regression gates passed.

- Input: null head or exact frozen-by-result candidate
  `{projectId,currentGeneration,currentRevision,currentHash,previousGeneration,
  previousRevision,previousHash}` where generation/revision are non-negative safe
  integers and previous fields are either all null or all valid; dense unadorned
  array of zero to two exact generation records
  `{generation,revision,hash,bytes}` with owned `Uint8Array` bytes `[2,64 MiB]`;
  AX-PRJ-004-compatible decoder, envelope validator, and SHA-256 adapter.
- Output: promise of frozen `{checkpoint,hash,generation,diagnostics}`. A verified
  checkpoint is independently owned/frozen. Empty storage returns all three
  selection fields null and diagnostics `[]`. Diagnostics is a frozen bounded
  list of `{generation,reason}` for rejected head-listed candidates only.
- A corrupt current generation falls back to previous and reports diagnostics;
  no hybrid state is constructed. Only exact generation/revision/hash triples
  listed by the head are eligible; unlisted, duplicate, aliased, or hybrid
  records reject before candidate decoding. The current candidate is attempted
  first even if a previous record has a larger forged revision.
- Missing/corrupt listed candidates are diagnostic failures; invalid head,
  dependencies, container shape, duplicate generations, or records not listed by
  the head reject the promise. A non-null head with no verified candidate rejects
  rather than manufacturing an empty project.
- Complexity: O(at most two manifest bytes); candidates are verified sequentially
  so only one decode workspace and final checkpoint need be retained.

## Phase D — persistence adapters

### AX-PRJ-012 — `commitProjectCheckpoint`

Approval: APPROVED tested foundation on 2026-08-06 after rotation, exact
readback, every pre-publication await failure, CAS loss, corruption, abort,
advisory cleanup, type, and full 236-test regression gates passed.

- Input: validated/frozen project envelope, journal cutoff revision exactly equal
  to envelope revision, asynchronous bounded `ProjectPersistenceAdapter`,
  AX-PRJ-005 SHA-256 adapter, and optional `AbortSignal`. Adapter exact methods:
  `readHead(projectId,signal)`, `stageGeneration(record,signal)`,
  `readGeneration(projectId,generation,maximumBytes,signal)`,
  `publishHead(expectedHead,newHead,signal): Promise<boolean>`, and
  `cleanupGeneration(projectId,generation,signal)`. Generation records and heads
  use AX-PRJ-011 shapes; every boundary is cloned and revalidated.
- Output: promise of verified publication receipt `{revision,hash,generation}`.
- Protocol: encode/hash, stage generation, read back, verify, atomically publish
  a head retaining the formerly current generation as previous, then request
  cleanup of the formerly previous generation. New generation is zero for empty
  storage or current generation plus one without wrap. `publishHead` is a CAS
  against the exact head read at transaction start; false is a concurrency error.
  Abort/failure before head publication preserves the old authoritative head;
  staged orphan bytes are recoverably ignored. Cleanup failure does not invalidate
  the new head and does not reject the receipt. Abort observed after publication
  likewise returns the valid receipt and skips cleanup.
- Rejects invalid state/cutoff/dependencies, malformed or cross-project head,
  generation overflow, readback metadata/byte/hash mismatch, abort before
  publication, and CAS loss. Adapter exceptions are propagated before publication.
- Complexity: O(manifest bytes), bounded to 64 MiB; at most canonical bytes,
  readback bytes, and the validated state are concurrently retained.

### AX-PRJ-013 — `acquireProjectWriterFence`

Approval: APPROVED tested foundation on 2026-08-06 after acquisition, renewal,
live-owner denial without CAS, two-tab stale revival, epoch exhaustion, CAS race,
accessor/mutation attacks, type, and full 241-test regression gates passed.

- Input: project UUID, null or exact current lease
  `{projectId,ownerToken,epoch,expiresAt}`, lowercase 128-bit owner token (32 hex
  characters), monotonic local time safe integer milliseconds, lease duration
  `[1000,30000]` milliseconds, and
  `ProjectFenceCompareAndSwap(projectId,expected,next): Promise<boolean>`.
- Output: promise of frozen `{writable:true,fence}` or frozen
  `{writable:false,fence:null}`. Fence is frozen
  `{projectId,ownerToken,epoch,expiresAt}`. A missing lease starts epoch 1; an
  expired lease takeover increments epoch exactly once; same-owner renewal keeps
  its epoch. A live foreign lease denies without invoking compare-and-swap.
- CAS false means read-only denial, never a speculative fence. CAS rejection is
  propagated. Invalid/malformed/accessor lease, time/duration overflow, token,
  epoch exhaustion, non-boolean adapter result, or callback mutation of frozen
  arguments rejects without returning writable authority.
- Every persistence mutation must transactionally compare project ID, owner token,
  and epoch. Expiry controls acquisition only: an already issued fence cannot be
  made authoritative again after a higher epoch exists.
- Complexity: O(1), one adapter round trip and bounded cold allocation.

## Mandatory acceptance

- RFC UUIDv7 layout vectors, one-million-ID fixed/advancing/regressing-clock corpus.
- RFC 8785 vectors plus key reorder, surrogate, negative-zero, exponent, ordinary
  getters, cycle, depth/node/string/byte limits, and round-trip equality. Hostile
  byte input is tested only through AX-PRJ-004's JSON-created ownership boundary.
- Migration golden, idempotence, key-reorder metamorphic, and failure-atomic tests.
- Journal duplicate/divergence/truncation/reorder/corruption/capacity tests and
  identical recovery across 30/60/144 Hz presentation traces.
- Crash injection before/after every adapter await and readback mismatch.
- Two-tab stale revival and fencing tests with and without Web Locks.
- IndexedDB quota/private-mode/strict durability, OPFS absence, picker denial,
  file permission revocation, and download fallback on available browsers.
- 1k/10k/100k project P50/P95/P99 time and retained-byte evidence against the
  budgets selected before approval.

## Phase E — browser authoritative storage

### AX-PRJ-015 — `openIndexedDbProjectStore`

- Input: caller-selected `IDBFactory`, database name ASCII `[1,64]`, schema
  version exactly 1, and optional `AbortSignal`. Production passes global
  `indexedDB`; tests may inject a self-written compatible factory.
- Output: promise of frozen opaque `IndexedDbProjectStore` with live read-only
  `strictDurability` and `closed` diagnostics. Private ownership contains one
  database and exact stores `heads`, `generations`, and `leases`; facade exposes
  typed read-only checkpoint operations, `readFence(projectId,signal)`,
  transactional lease CAS, and idempotent `close()`. Every read returns independent
  frozen ownership. No public method exposes an `IDBDatabase`, transaction,
  request, or mutable stored record.
- Upgrade: creates missing stores only during `oldVersion === 0`; any unexpected
  version/store/index shape rejects and closes. `versionchange` immediately closes
  and marks the owner closed. Blocked/error/abort reject with stable bounded errors.
- Durability: mutating transactions first request IndexedDB `strict` durability;
  engines rejecting that option retry once with default durability and permanently
  report `strictDurability=false`. A successful strict transaction reports true.
- Limits: generation bytes `[2,64 MiB]`; at most two head-listed generations per
  project; UUID/hash/revision/generation/fence ranges reuse AX-PRJ-011/013.
- Compatibility: IndexedDB 3 baseline; no OPFS, File System Access, Web Locks, or
  structured-clone-only value is required.

### AX-PRJ-016 — `bindIndexedDbProjectWriter`

- Input: owned open store and owned validated `ProjectWriterFence`.
- Output: frozen `ProjectPersistenceAdapter` compatible with AX-PRJ-012. Read
  operations are bounded and independently owned. Every stage, head publication,
  and cleanup transaction reads the lease in the same transaction and requires an
  exact project ID, owner token, and epoch match before mutation; expiry alone does
  not restore stale authority.
- Head publication compares the exact expected head and fence in one read-write
  transaction. It returns false for head CAS loss; stale/missing fence rejects with
  `ProjectFenceError`. Stage keys are `[projectId,generation]`; cleanup never deletes
  either generation named by the current authoritative head.
- Ownership: the writer holds only the store/fence references. Closing the store
  invalidates all writers. Inputs/outputs are cloned; caller mutation after calls
  cannot alter storage.
- Complexity: O(bytes) for stage/read and O(1) for head/lease operations. No
  production render-loop call is permitted.

### AX-PRJ-017 — `closeIndexedDbProjectStore`

- Input: owned store.
- Output: `void`; closes its database exactly once and marks the facade closed.
- Idempotent; foreign/malformed stores reject. All later operations reject before
  creating a transaction.

AX-PRJ-015 through AX-PRJ-017 are APPROVED tested foundations after self-written
factory schema/close/abort, strict/default durability, three-generation rotation,
stale-writer, full 246-test regression, and real Chrome IndexedDB strict-durability,
close/reopen, two-generation, and epoch-takeover gates passed on 2026-08-07.
Quota/private-mode, versionchange, direct-file standalone, and editor lifecycle
remain production-integration gates; these functions remain outside orchestration.

## Phase F — portable project document boundary

### AX-PRJ-018 — `createNewProjectEnvelope`

- Input: caller-generated project UUIDv7, initial scene UUIDv7 distinct from the
  project ID, and UTF-16-valid project display name `[1,256]` code units.
- Output: independent recursively frozen validated v1 envelope at revision 0.
  It contains one scene `{id,name,kind:"scene",payload:{roots:[]}}`, empty world,
  asset, gameplay, and data sections, extension
  `axiom.project:{name,createdWith:"0.1.0"}`, and no blobs.
- Rejects malformed/duplicate IDs, invalid Unicode/name, or any generated schema
  mismatch. No clock, entropy, DOM, or storage is read internally.
- Complexity: O(name length), cold allocation only.

### AX-PRJ-019 — `encodeProjectFile`

- Input: validated project envelope v1.
- Output: newly owned canonical UTF-8 `Uint8Array` `[2,64 MiB]` accepted exactly
  by AX-PRJ-004/006. Caller owns and may transfer/mutate the returned bytes.
- Revalidates and independently clones before encoding; malformed aliases or
  post-validation caller mutation reject without partial output.
- Complexity: O(project bytes), cold/file-save path only.

### AX-PRJ-020 — `decodeProjectFile`

- Input: caller-owned UTF-8 bytes `[2,64 MiB]`.
- Output: independent recursively frozen validated v1 envelope.
- Uses AX-PRJ-004 then AX-PRJ-006; rejects BOM, noncanonical JSON, duplicate keys,
  unsupported schema, hostile limits, and malformed sections. Source is unchanged.
- Complexity: O(project bytes), cold/file-open path only.

AX-PRJ-018 through AX-PRJ-020 are APPROVED tested foundations after exact initial
schema, Unicode/name/ID boundaries, deterministic independent round-trip, hostile
canonical/schema/size/accessor rejection, type, and full 251-test regression gates
passed on 2026-08-07. Production UI integration remains gated.

## Phase G — project session ownership

### AX-PRJ-021 — `createProjectSession`

- Input: validated frozen envelope, owned open `IndexedDbProjectStore`, lowercase
  128-bit owner token, monotonic time and lease duration using AX-PRJ-013 ranges,
  SHA-256 adapter, and optional `AbortSignal`.
- Output: promise of frozen opaque `ProjectSession` facade with live read-only
  project, writable, closed, strict-durability, and last-checkpoint diagnostics.
- Reads the current fence, performs AX-PRJ-013 acquisition, and if writable binds
  AX-PRJ-016 then transactionally checkpoints the supplied envelope. A live foreign
  owner creates an explicit read-only session without writing. Any other failure
  rejects without publishing a session.
- Mutable writer/session fields remain private in a `WeakMap`; the project graph is
  independently validated/frozen. One store may own sessions for distinct projects.

### AX-PRJ-022 — `checkpointProjectSession`

- Input: owned live writable session, validated envelope with the same project ID
  and revision strictly greater than the last checkpoint, SHA adapter captured at
  session creation, optional abort signal.
- Output: promise of frozen AX-PRJ-012 receipt. The session publishes its new
  project and diagnostics only after the head CAS succeeds. Failure/abort/stale
  fence leaves the prior session project and diagnostics unchanged.
- Cold autosave path; never callable from the render loop.

### AX-PRJ-023 — `snapshotProjectSession`

- Input: owned live session.
- Output: current recursively frozen `ProjectEnvelopeV1`. Shared identity is safe
  because the graph is transitively immutable; callers needing mutable/transferable
  ownership use AX-PRJ-019/020.
- O(1), no allocation or mutation.

### AX-PRJ-024 — `closeProjectSession`

- Input: owned session.
- Output: `void`; idempotently marks it closed and releases its writer reference.
  It does not close the shared IndexedDB store or delete/expire the lease.
- All later session operations reject before storage access.

AX-PRJ-021 through AX-PRJ-024 are APPROVED tested foundations after writable and
explicit read-only creation, initial and newer checkpoint publication, stale-fence
failure atomicity, abort, foreign/closed ownership, shared-store isolation, type,
and full 256-test regression gates passed on 2026-08-07.

### AX-PRJ-025 — `restoreProjectFromStore`

- Input: owned open `IndexedDbProjectStore`, project UUIDv7, SHA-256 adapter, and
  optional abort signal.
- Output: promise of frozen AX-PRJ-011 selection. Missing head returns the explicit
  empty selection. For a present head, reads only its current and optional previous
  generations, then invokes AX-PRJ-011 with AX-PRJ-020 and AX-PRJ-006 boundaries.
- A malformed/unreadable current generation is omitted so AX-PRJ-011 can diagnose
  it and verify previous; malformed head, dependency, both-generation failure,
  abort, or closed/foreign store rejects. Unlisted generations are never scanned.
- O(at most two manifest bytes), cold startup/open path only.

AX-PRJ-025 is APPROVED after empty/current/corrupt-current fallback/both-corrupt,
abort, closed storage, immutable ownership, type, and full 260-test regression gates
passed on 2026-08-07.

## Phase H — editor project workspace

### AX-PRJ-026 — `createProjectWorkspace`

- Input: owned open IndexedDB store or null fallback, optional active project
  UUIDv7 locator, lowercase 128-bit owner token, monotonic time, lease duration,
  SHA adapter, owned `ProjectIdGenerator`, entropy callback, and default name
  `[1,256]`.
- Output: promise of frozen opaque `ProjectWorkspace` with live immutable project,
  project name, project ID, autosave state (`saved`, `read-only`, or `unavailable`),
  last checkpoint, and closed flag.
- If a locator/store exist, AX-PRJ-025 restores the verified project; otherwise
  generates distinct project/scene UUIDv7 IDs and AX-PRJ-018. A store-backed result
  enters AX-PRJ-021. Restore corruption rejects; unavailable storage is represented
  only by caller passing null, never by silently swallowing database failures.
- Private ownership retains at most one session, one store reference, ID generator,
  entropy/SHA callbacks, and current project.

### AX-PRJ-027 — `newWorkspaceProject`

- Input: owned live workspace, project name `[1,256]`, monotonic time.
- Output: promise of new frozen project. Generates distinct IDs, creates/checkpoints
  a replacement session when storage exists, then atomically publishes it and
  closes the former session. Failure leaves former project/session unchanged.

### AX-PRJ-028 — `openWorkspaceProject`

- Input: owned live workspace, caller bytes `[2,64 MiB]`, monotonic time.
- Output: promise of independent decoded project. AX-PRJ-020 validates before any
  session mutation. A replacement session/autosave is established before atomic
  publication; failure preserves former project/session. Source bytes unchanged.

### AX-PRJ-029 — `exportWorkspaceProject`

- Input: owned live workspace.
- Output: frozen `{bytes,fileName}` with independent AX-PRJ-019 bytes and safe file
  name `[1,128]` ending `.axiom`. Invalid filename characters/control codes collapse
  to `-`; empty result uses `project.axiom`. No DOM/download side effect.

### AX-PRJ-030 — `closeProjectWorkspace`

- Input: owned workspace.
- Output: `void`; idempotently closes its session and releases callbacks/references,
  but does not close the caller-owned shared store. Later operations reject.

AX-PRJ-026 through AX-PRJ-030 are APPROVED tested foundations after restore/new,
unavailable/read-only/saved states, same/different project open, replacement failure
atomicity, bounded portable filename and independent bytes, close/foreign ownership,
type, and the then-current full 266-test regression gates passed on 2026-08-07.

## Phase I — accessible browser UI integration

### AX-APP-023 — `initializeProjectUi`

- Input: document root containing exact required controls `project-name`,
  `new-project`, `open-project`, `save-project`, `project-open-input`, and
  `project-status`; production browser globals `indexedDB`, `crypto`,
  `performance`, optional `localStorage`, Blob/object-URL/download support.
- Output: promise of frozen opaque `ProjectUi` owner with live workspace and
  closed state. Missing controls or cryptographic entropy reject before listeners.
- Opens AX-PRJ-015 database `axiom-projects` v1; storage/open/restore failure enters
  explicit portable-only workspace and reports autosave unavailable. A valid
  locator `axiom.activeProjectId.v1` is advisory only and never project data.
- A cryptographic owner token is retained under `axiom.writerOwner.v1` in
  per-tab `sessionStorage`: reload in the same tab renews its epoch, while a new tab
  receives a distinct token and remains fenced. Storage denial falls back to an
  in-memory token and may be read-only until the prior lease expires.
- New uses the current nonempty name field and AX-PRJ-027. Open accepts exactly one
  `.axiom`/JSON file `[2,64 MiB]`, validates AX-PRJ-028 before publication, and
  clears the file input after every attempt. Save uses AX-PRJ-029 and a temporary
  object URL revoked after activation. Operations serialize behind one busy flag;
  controls and polite status always reflect success/read-only/unavailable/failure.
- Native file chooser cancellation is a no-op. No model/render owner is changed.

### AX-APP-024 — `destroyProjectUi`

- Input: owned `ProjectUi`.
- Output: `void`; idempotently removes every installed listener, closes workspace,
  then closes its store. Foreign owners reject. Later callbacks are inert.

AX-APP-023 and AX-APP-024 are APPROVED and production-integrated after required
control validation, cryptographic/per-tab identity, portable fallback, listener
ownership, real Chrome New/Open with `FileList`/Save/autosave/same-tab writable
reload, and type gates passed on 2026-08-07. Static accessibility, integrated
production runtime, standalone-over-HTTP, 268-test regression, 157-export
governance, and deterministic standalone build gates pass. The rebuilt hosted
standalone also passes New/Open with clean rendering. Direct-file chosen-location
Save/reopen remains before final external certification.

## Direct-file Save-location amendment — 2026-08-13

The private `projectUiDownload` helper is replaced by async
`projectUiSavePortable(bytes,fileName,root)`. It accepts independent project bytes,
a validated portable filename, and the owned document. When the host exposes
`showSaveFilePicker`, it requests one user-activated `.axiom` destination using the
stable picker ID `axiom-project`, writes through the returned writable handle, closes
before success, and returns `"chosen-location"`. User cancellation rejects with
`AbortError` and must not silently create a Downloads duplicate. Any other picker or
write failure rejects without fallback because the user already selected explicit
filesystem authority. When the API is absent, the existing temporary object-URL
download is retained, revoked after activation, and returns `"downloads"`.

AX-APP-023 awaits the helper while controls remain behind its busy fence and reports
`Portable project saved to chosen location` or `Portable project saved to Downloads`.
Browsers never grant an HTML file implicit authority over its containing directory;
the user may create/select a `projects` directory in the picker, and supporting
browsers may remember that directory for the stable picker ID. Approval requires
chosen-location bytes, writable close, cancellation with no download, picker failure
with no download, API-absent download/revocation, exact status, and teardown safety.

### AX-TOOL-CDP-005 Milestone 20 amendment

- Accessibility evidence additionally requires `Project files`, `Project name`,
  `New`, `Open`, `Save`, and `Open project file`; no interactive control may be
  unnamed even when visually hidden.
- Keyboard order begins project-name, New, Open, Save, then the existing animation
  controls; every step retains visible focus.
- Full scope creates a named project, injects a canonical in-memory `.axiom` File,
  opens it through the production change callback, activates portable Save, reloads,
  and requires the exact imported ID/name plus `saved` autosave state afterward.
- Project evidence is included in the returned browser record. Existing viewport,
  render, import, allocation, context, and performance gates are unchanged.

All functions in this document are approved. No additional Milestone 20 function
may be added without a new documented contract and the full approval lifecycle.

## Milestone 24 game-data sidecar amendment

AX-PRJ-049 `commitWorkspaceGameData` and AX-PRJ-050 `copyWorkspaceGameData` are
specified in `GAME_DATA_SPECIFICATIONS.md`. They are approved project
infrastructure after atomic sidecar replacement, bundle Open/Save, hostile rollback,
IndexedDB reload, 30-run Chromium, type, governance, and full core gates. This does
not approve the isolated AX-DAT runtime or its main-loop integration.
