# Native Project-v2 composition-root contract — 2026-08-25

Status: proposed research contract; no implementation, approval, publication, or
adoption authority. This narrows the next `AXPROJECTSNAPSHOT2` experiment against
the R1 completion audit.

## Decision

The composition root must not validate a bag of digest strings. It consumes a
small set of authentic, live, one-use subordinate owners, checks their exact
Project/revision relationships, and publishes one immutable generation owner.
Subordinates retain bytes or complete typed records in private state; their
public scalar projections are informational only. A caller cannot construct a
trusted marker, supply a prevalidated boolean, or substitute a digest.

`AXPROJECTSNAPSHOT2` should be the canonical manifest/index projection of this
generation owner. It is not itself sufficient authority unless constructed from
the owners below.

## Minimal subordinate owners

| Owner | Private authority | Required public binding |
| --- | --- | --- |
| Four `DomainSnapshotOwner`s | Complete canonical authored document bytes for one domain, typed root and non-root descriptors, schema-owned resource/reference enumeration | Project ID, domain, domain revision, canonical domain index digest, root count, document count |
| `BlobSetOwner` | Every exact blob byte sequence plus `{sha256, byteLength, mime, role, provenance}`; sorted digest index | Project ID, generation, set digest, count, total bytes |
| `TypedClosureOwner` | Complete canonical resources, edges and findings produced from the four domain owners | Project ID, four exact domain revisions/index digests, closure digest, clean/blocked state |
| `CapabilityAuthorityOwner` | Requirement ledger bytes; adopted release locks; artifact and dependency closure; evidence records; suspension/revocation state; approved fallback limitations | Project ID, requirement and lock revisions/digests, release-closure digest, readiness state |
| `BuildProfileOwner` | Ordered versioned target profiles, typed entry Game/start Scene, target settings and compiler-contract version | Project ID, build revision, profile-set digest, default profile ID |
| `ExtensionSetOwner` | Canonical bytes for bounded namespaced Project extensions, with version, critical/optional policy and digest | Project ID, extension revision, set digest, count/bytes |
| `AncestryOwner` | Immutable creation receipt and exactly one parent relation: genesis or prior committed generation/transaction/checkpoint receipt | Project ID, Project revision, generation digest, parent generation/transaction/checkpoint digests |
| `MigrationReceiptOwner` (migrated Projects only) | Verified v1 source bytes/hash, approved migration plan and receipt, repairs/remaps, preserved IDs, result-generation digest and immutable migration revision | Project ID, source version/hash, receipt digest, migrated-at revision |
| `PackagePublicationOwner` | Canonical index bytes plus exact document/blob section table and owned package bytes after readback verification | Project ID/revision, package schema, byte length/hash, section counts |

The document-byte authority belongs inside each domain owner; a second document
store would duplicate authority. The composition root derives one complete
all-document descriptor index from the four owners. PRJDOC01 may receive a
separate root-only projection, but it cannot replace this index because its
contract deliberately excludes Entity, Component, Data-record and future
schema-declared subdocument kinds.

The blob owner may internally reuse the approved content-addressed blob store,
but the generation owner must bind the exact reachable set. Unreachable staged
blobs and missing referenced blobs both fail composition.

## Exact composition invariants

1. All owners are authentic, live, unconsumed, same-Project owners. Consumption
   is failure-atomic: first inspect/bind all owners, then mark all consumed in one
   private broker operation; an early failure consumes none.
2. Project revision is safe and monotonic. Genesis is revision/generation zero
   with a creation receipt and no parent. Every later generation has exactly one
   prior generation and transaction receipt; checkpoint is a durable observation
   of that generation, never an alternative ancestry branch.
3. Each typed document ID appears exactly once across all domains. Typed keys and
   raw values are globally unique, including Project, roots, non-roots, extension
   IDs, requirement IDs where their grammar can enter creator communication, and
   imported identities. Command and receipt namespaces remain semantically
   distinct. Names, paths, array positions and runtime handles are never IDs.
4. Every root resolves to exactly one same-domain document. Every document kind
   is declared by its schema and maps to exactly one domain. Extra non-root
   descriptors are retained, queryable by typed key, and never silently filtered.
5. Every document descriptor's payload hash and byte length are recomputed from
   its canonical bytes. Its blob/reference index digests are recomputed from
   schema-owned enumeration. Schema ID/version is supported or preserved under
   an explicit opaque-extension policy; it is never heuristically scanned.
6. Domain index digests are recomputed from canonical roots plus every document
   descriptor. The four domain revisions and index digests exactly equal the
   closure owner's fences. Closure has no missing required target, illegal edge,
   duplicate resource, stale source revision, or unresolved repair.
7. Blob hashes and lengths are recomputed from bytes using the governed platform
   SHA-256 service. MIME, role and provenance are compatible with every reference.
   The sorted set, count and total equal both document reachability and package
   section inventory; each digest occurs once. Derived blobs have reproducible
   recipe/tool provenance or an explicit nonreproducible authored classification.
8. Capability requirements target existing typed IDs. Locks name exact adopted
   releases and bind version, artifacts, evidence and complete dependency closure.
   Candidate/experiment bytes are absent. Unresolved, suspended or revoked
   requirements produce the exact fallback/readiness state; adoption never
   retries a command.
9. Every build profile has a stable typed profile ID and explicit schema version.
   Entry Game/start Scene are typed existing roots and the clean closure contains
   the required edge. Profile/compiler versions are compatible with adopted
   capabilities. Unknown target/profile versions are preserved only if optional
   and make that target honestly unavailable.
10. Extensions use canonical namespaced IDs, unique canonical names, explicit
    versions and criticality. Their bytes/hash/length are verified and included
    in the generation and package digests. Unknown critical extensions block
    writable Open, Play and Build; unknown optional extensions round-trip exactly.
11. Native genesis has no migration owner and records source schema 2. A migrated
    generation consumes exactly one verified migration owner. Its immutable
    migration revision and receipt never change on later transactions. The
    receipt's result digest equals the first native generation; collisions/remaps
    require explicit reviewed repairs and stable before/after identity mappings.
12. The ancestry owner binds creation receipt, prior generation digest, transaction
    command/preview/receipt digests, before/after Project and subordinate revisions,
    writer epoch and publication generation. A later checkpoint receipt binds the
    exact same generation/package hash. No missing, duplicate, replayed, forked or
    future parent is accepted.
13. The root generation digest covers the canonical manifest/index, every
    subordinate digest and package layout policy. Package publication verifies
    exact bytes by readback before a head compare-and-swap. Play/Build consume the
    live generation owner, not a recreated scalar snapshot.

## Ownership and lifecycle

The composition broker has `prepare → verify → publish | abort` states. Prepare
copies hostile scalar inputs before awaits and borrows live subordinate owners
without consuming them. Verify performs hashes and cross-owner closure in a
worker. Successful verification atomically consumes subordinates into a private
`NativeProjectGenerationOwner`; failure/abort destroys staging and leaves all
source owners usable. Publication is one head-pointer compare-and-swap. Before
that point cancellation leaves the prior generation exact. At or after it,
cancellation cannot roll back authority: reconcile journal/head/receipt and use
a new inverse transaction for Undo.

The generation owner offers O(1) typed document/blob lookup and immutable
canonical enumeration. Destruction is explicit and idempotent, invalidates all
queries, releases private maps/bytes, and cannot invalidate a retained Play fork,
Build snapshot or checkpoint owner, each of which owns its own exact generation
lease. No public object exposes mutable bytes or transferable buffers still owned
by another authority.

## Stable failpoints and outcomes

Required injected failpoints are: after each subordinate bind; each document
decode/hash/schema enumeration; each blob chunk/hash/provenance check; closure
merge; capability/dependency resolution; build-profile validation; extension
validation; ancestry/migration verification; generation digest; package layout;
package stage; section readback; package readback; journal intent; immediately
before head CAS; CAS conflict; immediately after head CAS; receipt write; and
cleanup. Worker crash, adapter throw/hang, abort, quota/device-full, permission
loss and stale writer epoch must be injectable at the same phase boundaries.

Every pre-CAS failure returns a stable phase/code, publishes nothing, consumes no
source owner, and leaves staged bytes reclaimable. CAS conflict is stale, never
auto-retried. Every post-CAS failure is `unknown-outcome` until reconciliation;
reconciliation may return committed with deterministic receipt repair or
uncommitted, but never executes the transaction again. Cleanup failure is
advisory and cannot downgrade a committed receipt.

## Hostile-input suite

- Foreign, forged, replayed, consumed, destroyed and wrong-Project owners;
  revision/digest rollback, forked ancestry, duplicate command/receipt, stale
  writer epoch, changing or re-entrant adapters.
- Accessors (getter count must remain zero), proxies, symbols, prototypes, sparse
  arrays, extra/non-enumerable fields, duplicate JSON keys where detectable,
  invalid UTF-8, non-NFC/confusable names where policy applies, bidi/control/path
  injection, absolute paths and traversal.
- Wrong-kind IDs, duplicate typed keys, duplicate raw values across every pair of
  namespaces, imported collisions/remap ambiguity, root/non-root mismatch and
  descriptor omission/addition.
- Payload/blob/extension/package hash or length mismatch; missing/extra/duplicate
  sections; overlapping offsets; overflow; trailing/nonzero padding; MIME/role/
  provenance conflict; archive/decompression bomb; mutation before or during an
  await; transfer-buffer detachment.
- Missing/illegal/stale typed edges, undeclared schema reference paths, optional
  diagnostics disappearing, capability target staleness, incomplete dependency
  closure, unapproved/suspended/revoked/candidate release, forged evidence.
- Genesis with parent/migration, native generation with v1 provenance, migrated
  generation without verified source/receipt, changed migrated-at revision,
  receipt result mismatch, missing creation receipt, checkpoint from another
  generation.
- Unknown critical extension/profile/compiler version, duplicate profile IDs,
  invalid entry types, unavailable target falsely marked ready, and editor/runtime
  handles or secrets entering portable/standalone closure.

## Allocation and responsiveness limits

Limits are checked from bounded headers/descriptors before allocation. Initial
ceilings remain policy, not implementation constants: package/index canonical
JSON at 64 MiB; bundle at 1 GiB; manifest at 16 MiB; at most 262,144 total
documents (not per domain), 262,144 blobs, 1,048,576 typed resources/edges,
4,096 capability requirements, 65,535 locks, 4,096 extensions, 256 build
profiles, 16 MiB per canonical document/extension, and safe aggregate byte
arithmetic. A single blob may not exceed the bundle ceiling, and aggregate
sections including alignment must fit before buffers are allocated. Compression
has declared expanded-byte and ratio ceilings.

Document/blob hashing is streaming or chunked in a worker; unchanged
content-addressed bytes are not recopied. Cancellation is checked at bounded
header, document, edge and blob-chunk intervals with a reviewed maximum latency.
No adapter await holds a borrowed mutable buffer. Maintain the R1 provisional
worker gates of 60/450/4,500 ms for 1k/10k/100k metadata tiers, warm indexed
lookup P95 <= 0.05 ms, and add peak-memory, event-loop stall, cancellation and
near-1-GiB streaming gates. Thirty fresh-process samples on governed Windows,
macOS and Linux are required before calibration or approval.

## Lifecycle eligibility tests

Advancement requires all of the following, with independent review and append-only
evidence:

1. Byte-identical native New/Save/Open/autosave/checkpoint/recovery for the full
   golden corpus, including blobs, extensions, requirements, profiles and migrated
   sources; writable paths never construct v1 authority.
2. Mutation tests proving every domain and cross-domain command advances one
   immutable generation, preserves all non-root descriptors, produces exact
   ancestry/receipt bindings, and survives rename/reorder/reimport.
3. Exhaustive pre/post-CAS failpoint matrix, crash restart, journal reconciliation,
   current-corrupt/previous-valid recovery, stale writer, abort and quota cases,
   with no partial visibility or blind retry.
4. Independent digest oracle vectors for every subordinate/root/package digest;
   hostile platform-adapter tests; payload/blob/edge/evidence/migration mismatch
   tests; mutation and getter-count-zero tests.
5. Exact typed-closure extraction by every supported schema, dependency-direction
   and optional-reference accounting, plus Play/Build refusal for any stale or
   unclean closure.
6. Capability lifecycle corpus covering unresolved fallback, adoption/dependencies,
   reviewed retry separation, second-Project reuse, suspension/revocation and
   proof that candidate bytes never enter package or standalone output.
7. Migration parity and ambiguity/remap corpus proving immutable provenance and
   source preservation while all subsequent snapshots remain native v2.
8. Versioned build-profile and extension compatibility corpus, including unknown
   optional exact round-trip and unknown critical fail-closed behavior.
9. Deterministic Play/Build reachability from the same generation, isolated Play
   discard, reproducible standalone output, source reopen independence, and
   Chromium/Firefox/WebKit plus cross-platform ledgers.
10. Reviewed allocation/worker benchmarks over 1k/10k/100k and near byte ceilings,
    memory high-water marks and cancellation latency; no silent baseline change.

Only after these gates may the capability move from isolated experiment to
independent validation. Approval and publication still require the normal
request lifecycle, and each Project must explicitly adopt the release. Neither
approval nor adoption retries an originating game command.
