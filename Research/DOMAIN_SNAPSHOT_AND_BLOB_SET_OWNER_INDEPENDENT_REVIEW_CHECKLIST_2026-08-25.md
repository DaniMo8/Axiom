# DomainSnapshotOwner and BlobSetOwner independent review checklist — 2026-08-25

Status: preimplementation review gate; findings pending inspection of candidate
files. Authority source:
`NATIVE_PROJECT_V2_COMPOSITION_ROOT_CONTRACT_2026-08-25.md`.

This checklist does not approve either experiment. Candidate tests passing is
necessary but never sufficient for lifecycle advancement.

## Required boundary split

- `DomainSnapshotOwner` owns one Project/domain/revision and the complete
  canonical bytes and descriptors for every root and non-root document in that
  domain. It also owns schema-produced typed resources/references or their exact
  verified indexes.
- `BlobSetOwner` owns one Project/blob generation and every exact blob byte
  sequence with verified hash, length, MIME, role and provenance.
- Neither accepts a digest, byte length, Project ID, revision, or “validated” flag
  as proof. Scalars are derived projections from retained private authority.
- Neither is a Project scheduler, transaction coordinator, package publisher,
  global closure owner, or capability/build authority.
- Public owner objects are frozen, nonconstructive projections authenticated only
  by private module state. Every query rejects foreign/destroyed owners before
  reading public properties.

## Atomic binding readiness

The future composition broker must be able to inspect both owners without
consuming either, then atomically consume all selected subordinates only after
every cross-owner check passes.

- Provide a private or nominal `inspect/bind` lease that is Project/revision
  fenced but does not close the source owner.
- Provide a broker-only all-or-none consumption operation, or a reversible
  reservation protocol with `reserved → consumed | released`. Sequential public
  `consume()` calls are a P1 defect because the second failure strands the first.
- Reservation has a unique broker/attempt ID, cannot be duplicated, replayed or
  stolen, and blocks destruction/mutation while held.
- Failed bind, validation, abort, timeout, worker crash or stale fence releases
  every reservation and leaves source owners usable and bit-identical.
- Successful consumption occurs once. A consumed owner cannot be queried,
  rebound, destroyed into another state, or used by a second Project generation.
- Await boundaries occur only after hostile inputs and owner identities are
  copied/bound. No await occurs between irreversible consumption steps.
- Tests must force failure at every owner order/permutation and prove no early
  consumption, including same owner supplied twice and four-domain-plus-blob
  partial binding.

## DomainSnapshotOwner checklist

- Exact domain enum and same-Project ID; safe domain revision; root and document
  aggregate ceilings checked before allocation.
- Complete schema-declared document-kind table. Every root resolves exactly once;
  every non-root is retained; wrong-domain, missing, extra and duplicate
  descriptors fail.
- Global-composition collision material exposes both typed keys and raw values;
  local duplicates fail now. It must not incorrectly claim Project-wide collision
  proof while only one domain is visible.
- Canonical payload bytes are copied before await, retained privately and hashed;
  descriptor hash and length are derived. Caller mutation, transferred/detached
  buffers and adapter mutation cannot alter retained bytes.
- Schema ID/version is exact. Unsupported critical schema fails; governed opaque
  preservation cannot claim editable/reference-clean authority.
- Resource and reference enumeration comes from the selected schema adapter and
  binds document ID/revision and canonical field path. No key-name/string search.
- Blob/reference index digests are recomputed from exact enumerations. Domain
  index digest includes ordered roots and every document descriptor.
- Canonical order uses ordinal comparison, not locale/environment order. Input
  order cannot change bytes or digest.
- O(1) typed document lookup and canonical enumeration return immutable copies or
  frozen retained values. No mutable byte alias escapes.
- Destruction is idempotent, invalidates lookup/enumeration/leases and releases
  private payload/index state when no retained generation lease exists.

## BlobSetOwner checklist

- Exact same-Project ID and safe generation; count and total/aligned byte ceilings
  checked from bounded descriptors before byte allocation.
- Blob bytes are copied or transferred into exclusive ownership before await.
  Hash and length are derived from retained bytes. A caller-provided hash is only
  an expected assertion and mismatch fails.
- Uses the governed SHA-256 platform adapter. The candidate tests shape/failure
  behavior but does not claim an arbitrary injected 32-byte adapter proves the
  SHA-256 algorithm. Adapter identity/trust is established by the composition
  root/platform boundary.
- Adapter receives an isolated chunk/copy; mutation, retention, re-entry,
  wrong-size output, throw, rejection, stateful/constant output, hang and abort
  have stable outcomes. No double hashing makes correctness depend on call count.
- Exact digest uniqueness and canonical ordinal order. Same digest with different
  bytes/length/MIME/role/provenance fails; duplicate identical input is rejected
  or explicitly deduplicated before owner publication by contract.
- MIME is canonical and compatible with content/policy; role is exact. Provenance
  is retained and verified, including source/authored/derived distinctions and
  derived recipe/tool identity. No absolute paths, secrets or candidate paths.
- Streaming/chunked hashing does not concatenate all blobs, duplicate unchanged
  content, or exceed a declared memory multiplier. Safe arithmetic includes
  alignment/package overhead, not only raw byte sum.
- O(1) digest lookup; enumeration cannot expose mutable bytes. Explicit blob-byte
  acquisition returns an owned copy/lease with bounded lifetime.
- Destruction/reservation/consumption follows the same exact lifecycle rules as
  DomainSnapshotOwner.

## Cross-owner fences to expose and later prove

- Project ID equality is checked from nominal private state, never caller-visible
  strings alone.
- Four distinct domains exactly once; domain revisions/index digests equal the
  typed-closure fences. Each revision is no greater than the selected Project
  revision, but that inequality alone is not transaction proof.
- Every document blob reference resolves in BlobSetOwner. Every owned blob is
  either reachable or has an explicitly permitted retained-source policy;
  missing and silently unreachable extras fail the eventual generation gate.
- Document blob digest/length/MIME/role constraints equal blob authority.
- Document IDs/resources/edges and raw identities can be enumerated without byte
  reparsing during composition.
- The two owner types expose deterministic subordinate digests suitable for the
  root generation digest, but do not accept a root digest as authority.
- Same Project/revision/generation binding survives reservation; stale Project
  head/writer epoch is checked again immediately before Project publication by
  the future coordinator, not inferred by these owners.

## Hostile-input and lifecycle tests

- Accessor/proxy getter count zero at object, array, descriptor, byte-buffer and
  adapter boundaries; reject sparse arrays, symbols, extra/non-enumerable fields,
  prototypes, invalid UTF-8, noncanonical JSON, duplicate keys where detectable,
  malformed Unicode and unsafe strings.
- Wrong kinds, duplicate typed/raw IDs, root/non-root collision, schema/domain
  mismatch, revision rollback/overflow and cross-Project substitution.
- Payload/blob hash and length mismatch, mid-await mutation, detached buffers,
  duplicate/missing/extra records, ordering variations and integer overflow.
- Foreign, forged, replayed, consumed, destroyed and reserved owner/lease/token;
  reservation collision; destroy while reserved; abort and worker crash at every
  phase; late adapter completion after abort cannot publish.
- Maximum-minus-one, exact maximum and maximum-plus-one for counts, individual
  bytes, aggregate bytes, nodes/depth/string lengths and schema enumerations.
- Fuzz/property tests compare canonical output, lookup and digests to independent
  slow oracles across input permutations.
- Repeated create/reserve/release/consume/destroy cycles show no retained private
  state or unbounded memory growth.

## Worker, cancellation and allocation evidence

- Expensive canonicalization, schema decode/enumeration and hashing run in a real
  worker lane for product claims. A synchronous Node benchmark is diagnostic only.
- Abort is checked before allocation, between documents, between schema phases and
  at bounded blob chunks. Record worst-case cancellation latency, not merely an
  aborted result.
- Report source bytes, owned bytes, peak resident/heap/external memory and copy
  multiplier separately. Include small-file overhead and large-blob streaming.
- At minimum exercise 1k/10k/100k documents with shallow/deep and low/high
  reference density, plus small/large blob mixes and near-policy byte ceilings.
- Use 30 fresh measured processes per governed cell after warm-up policy is fixed;
  report P50/P95/max, runtime/CPU/OS, dependency lock and variance. One large run
  or same-process loops cannot pass a lifecycle gate.
- Compare against an explicit baseline/oracle, include validation and destruction,
  and do not exclude a phase that production must perform.
- Starting gates remain 60/450/4,500 ms for named metadata tiers and warm indexed
  lookup P95 <= 0.05 ms until reviewed calibration. Add event-loop stall, memory
  high-water and cancellation-latency budgets. Never silently update a baseline.

## Independent disposition template

For each experiment record:

1. exact files and hashes inspected;
2. contract/version and candidate attempt identity;
3. P0/P1/P2 findings with exact lines and smallest correction;
4. focused test command/result and which required cases remain absent;
5. benchmark command, corpus, environment, samples and whether methodology is
   diagnostic or gate-eligible;
6. whether atomic future composition is possible without early consumption;
7. disposition: rejected, research-only, eligible for independent validation, or
   blocked by missing evidence.

No owner is lifecycle-eligible until both independently pass their own boundary
and a separate broker experiment proves all-or-none binding and cross-owner
fences under every injected failure order.

## Inspection record and disposition

Inspected candidate state (SHA-256):

- Domain source `04156E98...E392D`; tests `6ED07951...08F4`; README
  `1D309815...E4E`.
- Blob source `FFF2BD33...D108`; tests `5856DDD2...314`; benchmark
  `22416AA0...1C3`.

Focused execution:

```text
node --experimental-strip-types --test
  experiments/native-domain-snapshot-owner/native-domain-snapshot-owner.test.ts
  experiments/native-project-snapshot-v2/native-project-v2-blob-set-owner.test.ts
16 passed, 0 failed, 216.938 ms total
```

The passing tests establish useful isolated behavior, but both candidates remain
research-only and are not eligible for independent validation.

### P1 — there is no atomic cross-type consumption boundary

Domain batch reservation is all-or-none for up to four domain owners, and BlobSet
binding is reversible. This is useful preparation. Consumption remains two
separate public irreversible calls, however. Domain consumption publishes plain
`ConsumedDomainSnapshotCandidate` data and marks all domains consumed; BlobSet
consumption separately creates its nominal consumed owner. A later BlobSet
consume failure would strand consumed domains. No authentic broker proves exactly
four distinct domains, same Project, unique domain, cross-owner generations,
BlobSet fence and one joint state transition.

Smallest correction: a private composition broker first reserves four exact
domains and the BlobSet, validates every cross-owner fence, constructs the root
private state, then changes every subordinate state in one synchronous no-throw
commit. Any earlier failure releases every reservation. The publicly forgeable
Domain consumed DTO must not be accepted as authority; transfer its private state
directly into a nominal broker-owned generation.

### P1 — DomainSnapshotOwner does not yet own schema closure

The candidate verifies payload bytes/hash/length and preserves non-roots, but its
schema policies declare only allowed ID kinds. It has no schema adapter, resource
enumeration, reference enumeration, blob index, reference index, canonical field
paths or per-document closure digests. The README honestly lists this exclusion.
Consequently the owner cannot participate in the required typed-closure/blob-set
cross-check without reparsing unowned semantics elsewhere.

Smallest correction: schema policies must be authentic adopted adapters that
decode owned canonical bytes and emit complete typed resources, references and
blob uses. Retain those frozen indexes privately and bind their digests into each
document descriptor and the domain index. Unsupported/opaque schemas must expose
an honest unavailable state, not clean edit/Play/Build authority.

### P1 — BlobSet frozen arrays can execute accessors

`denseFrozenArray` checks numeric keys and density but does not require each
index to be an enumerable data descriptor. Subsequent `.map`, indexed access and
iteration therefore invoke a getter on a frozen accessor-bearing array. Existing
hostile coverage tests an accessor on a blob record, not on `inputs` or
`reachableDigests` array indices. This violates getter-count-zero authority.

Smallest correction: descriptor-copy exact dense arrays, requiring precisely
canonical indices plus `length`, no symbols/extra keys, and enumerable data
descriptors. Add getter-count-zero tests for both public arrays, including index
zero, and for relevant typed-array subclass/species cases.

### P1 — digest algorithm and provenance are not authoritative

Both APIs accept arbitrary digest implementations. Output shape is checked, but
a constant/stateful factory or adapter can make unrelated bytes validate if the
expected scalar is produced through the same implementation. Blob chunk inputs
are now isolated with `.slice()`, which correctly prevents adapter mutation of
retained bytes, but does not authenticate SHA-256. Blob `sourceHash` and derived
`inputDigest` are syntax-only and are not verified against a source/recipe owner.

Smallest correction: bind an authentic governed platform SHA-256 service at the
composition root; do not claim arbitrary injected adapters prove SHA-256. Consume
nominal source/derived-recipe provenance owners or label provenance fields as
unverified metadata. Add constant, stateful, throw, wrong-shape, re-entrant,
never-settling and late-after-abort adapter tests.

### P1 — declared allocations are not safely supportable

Domain permits 262,144 documents each up to 16 MiB with no aggregate byte ceiling
and synchronously copies/decodes every payload before its first await. BlobSet
permits a 1 GiB aggregate but first retains caller bytes and copies the entire set;
chunk hashing then adds bounded copies. These contracts can require multi-terabyte
Domain ownership or roughly twice the BlobSet payload before maps/descriptors and
runtime overhead. Bounds are checked incrementally, not from a bounded header
before allocation. Neither candidate has cancellation, progress or a worker
boundary.

Smallest correction: enforce aggregate document/package limits before payload
allocation; accept bounded section descriptors and worker-owned/transferable or
streamed bytes; cap memory multiplier; add `AbortSignal` checks at documented
document/chunk phases and discard late completions. Exact-max and max-plus-one,
peak-memory, event-loop-stall, worker-crash and cancellation-latency evidence are
required.

### P2 — reservation and fence coverage is incomplete

Domain reservation accepts one to four owners and does not itself require four
distinct domains, one Project, unique domains or a Project revision/transaction
fence. Blob binding checks Project ID, blob generation, reachable set and set
digest, but there is no relation to the selected Project revision/domain indexes.
These may properly belong in the future broker, but current tests must not imply
composition readiness. Missing cases include cross-Project domain batches,
duplicate-domain different owners, all order/permutation failures, destroy while
reserved across types, and release after a second-type bind failure.

### P2 — benchmark evidence is diagnostic only

The BlobSet benchmark measured one 64 MiB blob, two warm-ups and ten same-process
samples on the local Node runtime. Observed P50 was 213.676 ms and P95/max was
288.738 ms (about 221.65 MiB/s at P95). It excludes fresh processes, 30 samples,
small-file overhead, near-1-GiB behavior, memory high-water, worker/event-loop
responsiveness, cancellation and destruction. No Domain benchmark exists. The
benchmark labels itself isolated experimental; it is honest diagnostic evidence,
not a lifecycle performance gate.

### Positive evidence retained

- Domain copies payload bytes before awaits, recomputes payload hash/length,
  preserves root and non-root documents, uses ordinal ordering, returns lookup
  copies, rejects common hostile shapes, and offers reversible batch reservation.
- BlobSet copies source bytes before awaits/detachment, hashes isolated chunk
  copies, verifies exact reachable-set equality, returns lookup copies, offers a
  reversible binding, and now separates consumed-source storage from its consumed
  owner so destroying the source does not clear transferred authority.

Disposition: **research-only; P1 corrections required**. Do not compose into
`AXPROJECTSNAPSHOT2`, advance lifecycle, import from production, or use for
Open/Save/Play/Build until the exact candidate attempt is frozen, the corrections
above pass independently, and a separate broker proves joint atomic ownership.

## Final-hash re-review addendum

This append-only addendum supersedes only the earlier inspected hashes and test
count. It does not erase the historical findings above.

Final hashes supplied and independently reproduced:

- Domain implementation:
  `04156e98fe628ea0a03d9078c24ee4bcae9259855823feec6ddd0197275e392d`
- Domain tests:
  `9580398280b8aa99b9d58432c0bc31095671284e266c58899c4bbf27780fb588`
- Blob implementation:
  `4dba67e46ad1486cdc43a66341fcd05162b91788b9716f435b22f237ea0c86a6`
- Blob tests:
  `5856ddd27976475ac860849aa7f89b6a52ef90dbb4bb9701bb18ce1e39cf1314`

Focused final-hash execution passed 17/17 tests, 0 failed, in 197.659 ms.

### Corrections confirmed

1. **Domain early individual consumption was corrected.** The final Domain
   implementation has no public single-owner consume. `reserveDomainSnapshotOwners`
   checks the entire requested Domain batch before changing any state, reservation
   prevents query/destruction, release restores every owner, and batch consumption
   constructs every result before its state transition. The final tests exercise
   failed batch reservation, reservation exclusion, release/retry and replay.
   This corrects the original same-type early-consumption defect, but not the
   remaining cross-type broker defect below.
2. **Blob retained-byte adapter mutation was corrected.** Each hasher update gets
   a fresh chunk copy, not a private retained view. The destructive/retaining
   adapter test proves later mutation cannot change owned blob bytes.
3. **Blob transfer aliasing was corrected.** Blob consumption moves the records
   map to a distinct nominal consumed owner and replaces the source map. Source
   queries fail as `consumed-source`; destroying the source cannot clear the
   consumed owner's records; destroying the consumed owner is idempotent and
   invalidates it.
4. **Domain hostile coverage expanded.** The new seventeenth-suite total includes
   explicit symbols, foreign prototypes, sparse/adorned arrays, hidden extra
   fields and invalid UTF-8. These cases pass. This is a test-evidence correction,
   not completion of schema closure, allocation or cancellation authority.

### Remaining P1 findings at the final hashes

1. **No cross-type atomic broker.** Domain reservation and Blob binding are
   independently reversible, but their public consumes remain separate. There is
   no single authentic no-throw transition that consumes four exact Domain owners
   and one Blob owner into private generation state. Domain consumption still
   returns forgeable public DTOs rather than a nominal generation handoff. The
   prior smallest correction remains required.
2. **Domain schema closure remains absent.** The unchanged Domain implementation
   still treats schema policy as an allowed `{schemaId, version, domain, kinds}`
   list. It does not invoke authentic schema adapters or own resources,
   references, blob uses, field paths, blob-index/reference-index digests, or
   clean/opaque readiness. It cannot yet prove BlobSet reachability or typed
   closure.
3. **Blob array index accessors remain executable.** Final `denseFrozenArray`
   checks key spelling/density but not data descriptors, then returns the original
   array for `.map`, iteration and indexed reads. A frozen accessor at index zero
   can still execute. The unchanged Blob test hash confirms there is no getter-zero
   case for `inputs`, `reachableDigests` or expected-reachable array indices.
4. **Digest/provenance trust remains external and under-specified.** Arbitrary
   adapters/factories can return consistent constant/stateful digests; SHA-256
   algorithm identity is not nominally governed here. `sourceHash` and derived
   `inputDigest` remain syntax-only without source/recipe owners. Existing tests
   prove byte isolation, not algorithm or provenance authority.
5. **Allocation, worker and cancellation gaps remain.** Domain still allows up to
   262,144 separately copied 16 MiB documents without an aggregate byte ceiling
   and decodes synchronously. Blob still copies up to a 1 GiB set into memory.
   Neither owner accepts cancellation, runs a demonstrated worker boundary,
   reports progress, or has peak-memory/event-loop/cancellation evidence.

### Remaining P2 evidence gaps

- No Project-wide broker test proves exactly four distinct domains, unique domain
  names, one Project, Project/transaction revision fences, exact Domain-to-Blob
  reachability, every bind/consume ordering, or release after second-type failure.
- No Domain performance artifact exists. Blob performance remains the earlier
  same-process 64 MiB diagnostic only; the implementation hash changed, so the
  prior benchmark result is not gate evidence for this exact final source unless
  rerun and pinned, and its methodology would remain non-eligible regardless.
- Missing hostile cases include typed-array subclasses/species, constant/stateful/
  never-settling adapters, late completion after abort, exact aggregate limits,
  worker crash and repeated lifecycle memory retention.

Final disposition remains **research-only; not eligible for lifecycle
advancement**. The final tests accurately improve local evidence, but they do not
authorize composition, approval, production import, or Project adoption.

## Joint-broker pinned-hash review addendum

Review target supplied on 2026-08-25:

- Broker implementation
  `c5d42a5ab7470536c4cb3d4447231ce0bb75c9edc34f76b69fffa392a1cd2b53`
- Broker tests
  `46a4ec662179f6b87b7cc4f2b12af8d39aa76884568d7c2517dfd477374bce85`
- Domain implementation
  `33bcb43c269e3a655412afd261a04e08bdced6b21e5349a7bbf229518d5f2f4f`
- Blob implementation
  `a97e1b61662af17a1c34c6ad231e5b50c952de64503545f03933d80b6ef0b9d7`

All four hashes were independently reproduced before execution. The pinned
combined suite passed 25/25 tests, 0 failed, in 580.899 ms.

The broker source and test files changed again during this review (later observed
as broker source `69264272...33d4` and tests `657ebb5b...b68c`, producing 26/26
passes). Those later files are **not** silently substituted for this disposition;
this section reviews the requested `c5d42...` / `46a4...` snapshot.

### What the pinned broker proves

- Preparation authenticates each Domain owner through private inspection, requires
  exactly four distinct domain names, checks the same Project ID and bounded
  revision/generation relationships, then reserves all Domains before binding the
  Blob owner.
- A late Blob bind or injected post-Domain-reservation failure releases the full
  Domain reservation. Bound/reserved sources reject destruction or competing use.
- Commit preflights both private reservations synchronously before its first
  irreversible Domain transition. There is no await or caller callback between
  the two subordinate transitions, so ordinary user reentrancy cannot change the
  Blob binding after preflight.
- Successful publication returns an empty frozen nominal owner authenticated by a
  private `WeakMap`. Inspection exposes only a frozen scalar binding. Document and
  Blob queries return byte copies. Forged preparation/composition/subordinate
  objects fail without reading their scalar accessors in the tested paths.
- Replay, released preparation, destroyed subordinate and duplicate/foreign
  Domain cases fail closed in the pinned suite.

These are meaningful research corrections. They do **not** prove the stated
post-first-transition no-throw guarantee.

### P1 — post-first-transition commit still allocates and can throw

After `consumeDomainSnapshotReservation` irreversibly marks every Domain
consumed, the pinned broker calls `consumeNativeProjectV2BlobSetBinding`. That
function calls its throwing readiness boundary again and then executes
`state.records = new Map()`, an allocation after the first transition. The broker
then allocates/maps/freezes all of the following after both subordinate
transitions: `consumedDomains.map`, the Domain `Map`, `domains.map`,
`Object.fromEntries`, the digest record, the public binding, the nominal owner,
the private composition-state record, and the `WeakMap` entry. `reduce`, non-null
lookups and property accesses also remain in the claimed no-throw region.

An allocation/runtime failure after Domain consumption but before private
composition registration returns no nominal owner and cannot restore the source
owners. This is stranded authority. It is not a public byte leak, but it violates
failure atomicity and disproves the source comment that no allocation authority
exists after commit entry.

Smallest correction: during preparation, preconstruct the exact frozen binding,
Domain index, nominal owner, private composition state and Blob consumed-owner;
pre-register the inactive composition state if necessary. Add private subordinate
`commitReady` primitives that only perform fixed property/status assignments and
return already allocated values, without calling public throwing preflight or
constructing a `Map`. After both preflights, the joint commit region should consist
only of demonstrably no-throw state flips followed by activating the already
registered composition. An injected allocation/failpoint suite must cover every
former allocation site before the first transition.

### P1 — complete authority and collision closure are still absent

The broker compares caller-expected Blob reachability to Blob private authority,
but Domain owners still do not enumerate schema-owned blob uses or typed
references. Therefore it cannot prove that Blob reachability comes from documents.
It also does not merge all Domain typed/raw identity tables, so the same raw ID may
occur in different Domain owners. `projectRevision` remains a hostile scalar with
upper-bound relationships, not a consumed Project ancestry/transaction owner.
Thus the nominal composition is authentic for these five subordinate instances,
but is not full native Project authority.

Smallest correction: compose authentic schema resource/reference/blob indexes,
perform Project-wide typed and raw collision closure, and consume an ancestry/
transaction owner that supplies the exact Project revision/generation.

### P2 — lifecycle and query gaps

- `destroyNativeProjectComposition` is not idempotent: the second call is rejected
  by `compositionState` after `active` becomes false. The root contract requires
  explicit idempotent destruction.
- Document lookup performs a linear `.find` over the selected Domain's documents,
  rather than the required O(1) typed-key index.
- The suite does not inject or simulate failure at each post-preflight operation,
  stale internal reservation between the two commit calls, allocation pressure,
  or destruction/release reentrancy. Public callers cannot normally induce the
  private stale state synchronously, but code structure—not absence of a current
  test hook—must establish the no-throw invariant.
- Schema closure, Project ancestry, aggregate allocation, worker/cancellation and
  governed digest/provenance findings from the prior addendum remain open.

### Authority-escape conclusion

On the nominal success path, no mutable authority escapes: the public owner is
opaque and byte reads copy. On preflight/preparation failure, reservations are
released in the tested cases. On a post-first-transition allocation/throw,
authority is not exposed to the caller; instead it becomes unreachable/stranded
after its sources were consumed. That is still a P1 atomicity failure and prevents
lifecycle advancement.

Pinned-hash disposition: **research-only; joint reservation is improved, but the
no-throw atomic commit claim is not proven and is contradicted by the code.** No
approval, publication, adoption or production-use claim is made.

## Atomicity-rework exact-hash addendum

Review target and reproduced SHA-256 hashes:

- Broker implementation
  `95314049bfc481304a1f0d154b8acfe0132dd067136fcb4acc13de653fdc9c1a`
- Broker tests
  `898f292386fa2504f435b5fa075a9c9be4043fcb925fa000a1cfbaa003517ba9`
- Domain implementation
  `ccb36b764580fbae4ba149902b51877a2b2653f387e7a0f475ba59acc5cd64c4`
- Blob implementation
  `bcac78e5bf3591ee4ea88e4aec28604fd84c3c816910a5cb50fc2c1b13a4612e`

The exact combined suite passed 27/27 tests, 0 failed, in 400.652 ms.

### Corrections confirmed

- Domain reservation now preallocates every consumed document/byte result before
  any Domain becomes reserved. Its ordinary public consume preflights before the
  trusted transition.
- Blob binding preallocates the consumed nominal owner, independent record map and
  empty source map. The trusted transition no longer allocates a replacement map.
- Broker preparation previews both retained results, constructs the Domain map,
  O(1) document indexes, frozen scalar binding, nominal composition owner and
  complete inactive private composition state, then registers that inactive state
  in `compositions` before creating/returning the opaque preparation.
- Broker commit performs both public readiness checks before calling either
  trusted subordinate transition. Its visible tail contains only calls to the
  two trusted transitions, private scalar status assignments and return of the
  preallocated nominal owner. Document lookup is now O(1), and composition
  destruction is idempotent.
- Successful composition exposes no inactive or mutable authority: the
  preparation is an empty nominal object, the composition owner is not stored on
  it publicly, inactive owners fail `compositionState`, scalar inspection is
  frozen, and byte queries copy.

### P1 — exported trusted commit primitives bypass authority checks

`commitDomainSnapshotReservationForBroker` and
`commitNativeProjectV2BlobSetBindingForBroker` are ordinary exported runtime
functions. Their comments call them trusted, but no nominal broker permit is
required. A caller that lawfully obtains a Domain reservation or Blob binding
from the public preparation APIs can invoke these exports directly without
preflight. Both use non-null assertions/private lookups and then mutate state;
neither checks active/live/ownership/replay. Repeated direct calls also repeat the
transition instead of rejecting replay.

This is an authority escape at the function boundary: naming and TypeScript
intent do not restrict who can call an export. The broker tests themselves import
the functions directly, proving they are externally reachable.

Smallest correction: do not export unchecked transition primitives. The joint
broker and subordinate states must share one private module/broker, or each
transition must require an authentic unforgeable broker capability that ordinary
callers cannot acquire. If the functions remain public, they must perform full
preflight—but then the absolute post-first-flip design requires a different joint
atomic primitive rather than sequential public calls.

### P1 — the absolute no-callback/no-throw region is still not proven

After the first Domain state assignment, the Domain trusted primitive continues a
`for...of` over `reserved.states`. Iteration invokes the array iterator protocol;
under an unhardened realm, a replaced `Array.prototype[Symbol.iterator]` can run
caller code or throw between Domain state flips. After all Domains flip, the
broker calls the Blob trusted function, which performs `ownerStates.get(...)` and
`bindingStates.get(...)` after the first irreversible transition. These are
method calls/property lookups after the flip and depend on mutable realm intrinsics
unless captured/hardened. The inter-module function call itself is also only
safe because of an unchecked convention, not nominal authority.

The new test converts functions to strings and rejects a short regex list. It
does not reject `for...of`, `.get`, imported function calls, property assignments,
mutable-intrinsic replacement or direct replay of the trusted exports. Therefore
it is a regression lint, not proof of the absolute semantic invariant requested.

Smallest correction: capture all private state references and exact four Domain
state records before the first flip, avoid iteration/prototype dispatch in the
commit region, and perform direct fixed assignments in one private joint function.
Run in a governed hardened realm or use captured verified intrinsics before the
transition. Add hostile intrinsic/replay tests and an operation-level reviewed
commit listing; do not rely on `Function#toString` regex as the gate.

### P1 — cleanup after inactive registration is not fault-injected

The success ordering is correct: `compositions.set(inactiveOwner, inactiveState)`
occurs before preparation registration and return. If a later operation in the
same `try` throws, the catch aborts the Blob binding and releases Domains. The
inactive owner is local and is never returned, so after stack unwinding its weak
registry entry is unreachable and collectible; Blob abort destroys its preview
owner and Domain release restores sources. No ordinary authority leak is visible
by inspection.

However, there is no injected failpoint after inactive registration and before
`preparations.set`/return, and cleanup is sequential with no preflight or nested
failure handling. An abort failure would skip Domain release; a release failure
would mask the originating failure. Current private invariants make those failures
unlikely in one synchronous turn, but the required failure proof is absent.

Smallest correction: preflight cleanup readiness before inactive registration,
add a test-only failpoint immediately after registry insertion and at each later
prepare operation, then prove Blob abort and Domain release both execute with
stable error aggregation and no live/inactive-owner count increase. Do not expose
the inactive owner merely to test it; use private diagnostic counts or a test
broker hook.

### Remaining scope blockers

The rework does not change the prior full-authority gaps: Domain schema-owned
resource/reference/blob enumeration, Project-wide raw collision closure, nominal
Project ancestry/revision authority, governed digest/provenance authority,
aggregate allocations, worker execution and cancellation remain absent. Passing
the joint atomicity slice would not by itself make this a complete native Project
composition root.

Disposition for the exact rework hashes: **substantial atomicity improvement, but
research-only and not lifecycle-eligible**. The ordinary success path is
preallocated and nominal; the requested absolute no-throw guarantee and trusted
function authority are not yet established. No approval claim is made.

## Co-located fixed-assignment attempt addendum

Exact reviewed artifacts:

- Source
  `9efe9883d67cf598faeca08788700a48817464821f9d406125f891a7e38c2090`
- Tests
  `19162934fcd21b63dfc4d58685c13bba58d0f9d8e1341dbb047022bafcc1e5a1`

Both hashes reproduced. The isolated suite passed 6/6 tests, 0 failed, in
156.357 ms.

### Proven by this attempt

- Domain, Blob, preparation and composition authenticity are private `WeakMap`
  relationships; public owner objects are frozen and empty.
- On the tested success path, all five subordinate state references, the
  composition reference and result owner are captured before the first
  irreversible write. All relationship/status validation also precedes that
  write.
- From `game.status = "consumed"` through return, the source contains exactly
  fixed assignments to private plain records followed by return of the already
  allocated owner. There is no loop, lookup, allocation, await, callback,
  validation, registry insertion or explicit throw in that tail.
- The composition is registered inactive before preparation is returned and is
  activated only after all five consumed writes. Because the inactive owner is
  never returned or placed on the public preparation, the explicit
  post-registration failpoint exposes no callable inactive authority.
- Successful read authority is nominal; inspection allocates a frozen scalar
  projection and byte access returns a copy. Replay is rejected before the first
  flip, release restores all five reserved owners, and composition destruction is
  idempotent in the tests.

This corrects the prior exported unchecked-primitive defect by co-locating the
transition with its private state and removes prototype-dispatched iteration and
private-map lookups from the post-first-flip tail.

### Platform assumptions, not absolute machine guarantees

The fixed-write tail is no-throw in the intended ECMAScript model because the
targets are module-created extensible plain records with writable data properties,
no reference escapes before activation, and JavaScript execution is run-to-
completion. It still assumes a functioning conforming engine and process: fatal
out-of-memory, engine termination, host kill or hardware failure between writes
cannot be converted into an in-process rollback. This lab also does not prove
cross-worker/process atomicity or durable crash atomicity; those require immutable
generation publication and journal/head reconciliation. The source-regex test is
useful regression evidence for the narrow tail, not a proof about engine failure.

### P1 — general preparation failure can strand reserved owners

Preparation validates the five owners, then immediately writes all five statuses
to `reserved`. After that it performs multiple potentially failing operations
outside a general `try/finally`: owner allocation/freeze, composition allocation,
`compositions.set`, preparation allocation/freeze, state allocation,
`preparations.set`, and direct reading of `request.failpoints` and its nested
properties. Allocation failure or a throwing failpoint getter before normal return
can leave source owners reserved with no preparation returned. If registration
already happened, the inactive key is not publicly returned and is eventually
collectible, but the live source authorities can still be stranded.

The explicit `afterInactiveRegistration` branch does restore statuses, but it
does not cover failures at the preceding/succeeding operations. Its cleanup flags
do not inject cleanup operation failures: cleanup always executes, then flags only
append diagnostic codes. Thus the “aggregate failures” test proves diagnostic
formatting, not recovery from independently throwing cleanup steps.

Smallest correction: hostile-copy the complete request/failpoint record before
touching owner state; preallocate every owner/state object; wrap the entire region
from first reservation through preparation return in one cleanup guard; track
which transitions/registrations occurred; and inject a real throw at every
post-reservation operation. Cleanup should attempt every restoration, aggregate
real failures, and prove all source owners are live and no active/inactive registry
count remains after each failed prepare.

### P1 — this is a semantic miniature, not the corrected real owners

The co-located lab issues new simplified Domain/Blob owners. It trusts caller
digest strings rather than hashing bytes; Project IDs are arbitrary strings;
Domain bytes have no document descriptors, schemas, roots, typed resources,
references or blob uses; Blob metadata/provenance and reachability are absent;
Project revision/ancestry is a scalar; and bounds, worker/cancellation and
streaming policy are absent. Therefore the six tests prove only the co-located
state-transition pattern. They do not validate or replace the separately reviewed
DomainSnapshotOwner, BlobSetOwner or complete Project composition contract.

### P2 — hostile and lifecycle coverage remains narrow

- `prepareCoLocatedComposition` accepts a typed request but does not hostile-scan
  it; direct getters/proxies can execute. Issue boundaries copy record fields but
  typed-array subclasses/species and aggregate byte limits remain uncovered.
- No test covers throwing request/failpoint accessors, allocation failpoints before
  or after either registry insertion, reentrant preparation, cross-Project raw-ID
  collision, memory retention after destroy, or worker/process interruption.
- Destroy deactivates the composition but leaves subordinate states and bytes
  consumed/retained as long as their original public owner keys remain reachable.
  A complete owner needs an explicit release/destruction policy for that storage.

Disposition: **the fixed-assignment commit pattern is proven at research level
under ordinary ECMAScript run-to-completion assumptions; the attempt is not
lifecycle-eligible.** Preparation failure atomicity is incomplete, and the model
does not yet carry real Project authority. No approval, publication, production
import or adoption claim is made.

## V3 terminal-prepare independent review addendum

Pinned and reproduced artifacts:

- `experiments/native-project-composition-broker-v3/prepare-atomic-composition.ts`
  — `43877e2a9dc914a080c96b8f9281e21cf781f870c17dadc5267ca22940ae51c4`
- adjacent test —
  `b6260b6c1722f1bd027f9168dcd6704eb52edccccbafd038d023e89471e92d08`
- adjacent README —
  `207bbee0a1d28453cfea7b080e39201b16e759f7fe92d5da7892e82453df7e99`

The focused suite passed 7/7 tests, 0 failed, in 140.165 ms. The three files are
explicitly classified as `test-oracle` in `experiments/classification.json`, with
reasons that deny Project, lifecycle and approval authority. That classification
and the README are appropriately honest.

### Proven by source ordering and tests

- `snapshot` obtains request and failpoint property descriptors before any source
  state lookup or mutation. Ordinary accessor descriptors are rejected without
  invoking getters. Proxy `ownKeys`/descriptor traps may execute, but they execute
  before this invocation reserves a source.
- All five sources are authenticated live, same-Project and exact-domain before
  allocation or reservation. Wrong-domain, foreign, cross-Project and already-
  reserved inputs fail while the remaining sources stay live.
- Composition owner, inactive state, preparation owner/state and both WeakMap
  registrations are complete before `afterRegistration` and before the first
  reservation write. Every declared failpoint therefore executes while sources
  remain live.
- The terminal prepare tail is exactly five unrolled private status assignments
  followed by `return preparation`. There is no subsequent validation,
  allocation, lookup, callback, await, failpoint, registry operation or property
  access. Under ordinary synchronous ECMAScript execution, a successful return
  cannot occur with only a prefix reserved.
- The inactive composition owner is local and never returned on a failpoint. Its
  WeakMap entry is keyed by an unreachable owner and remains inactive; source
  owners stay live. There is no callable inactive authority escape.
- Release and commit are fenced by nominal preparation state; replay fails before
  their first write. Destroy is idempotent. `sourceStatus` uses WeakMap identity
  and does not read scalar properties from a forged owner.

### P1 — actual Proxy recursion can strand a nested reservation

The Proxy test records source statuses in `ownKeys` and throws; it does not perform
reentrancy. A hostile Proxy trap can instead call `prepareComposition` recursively
on the underlying ordinary request. The nested call can validate, register and
reserve all five sources, return a preparation that the trap discards, and then
the trap can throw. The outer call returns only the trap error while all sources
remain reserved under an unreachable nested preparation.

This does not violate the outer invocation's terminal ordering, but it is an
authority/lifecycle failure at the public hostile boundary. The README's statement
that Proxy reentrancy occurs before reservation is temporally true for the outer
call yet insufficient: reentrant API work can itself reserve.

Smallest correction: add a module-private synchronous preparation-entry guard
covering snapshot through terminal return, cleared with `finally` on every
pre-reservation failure. A nested `prepareComposition` during any Proxy trap must
reject before inspecting or reserving sources. Add a real recursive Proxy test
that discards the nested result and throws, then prove all five sources remain
live and a subsequent ordinary prepare succeeds.

### P2 — hostile snapshot shape is intentionally incomplete

`snapshot` requires data descriptors for seven named fields but does not require
an exact plain prototype, enumerable fields, absence of extra keys/symbols, or an
exact failpoint record. Proxy traps can therefore run and fabricate descriptors;
the contract correctly does not claim getter-zero for Proxies. For a semantic
ordering oracle this is acceptable if stated, but a real composition boundary
must exact-copy canonical fields, reject adornment/prototype smuggling and bind
limits before allocation.

Released or committed preparations retain their private inactive/active owner and
state as long as the public preparation remains reachable. The miniature has no
explicit preparation destruction or source-byte ownership, so this is small here;
the real owner needs exact retained-memory release.

### Platform and scope limits

The terminal guarantee assumes a conforming single-agent JavaScript engine,
ordinary writable private data properties and run-to-completion. Fatal process
termination, engine failure, hardware failure and durable crash atomicity are not
covered. Cross-worker authority needs explicit message/lease fencing.

V3 remains a semantic model: sources contain only Project/domain/status, not exact
documents/blobs, verified digests, schema enumeration, typed closure, reachability,
ancestry, persistence, limits, workers or cancellation. Its seven tests prove
prepare ordering, not native Project-v2 correctness.

Disposition: **terminal prepare ordering is proven for non-reentrant ordinary and
observational-Proxy cases; actual recursive Proxy entry remains a P1 gap. V3 stays
an honestly classified research test oracle and is not lifecycle-eligible.** No
approval claim is made.

## V3 reentrancy-correction independent disposition

Pinned and independently reproduced artifacts:

- `experiments/native-project-composition-broker-v3/prepare-atomic-composition.ts`
  — `7502836840aa7e5b975620cba1eedf232ab70d3019f6dbe04da1e9aa99e83cf0`
- adjacent test —
  `5548a5a3c8fccc641ca82c55804f14b30820246d96ce9095167e3a3a3548a3c8`

The focused command
`node --experimental-strip-types --test --test-reporter=spec` passed all 7
tests (0 failed) in 140.5614 ms.

The prior recursive-Proxy P1 is corrected in this pinned source. The module-
private `preparing` guard is checked before `snapshot`, so a recursive call from
`ownKeys` rejects before request traps, source lookup, allocation, registration
or reservation. The corrected test now performs that actual nested call, catches
its `reentrant` rejection, deliberately throws from the outer trap, and observes
all five sources still live.

Guard reset is complete for this synchronous model:

- every operation capable of hostile callback or ordinary validation/allocation/
  registration failure is inside `prepareBeforeReservation`, which is covered by
  the `try`/`catch`; the catch clears `preparing` before rethrowing;
- the success path clears `preparing` before the terminal reservation starts;
- after guard clearance, destructuring reads only the broker-created, plain,
  local `TerminalReservation` data record. No hostile object remains reachable
  from that step, and ECMAScript run-to-completion prevents a second public entry
  from interleaving;
- the terminal tail remains exactly five unrolled private scalar writes followed
  by `return preparation`. It contains no validation, allocation, callback,
  await, failpoint, Map/WeakMap insertion or getter-capable hostile access.

The implementation uses an explicit catch rather than `finally`. That is
adequate here because the guarded region is entirely synchronous and every
abrupt completion from it is caught; moving cleanup into a `finally` surrounding
the terminal writes would instead add work after the first irreversible write.
Later tests also necessarily exercise successful entry after the Proxy failures,
so a stuck guard would fail the suite. A small test-quality improvement would be
to retry `prepareComposition(recursive)` directly after the recursive-Proxy
failure and release it, making same-fixture recovery explicit rather than
implicit in later calls.

The earlier P2 hostile-shape and retained-state limitations remain. This is still
a scalar semantic oracle without actual document/blob byte ownership, digest and
schema closure verification, durable atomicity, allocation bounds, worker/
cancellation fencing or native Project-v2 authority. The guarantee also remains
conditional on ordinary writable internal records, a conforming synchronous
JavaScript agent and run-to-completion; fatal termination and engine/hardware
failure are outside it.

Disposition: **the recursive-entry P1 is corrected and terminal prepare ordering
is proven at research-oracle scope by source inspection and the 7-test suite.
The attempt remains test-oracle research and is not lifecycle-eligible.** No
approval, publication, production-import or adoption claim is made.
