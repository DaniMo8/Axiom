# Typed Project-v2 closure owner contract recommendations

Status: recovery-safe research recommendation; not a capability request, implementation, approval, publication, adoption, or writable Project authority.  
Date: 2026-08-25

`npm run catalog:validated:verify` currently stops on stale AX-AST-135 evidence. Approved-capability references below describe the
checked-in incident-era ledger and must be rediscovered after lawful recovery.

## Decision

The next native-v2 closure experiment should be an authentic `TypedClosureOwner`, not another function accepting caller-built resource,
edge, finding, or digest arrays. It consumes reserved exact `DomainSnapshotOwner`s plus authentic adopted schema adapters, owns complete
resource/reference/blob-use indexes derived from their private canonical document bytes, then cross-checks the exact private
`BlobSetOwner`. Public projections are diagnostic only.

AX-PRJ-140/141 already establish useful `AXREFCLOSURE1` ordering, direction, missing-target findings, digesting, and four-revision gating.
They remain a downstream graph oracle, but their caller-supplied enumeration cannot establish native Project authority. AX-PRJ-136
provides typed IDs; AX-PRJ-186 provides closure-fenced repair planning. None proves schema-owned extraction from exact document bytes.

## Required owned records

Each authentic schema adapter is bound to `{schemaId, schemaVersion, domain, adapterArtifactHash, capabilityEvidenceHash}` and emits from
one privately borrowed canonical document:

- every typed resource `{id, owningDocumentId, documentRevision, canonicalFieldPath}`;
- every typed reference `{source, target, fieldPath, semantic, required|optional, targetKind, sourceDocumentRevision}`;
- every blob use `{source, sha256, fieldPath, required|optional, allowedMime, role, provenancePolicy}`;
- explicit opaque/unsupported findings; and
- canonical per-document resource, reference, and blob-index digests.

Adapters may not receive mutable stores, guessed JSON objects, display names, paths, runtime handles, or caller-provided “clean” flags.
The closure owner retains canonical sorted indexes and O(1) typed-key lookup, plus exact Project ID, four Domain revisions/generations/index
digests, Blob generation/set digest, closure digest, counts, readiness, and findings.

## Identity and dependency invariants

1. Merge all four complete Domain inventories before edges. Every typed key appears once and every raw `id.value` is globally unique,
   including pairwise cross-domain collisions where different kinds share the same raw value. A collision blocks composition; type tags do
   not excuse it.
2. Every Domain root resolves exactly once and is present as a resource: Game roots are Game documents, Scene roots are Scenes, Asset
   roots are Assets, and Data roots are Data schemas. Non-root Entity, component, Asset-subresource, Data-record, and schema-declared
   resources remain queryable and cannot be filtered from the index.
3. Legal reference direction is exactly:
   - Game → Game, Scene, Asset, Data;
   - Scene/Entity/component → Scene, Asset, Data;
   - Asset → Asset only;
   - Data → Data only.
   Validation order Asset/Data → Scene → Game never authorizes partial publication.
4. Every source exists, belongs to the declaring document/schema path, and has the exact source revision. Every target kind equals the
   schema-declared target kind. Duplicate edges are illegal even when encountered through two adapter paths.
5. A missing required target blocks the closure. A missing optional target remains one canonical `optional-target-missing` diagnostic in
   the digest; it is never silently omitted. Save/inspection may remain available, while Play/Build availability follows an explicit
   adapter semantic and target profile. “Optional” cannot legalize wrong-kind or illegal-direction edges.

## Unknown schemas and versions

- Known schema/version: use the exact adopted adapter and require its artifact/evidence binding.
- Unknown critical schema/version: preserve bytes but make writable Open, Play, Build, export, and “clean” readiness unavailable.
- Unknown optional opaque extension: round-trip exact bytes and identify its owning document, but do not infer zero resources/references.
  Closure readiness is `opaque`; a reachable opaque document blocks Play/Build unless an independently adopted policy explicitly permits
  opaque exclusion for that target.
- Adapter throws, hangs, emits malformed/duplicate/escaping paths, omits declared roots, changes result across identical bytes, or returns
  after cancellation: fail closed and consume no source owner.

## Blob reachability and provenance

Schema-emitted blob uses are the sole reachability source. Canonically deduplicate by SHA-256 while retaining every use site and constraint.
The resulting exact digest set must equal the private `BlobSetOwner` set: missing and unreachable-extra blobs both reject native
composition. Required missing blobs block; optional missing blobs remain explicit diagnostics and cannot be falsely counted as present.

For every present blob, recompute and match byte length/hash through the governed platform SHA-256 authority, intersect all MIME/role
constraints, and reject conflicts. Authored provenance must consume an authentic source/provenance owner. Derived provenance must consume
an authentic recipe/tool/input-closure owner. Syntax-valid provenance scalars alone are unverified metadata and cannot make a closure
clean. Candidate, suspended, revoked, or unapproved tool bytes cannot enter the reachable set.

## Hostile boundary

The safest public boundary is canonical bytes already owned by Domain owners; do not inspect arbitrary caller graphs. Where JavaScript
records remain unavoidable:

- accept only ordinary exact-shape records and canonical dense arrays;
- inspect own descriptors, require enumerable data properties, and copy descriptor values before any await;
- reject symbols, hidden/excess fields, sparse arrays, accessors, foreign prototypes, exotic typed-array subclasses/species, shared views,
  detached buffers, and mutation during awaits;
- getter invocation count must remain zero for every nested record and array index;
- do not claim Proxy-safe inspection: ECMAScript descriptor enumeration invokes `[[OwnPropertyKeys]]` and `[[GetOwnProperty]]`, which a
  Proxy can trap. Cross the trust boundary by canonical byte decode in a worker or a host-authenticated ordinary-record decoder instead;
- copy or transfer buffers into worker ownership before awaits. Never lend mutable private views to adapters.

Relevant primary standards: [ECMAScript property-descriptor algorithms](https://tc39.es/ecma262/multipage/fundamental-objects.html),
[HTML dedicated worker transfer](https://html.spec.whatwg.org/dev/workers.html), and
[DOM AbortSignal](https://dom.spec.whatwg.org/#interface-abortsignal).

## Determinism and hostile corpus

Required cases include every allowed/forbidden domain pair; cross-domain raw-value collisions for every pair; duplicate typed keys;
missing/extra roots and non-roots; source omission; wrong target kind; required/optional missing targets; duplicate paths; path controls,
confusables and traversal; stale Domain or document revisions; wrong Project owners; adapter substitution/version drift; unknown
critical/optional schemas; nondeterministic adapters; blob missing/extra/duplicate/collision/MIME/role/provenance conflicts; caller mutation,
detachment and destructive retained adapters; reservation replay/release/destroy races; and cancellation/worker crash at every document and
edge chunk. Permuting domains, documents, resources, edges, blob uses, and adapter completion order must produce byte-identical output and
digest in fresh processes.

## Worker, cancellation, allocation, and performance

Compilation belongs in a worker. Transfer bounded canonical byte sections or immutable content-addressed leases; do not clone a million
JavaScript edge objects. Intern typed IDs, document IDs and field paths, then sort compact integer tuples. Hash canonical output in chunks.
Check aggregate headers before allocation and use safe arithmetic.

Provisional research matrix, retaining the R1 metadata gates and extending them linearly:

| Edges | Minimum samples | Cold compile P95 | Purpose |
| ---: | ---: | ---: | --- |
| 1,000 | 30 fresh processes | ≤60 ms | interactive small Project |
| 10,000 | 30 fresh processes | ≤450 ms | representative Project |
| 100,000 | 30 fresh processes | ≤4,500 ms | large supported Project |
| 1,000,000 | 10 research processes initially | ≤45,000 ms provisional | hostile ceiling; not supported until calibrated |

Measure validation, schema enumeration, merge/collision scan, direction/findings, blob-use merge, canonical sort/digest, ownership transfer,
and teardown separately. Report P50/P95/P99, input/output bytes, peak resident/private bytes, allocation count, throughput, event-loop stall,
cancellation latency, and worker termination cleanup. Run 30 fresh-process series on governed Windows, macOS, and Linux before calibration.

Additional provisional gates:

- complexity O(resources + edges + blob uses) before canonical O(n log n) sort, with no quadratic collision/duplicate scan;
- warm typed lookup P95 ≤0.05 ms;
- worker checks abort at least every document and every 4,096 edges/blob uses;
- cancellation acknowledgement P95 ≤50 ms and maximum ≤100 ms after signal, with no owner consumption or late publication;
- main-thread stall P95 ≤16.67 ms and maximum ≤50 ms, including transfer/result publication;
- peak owned memory must be measured at all tiers and remain within an independently reviewed multiplier of encoded input plus canonical
  output. Do not set a numeric approval ceiling until binary layout evidence exists; the 1 GiB package ceiling is not permission to allocate
  multiple 1 GiB copies.

The one-million-edge row is stress research, not a release gate. Failure, abort, or worker crash destroys staging and leaves all Domain and
Blob owners live and byte-identical.

## Advancement evidence

Before lifecycle eligibility: independent schema adapters for every supported document version; exact golden extraction oracles;
Project-v2 Save/Open and unknown-optional round trips; all-hostile getter-zero and proxy-boundary evidence; exact Blob/provenance closure;
four-owner plus Blob private broker atomicity; Play/Build refusal for stale/opaque/unclean closure; standalone reachability parity; worker
crash/cancel/memory evidence; and independently reproduced cross-platform benchmarks. Approval and Project adoption remain separate and
must never retry an originating command.
