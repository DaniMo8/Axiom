# diagnostics, export, and transport specifications

Status: APPROVED, TESTED, AND PRODUCTION-INTEGRATED  
Date: 2026-08-11

Research and experiment evidence are canonical in
`../Research/DIAGNOSTICS_PACKAGING_NETWORK_RESEARCH.md` and
`../Research/DIAGNOSTICS_EXPORT_EXPERIMENT_RESULTS.md`.

## Transactional reproducible standalone export

The standalone HTML is the authoritative artifact. Sidecar digest and witness files
are optional evidence and never make a partially published HTML authoritative. Build
inputs are read twice by independent compositions, sorted by canonical logical ID,
and hashed from exact bytes. The two complete HTML byte sequences and their input
manifests must match before staging. Clock time, absolute paths, file timestamps,
locale, directory enumeration order, and temporary names never enter output bytes or
the witness. Staged HTML is re-read, structurally smoke-checked, byte-compared, and
SHA-256 checked before publication. The HTML is renamed into place last. Abort or
failure removes staging exactly once and restores the complete prior HTML/hash/
manifest release set. A sidecar publication, cancellation checkpoint, or final HTML
rename failure may never leave evidence describing unpublished bytes.

- AX-TOOL-BLD-001 `buildStandaloneAxiom(workspace,outputPath,hashPath?,
  manifestPath?,options?)` accepts nonempty workspace-relative output paths. Optional
  hash/manifest paths must be distinct and inside the workspace. `options` is a
  frozen exact record with optional `signal: AbortSignal`; an already or subsequently
  aborted signal rejects with `AbortError` at bounded build checkpoints. It validates
  the production manifest, all resolved inputs, the 256 MiB default-asset ceiling,
  production-only imports, required HTML composition, embedded default fetcher, and
  absence of external runtime dependencies. It performs two independent source reads
  and compositions, rejects any input/output mismatch, stages and revalidates exact
  bytes, writes optional canonical LF sidecars, publishes the authoritative HTML
  last, and returns frozen `{bytes,sha256,moduleCount,inputSha256,reproducible}`.
  The canonical JSON witness has schema `axiom.reproducibility.v1`, target
  `standalone-html`, CSP profile `inline-direct-file`, independent build count two,
  module count, artifact bytes/digest, aggregate input digest, and sorted frozen
  input records `{id,bytes,sha256}`. It contains no machine path or clock. Before
  publication it moves every existing target to owned rollback storage; any failure
  removes newly published targets and restores each prior target (including prior
  absence) before rejecting.

- AX-TOOL-BLD-002 `verifyStandaloneRelease(workspace,outputPath,hashPath,
  manifestPath)` accepts four nonempty distinct workspace-contained paths and reads
  without modifying them. It verifies the exact HTML byte count and SHA-256 against
  both sidecars, canonical LF digest syntax and filename, witness schema/target/build
  count, sorted unique contained input IDs, every current input byte count/digest,
  the canonical aggregate input digest, module count, and required standalone
  structure. It returns frozen
  `{bytes,sha256,moduleCount,inputSha256,inputCount,reproducible}` and rejects stale,
  malformed, escaping, duplicate, missing, or contradictory evidence.

Approval requires invalid/escaping/colliding paths, malformed manifests/imports,
oversized or changing inputs, two-build exactness, witness canonicality, staged-byte
tamper rejection, failure/abort at every checkpoint, previous-output preservation,
staging cleanup, exact digest sidecars, direct-file structure, and two successive
byte-identical exports from clean staging. Failure injection after each target move
and publication must prove exact restoration of a pre-existing three-file release
and exact absence restoration where no prior target existed. AX-TOOL-BLD-002 must
reject one-byte artifact, sidecar, witness, and input mutations without writing.

Private build-only callables are also specified: `inside(root,path)` returns whether
an absolute path is contained by `root`; `moduleKey(path)` returns the canonical
`axiom/` import-map key; `rewriteModule(source,path,known)` resolves only known
production JavaScript imports and injects the embedded default fetcher only into the
entry module. The invocation-local `abort()` throws `AbortError` iff the validated
signal is aborted; `compose()` returns one owned byte composition plus sorted input
evidence; its invocation-local `readInput(id,encoding?)` contains, reads, owns, and
hashes one input before returning bytes or decoded UTF-8. None is production-reachable.

AX-TOOL-BLD-001 direct-file amendment: `rewriteModule` must replace every exact
production call `loadGlbScene("./assets/animation.glb")` in the entry module with
the embedded response provider, not only startup's first occurrence. At least two
calls must exist so startup and project New/Open synchronization each acquire a fresh
consumable response. Verification counts rewritten call sites, rejects any remaining
unqualified default fetch in the standalone entry module, and exercises direct-file
New/Open without network access.

## Production diagnostics and network-readiness panel

- AX-APP-137 `initializeDiagnosticsNetworkUi(runButton,snapshotButton,
  privacySelect,status)` validates four distinct connected native elements, creates
  one bounded three-metric telemetry owner, and binds two listeners. Run verifies a
  canonical command frame through staging, deterministic payload recovery, a one-page
  state divergence, and public/local telemetry recording; every temporary owner is
  closed in `finally`. Snapshot applies the selected `public|local|project` privacy
  ceiling and reports only aggregate metric/trace counts and owned bytes. It returns
  an immutable authentic UI owner and never exposes project metric values in DOM.
- AX-APP-138 `destroyDiagnosticsNetworkUi(owner)` authenticates, is idempotent,
  removes both listeners, destroys the retained telemetry owner, and closes all
  element ownership.

Private `diagnosticsUiElement(value,constructor,seen)` validates one connected native
element without aliasing. `publishDiagnosticsSelfTest(state)` and
`publishPrivacySnapshot(state)` perform the two bounded synchronous UI actions and
convert failures to non-sensitive status text. Approval requires successful command/
queue/hash/telemetry evidence, each privacy ceiling, corrupt/foreign/detached/aliased
elements, repeated actions, thrown-path temporary teardown, and idempotent teardown.

## Privacy-bounded generational telemetry

Metric definitions are deeply frozen exact records `{id,kind,privacy}`. `id` is a
lowercase ASCII dotted identifier of length `[1,64]`; kind is `counter|gauge|
histogram`; privacy is `public|local|project`. Definitions are unique, sorted by ID,
and limited to `[1,65535]`. No runtime string becomes a key. Histogram aggregation
uses sixteen fixed buckets: zero, then magnitudes `<2^-8,<2^-4,<2^0,<2^4,...,
<2^44`, and overflow. Values must be finite; counters require nonnegative values.

- AX-DIA-003 `createTelemetryStore(definitions,traceCapacity)` copies definitions,
  accepts trace capacity `[0,65536]`, allocates at most 16 MiB of typed ownership,
  starts at frame generation one, and returns an immutable authentic owner.
- AX-DIA-004 `beginTelemetryFrame(owner,steps=1)` accepts steps `[1,4294967295]`
  and advances the nonzero uint32 generation; on crossing wrap it clears every
  stamp/value/histogram before atomically publishing the exact wrapped generation.
- AX-DIA-005 `recordTelemetryValue(owner,metricIndex,value)` validates index/value
  before mutation, lazily clears only the first touch this generation, adds counters,
  replaces gauges, and increments one histogram bucket. The warm path allocates no
  typed arrays or objects.
- AX-DIA-006 `appendTelemetryTrace(owner,metricIndex,parentSequence,value)` accepts
  parent uint32 and finite value, appends a nonzero monotonic uint32 sequence into a
  fixed ring, overwrites oldest when full, and increments an exact safe lost count.
  Zero-capacity traces reject without metric mutation.
- AX-DIA-007 `createTelemetrySnapshot(owner,maximumPrivacy)` cold-copies only metrics
  at or below `public|local|project`, emitting frozen definitions plus owned typed
  metric/value/stamp/histogram and chronological trace columns. Higher-privacy
  records are omitted before allocation. Snapshot bytes are capped at 8 MiB.
- AX-DIA-008 `readTelemetryStoreSnapshot(owner)` returns frozen counts, current
  generation, trace count/loss/next sequence, allocated bytes, wrap resets, and
  closed state without exposing metric values.
- AX-DIA-009 `destroyTelemetryStore(owner)` authentic/idempotently releases every
  definition and typed column and closes the owner.

Approval requires malformed/accessor/mutable/unsorted/duplicate definitions, every
privacy cut, kind semantics, all histogram boundaries, generation wrap, trace
zero/full/wrap/loss/parent behavior, byte ceilings, snapshot isolation, foreign/
closed owners, safe-integer exhaustion, failure atomicity, 10,000-metric 1% and 100%
activity controls, zero warm typed construction, and browser <=0.25 ms/frame P95.

## Canonical transport-independent command frames

Version-one frame layout is little-endian and has no optional fields: ASCII `AXC1`
bytes `[0,4)`, version uint16 `1`, kind uint16 `[1,65535]`, tick uint32, owner slot
uint16, flags uint16 `0`, nonzero sequence uint32, payload length uint32
`[0,65536]`, payload bytes, and final FNV-1a uint32 over every preceding byte. Total
length is exactly `28 + payloadLength`, at most 65,564 bytes—below the 64 KiB
WebTransport recommendation only when payload is at most 65,508, so datagram
adapters must apply their own stricter negotiated ceiling or use a stream. Canonical
frames never contain timestamps, transport IDs, addresses, strings, or credentials.

- AX-NET-001 `calculateCommandFrameLength(payloadLength)` accepts safe integer
  `[0,65536]` and returns exact safe total bytes without allocation.
- AX-NET-002 `writeCommandFrame(output,kind,tick,ownerSlot,sequence,payload)`
  validates every field and exact distinct caller output before mutation, writes all
  bytes and checksum deterministically, and returns the output byte count.
- AX-NET-003 `readCommandFrame(frame,payloadOutput)` validates exact length, magic,
  version, zero flags, bounds, checksum, distinct exact caller payload storage, and
  canonical unused state before mutation; it copies payload and returns frozen
  `{kind,tick,ownerSlot,sequence,payloadLength}`.

Approval requires empty/65,536-byte payloads, every integer boundary, aliases and
same-buffer views, truncation/trailing bytes, every header bit corruption, checksum
corruption, caller-output atomicity, source mutation isolation, randomized cross-
oracle round trips, deterministic replay, one-million-frame corpus, and zero warm
typed construction with caller storage.

## Replay-window staging queue

Transport adapters may submit frames in any delivery order. One bounded staging
owner validates them before gameplay and normalizes accepted work by ascending
`tick`, then `ownerSlot`, then `sequence`. Each declared owner has a fixed replay
bitmap where offset zero is its greatest accepted sequence. A newer sequence shifts
the bitmap; an older sequence within the window is accepted once; duplicates and
values at least one window behind are rejected. Sequence wrap is not supported.

- AX-NET-004 `createCommandStagingQueue(maximumMessages,maximumBytes,ownerSlots,
  replayWindow)` accepts messages `[1,4096]`, bytes `[28,8388608]`, owners `[1,256]`,
  window `[1,1024]`, preallocates replay state, and returns an authentic owner.
- AX-NET-005 `stageCommandFrame(owner,frame)` completely validates AX-NET-003,
  owner range, capacity, byte ledger, and replay disposition before copying the
  complete frame and atomically committing replay state. It returns the frozen
  canonical header. Invalid/duplicate/old/full work mutates no queue, replay, or
  byte authority; bounded diagnostic rejection counters may advance.
- AX-NET-006 `peekStagedCommand(owner)` returns the frozen next header or null
  without exposing bytes or mutation.
- AX-NET-007 `takeStagedCommand(owner,payloadOutput)` validates exact distinct
  caller output against the next header, revalidates the owned frame, copies payload,
  releases the complete frame/ledger entry, and returns its frozen header; empty
  returns null only with zero-length output.
- AX-NET-008 `readCommandStagingSnapshot(owner)` returns frozen queued count/bytes,
  limits, accepted/duplicate/too-old/rejected-full/taken counts, and closed state.
- AX-NET-009 `destroyCommandStagingQueue(owner)` authentic/idempotently releases
  queued frames, replay columns, counters, and closes the owner.

Approval requires every replay offset/word/window boundary, large sequence jumps,
owner isolation, duplicate before/after take, tick/owner/sequence normalization,
identical keys rejection, queue/byte overflow, corrupt/accessor/aliased storage,
take failure atomicity, loss/duplicate/reversal corpora, maximum ownership, destroy,
and identical accepted frame order/hash across loopback/stream/datagram shapes.

## Hierarchical state-hash localization

State is divided into `[1,65536]` caller pages, each `[0,1048576]` bytes, copied
under an 8 MiB page ceiling. Every leaf hashes length and bytes through two
independently seeded uint32 FNV-derived lanes; parent lanes mix ordered child lanes
into a complete power-of-two tree. Hashes localize candidates, while the selected
leaf's full bytes are always compared before a divergence is reported. If root
lanes match, every page is byte-compared before equality is reported, defending
diagnostics against a root collision. Hashes are diagnostic witnesses, not security
or network-authority primitives.

- AX-DIA-010 `createStateHashTree(pages)` validates a frozen dense array of distinct
  Uint8Array views, copies all page bytes, builds both trees, caps total ownership at
  16 MiB, and returns an immutable authentic owner.
- AX-DIA-011 `replaceStateHashPage(owner,pageIndex,bytes)` validates and copies a
  candidate plus resulting 8 MiB page ledger before mutation, then atomically swaps
  the page, updates one leaf and `O(log pageCount)` parents, and advances nonzero
  uint32 generation. Byte-identical replacement is an exact no-op.
- AX-DIA-012 `locateFirstStateDifference(left,right)` requires equal page counts;
  it returns frozen `{pageIndex,digestComparisons,pageByteComparisons}` where index
  is the first byte-different page or null. Digest-localized candidates are byte-
  verified; equal roots trigger complete byte verification.
- AX-DIA-013 `readStateHashTreeSnapshot(owner)` returns frozen page count/bytes,
  generation, root lane A/B, tree bytes, and closed state without page exposure.
- AX-DIA-014 `copyStateHashPage(owner,pageIndex,output)` validates exact distinct
  caller storage before copying one complete page and returns written bytes.
- AX-DIA-015 `destroyStateHashTree(owner)` authentic/idempotently releases pages,
  both tree lanes, byte ledger, and closes the owner.

Approval requires empty/max pages, odd/non-power counts, reorder sensitivity,
first/middle/last and multiple divergence, equal-root full verification, both hash
lanes, byte-identical no-op, update rollback/budgets, snapshot isolation, hostile
arrays/views/aliases, destroy, randomized flat-byte oracle, 65,536-page localization
>=10x fewer digest comparisons, and <=0.5 ms representative page-update P95.
