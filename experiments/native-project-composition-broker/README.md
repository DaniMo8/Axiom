# Native Project composition broker research lab

Status: isolated and unregistered. This lab composes authentic subordinate
owners; it is not a production transaction coordinator, typed closure, schema
enumerator, approval, publication, or adoption authority.

The broker requires exactly one authentic DomainSnapshotOwner for each of Game,
Scene, Asset, and Data plus one authentic BlobSetOwner. It validates all scalar
and nominal bindings before reserving anything. A late BlobSet bind failure
releases the joint domain reservation. A prepared broker can then either release
all sources or synchronously consume all reserved sources into one module-private
nominal composition owner. Domain consumption results and the independent
BlobSet transfer owner are preallocated during reservation/bind. Commit first
preflights both private reservations, then performs only synchronous state
transitions; no second-stage result allocation or callback remains after the
first irreversible transition. Prepare also builds the four domain maps,
per-domain O(1) document indexes, immutable public binding, inactive nominal
composition owner/state, and registers that inactive state before returning its
opaque preparation. Commit only flips subordinate states, activates the already
registered composition, closes preparation, and returns the preexisting owner.
Composition destruction is idempotent.

This broker is deliberately ineligible for lifecycle advancement. It does not
repair the BlobSet hostile frozen-array accessor weakness, recompute document
blob/reference indexes through schema enumeration, prove document-to-blob
reachability, validate typed closure, independently prove provenance semantics,
or cover aggregate allocation, worker, cancellation, failpoint, recovery, and
publication behavior. Its only evidence is joint nominal binding and atomic
release/commit under the current subordinate contracts.

## Preliminary benchmark

On a four-document/four-domain/one-blob already-issued-owner corpus, 20
same-process samples measured 0.111299 ms P95 per prepare-and-release operation,
one joint commit at 0.281000 ms, and 0.000283 ms P95 per warm inspection or
copied-document lookup. Subordinate creation/hashing and every excluded contract
above are outside this measurement; it is not an end-to-end performance gate.
