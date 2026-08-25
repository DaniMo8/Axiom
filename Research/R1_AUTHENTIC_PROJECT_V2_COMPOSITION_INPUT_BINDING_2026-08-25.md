# R1 authentic Project-v2 composition input binding — 2026-08-25

Status: programmer research only. This document creates no capability request,
candidate, approval, production import, publication, adoption, or TODO status.

## Finding

The next R1 dependency is not another manifest DTO. It is a nominal
`ProjectV2ClosurePreparationOwner` that reserves four authentic
`DomainSnapshotOwner`s, one authentic adopted schema-registry owner, the clean
schema-enumeration result, one `BlobSetOwner`, and authentic provenance policy
evidence under one failure-atomic broker preparation.

The repository has useful isolated pieces but no authority-complete path:

- `experiments/native-domain-snapshot-owner` owns canonical document bytes and
  supports all-or-none reservation, broker preview and broker commit. It does
  not enumerate schema references or blob uses.
- schema-enumeration attempt 0017 validates a strong typed closure and bounded
  indexes, but its domain and registry issuers are fixtures. It does not consume
  the native domain owners or adopted adapter artifacts.
- `experiments/native-project-snapshot-v2` owns exact blob bytes, metadata and
  syntactic provenance, with a broker-oriented reservation/commit shape. It
  does not prove that its set equals schema-derived reachability or that
  provenance obligations are satisfied by adopted authority.
- `experiments/native-project-composition-broker` jointly binds four native
  domain owners and a blob owner, but deliberately omits schema enumeration,
  reachability and provenance authority.
- approved AX-AST-131..136 provenance, rights and evidence functions validate
  bounded Asset/package records. Their returned structural values are not a
  nominal, one-use Project-generation provenance owner and cannot be treated as
  one by shape or digest.

Therefore a composition root cannot safely accept v17 fixture owners, copied
inspection records, an approved provenance manifest value, or a bag of hashes.

## Smallest implementable boundary

Implement one isolated composition-owned module factory, conceptually:

```ts
createProjectV2ClosureBindingModule(platformHashOwner, adoptedResolverOwner)
  -> {
    issueRegistryFromAdoptedReleases(releaseSetOwner),
    prepareClosureBinding(input),
    abortClosureBinding(preparation),
    commitClosureBinding(preparation),
    inspectClosureBinding(owner)
  }
```

The factory captures private broker ports for domain reservation, BlobSet
reservation, registry inspection, enumeration and provenance verification.
Those ports are never returned. This is the smallest honest boundary because
independent modules cannot share WeakMap authority through exported tokens,
symbols, callback registration or caller-provided adapters without creating a
forgery/registration escape.

`prepareClosureBinding` receives exactly:

1. four authentic native DomainSnapshot owners, one for each authoring domain;
2. an authentic registry owner issued from an adopted adapter-release-set owner;
3. an authentic BlobSet owner;
4. an authentic Project provenance-policy owner issued from exact canonical
   provenance bytes plus adopted policy/evidence bindings;
5. exact expected Project ID, generation and four domain revision/index fences;
6. a governed limits owner and cancellation owner.

No public overload accepts raw documents, adapter callbacks, schema maps,
reachable digest arrays, provenance strings, booleans, or precomputed closure
digests. Fixture issuance stays in a separate experiment-only module.

Preparation reserves subordinates in stable order, enumerates directly from
isolated copies/leases of the native domain owners' retained bytes, and creates
a clean typed closure. It then checks the closure's exact reachable blob set
against the BlobSet owner and verifies every `{digest, role, MIME,
provenancePolicy}` obligation against the provenance owner. Only after all
checks and result allocations succeed does `commitClosureBinding` perform a
synchronous no-throw state transfer into a preallocated nominal closure-binding
owner. This owner is the input to the later full generation composition root;
it is not itself `AXPROJECTSNAPSHOT2`.

## Registry and adapter nominality

The registry issuer must consume or lease an authentic adopted-release-set
owner and use a trusted artifact resolver captured by the factory. Each binding
is exact in domain, schema ID/version, adapter contract version, artifact hash
and evidence hash. The registry is immutable and module-private; no public
register, replace, URL, module path, callback or test hook exists.

An adapter receives one copied or transferred canonical document lease with
native owner fences. The host adds all document fences to output records,
validates exact shapes and bounds, and recomputes digests. Unknown critical and
known-adapter failure block. Unknown optional documents remain exact opaque
bytes and make closure completeness opaque; they are never interpreted as
having zero edges.

The registry owner and enumeration owner require separate nominal states. A
registry digest proves no authority by itself, and a clean-looking enumeration
object is rejected unless the same private module issued it from the currently
reserved domain owners and registry generation.

## Blob and provenance binding

Reachability flows only from schema enumeration. The caller cannot supply it.
The broker compares canonical unique digests, counts and constraints before
binding the BlobSet reservation. Missing, extra and duplicate blobs fail.

The current BlobSet record's provenance text is descriptive evidence, not the
complete authority. The proposed provenance owner privately retains canonical
records/evidence and exposes only nominal verification to the broker. It binds
Project ID, provenance revision/digest, stable Asset/source identity, exact blob
or source hash, role, MIME, license/redistribution state where required, and
derived recipe/tool/input hashes. Conflicting obligations for one digest fail.
Approved AX-AST functions may be reused inside issuance, but their ordinary
return objects are never accepted as the owner.

## Ownership and failure policy

- Authenticity is module-private identity plus live state, never frozen shape.
- Each subordinate is live, same-Project, exact-fence, distinct, unconsumed and
  unreserved. Registry/artifact/evidence generations are exact.
- Prepare is failure-atomic. Validate all request descriptors before reserving;
  reserve domains, registry/provenance leases and BlobSet in stable order; release
  in reverse order on error or cancellation.
- Adapter execution, hashing, canonicalization and allocation occur before any
  irreversible transition. No await, callback, getter, hash, copy or allocation
  occurs during commit.
- Commit either activates the preallocated binding owner and consumes every
  reservation or is impossible to enter. Public premature consume is absent.
- Abort is idempotent before commit. A stale fence or concurrent change returns
  a stable stale result and is never automatically retried.
- Destroying a binding invalidates its queries and releases its own state; it
  cannot invalidate a generation/Play/Build lease already transferred onward.

Suggested stable preparation phases are `inspect-inputs`, `reserve-domains`,
`lease-registry`, `enumerate-documents`, `merge-closure`, `reserve-blobs`,
`verify-reachability`, `verify-provenance`, `allocate-result`, `commit`, and
`cleanup`. Pre-commit failures consume nothing. This boundary has no publication
CAS, so post-CAS/unknown-outcome handling belongs to the later generation writer.

## Required tests

1. Foreign, forged, copied, replayed, reserved, consumed, destroyed and
   wrong-Project owner for every subordinate; duplicate domain owner and every
   missing/duplicated domain.
2. Exact revision, generation, domain index, registry artifact/evidence,
   provenance revision and BlobSet digest rollback/forward mismatches.
3. Getter-count-zero hostile request arrays/records, symbols, prototypes,
   sparse/adorned arrays, detached/shared/resizable bytes, mutation across await,
   adapter crash/hang/late reply and platform hash failure.
4. Fixture-registry substitution, public callback-registration attempts,
   arbitrary valid-looking digest, adapter-version substitution, unknown
   critical/optional schemas and changed adopted artifact after reservation.
5. Every allowed/forbidden domain direction, raw/typed collision, missing
   required and optional targets, duplicate semantic/use-site records, and
   simultaneous findings without diagnostic collapse.
6. Missing/extra/duplicate reachable blob, bytes/hash/length disagreement,
   MIME/role/policy conflict, provenance absent/stale/wrong source, forbidden
   redistribution, derived recipe/input mismatch and unused staged blob.
7. Failure injection after every preparation phase proving no source consumed;
   abort/retry; no-throw joint commit; destruction independence; no owner or
   private bucket/byte view escaping inspection.
8. Independent digest oracle, input permutations, locale/time-zone/worker-count
   determinism, exact limits and maximum-plus-one cases.

## Performance, worker and cancellation implications

The v17 same-machine diagnostic shows enumeration is material work, especially
at 100k records, and its synchronous experiment has no cancellation checkpoint.
It must not be embedded on the editor thread or treated as calibrated evidence.

The implementable boundary needs a governed worker and incremental document
leases. Check cancellation before/after each document and at least every 4,096
records or 4 MiB. Registry adapter timeouts and worker termination release every
reservation and ignore late results. Blob hashing stays chunked and never lends
retained mutable views. Aggregate counts/bytes are checked before flattening or
publication; private O(N) buckets are sorted/frozen once.

Measure separately: domain lease/copy, adapter parse/enumerate, global
merge/sort/digest/index, BlobSet reachability comparison, provenance verification,
commit, warm lookup, peak RSS/heap, transferred/copied bytes, event-loop stall
and cancellation acknowledgement. Require 30 fresh-process samples for 1k and
10k and at least 10 for 100k, plus 1M-edge streaming/cancellation evidence on
governed Windows, macOS and Linux. Preserve the provisional R1 targets until
independent calibration; never update a baseline from this candidate.

## Explicit lifecycle gates

Before any implementation can leave `experiments/`:

1. re-run validated catalog verification and discover compatible approved/open/
   rejected/replaced/retired requests;
2. publish a narrow capability request only if the boundary remains missing;
3. contract exact registry, provenance and joint broker ports, limits, stable
   failures, fallback and performance budgets;
4. independently validate hostile, deterministic, oracle, failpoint, worker,
   cancellation, memory and cross-platform evidence append-only;
5. prove byte-identical domain round trips and exact opaque preservation;
6. prove closure/BlobSet/provenance equality and standalone exclusion of unused,
   candidate, editor-only or rights-blocked bytes;
7. prove the full generation root's ancestry, package readback, journal/CAS and
   recovery separately; this preparation cannot claim those properties;
8. validate, approve, publish and adopt through normal lifecycle records.

Approval would authorize only the published boundary. Each Project must adopt
it explicitly, and adoption never retries the originating game command.

## Recommendation

Build the next isolated experiment as a single factory-owned authority bundle,
starting with authentic native DomainSnapshot-to-registry enumeration and a
read-only reachability/provenance comparison. Add joint reservation/commit only
after that comparison is exact. Do not adapt v17 by exporting its fixture
WeakMaps, and do not extend the existing broker with caller-provided validators.
