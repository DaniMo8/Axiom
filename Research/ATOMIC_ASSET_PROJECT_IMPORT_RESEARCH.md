# Atomic Asset Catalog + Project Import Research

Status: implementation decision locked  
Updated: 2026-08-07

## Problem

The runtime AssetImportManager and durable ProjectWorkspace are independent owners.
Calling either first creates a split-brain failure window: catalog-first can leave a
nonportable runtime asset when persistence fails; project-first can leave a durable
asset invisible to the catalog when catalog publication races or teardown occurs.

## Decision

Add a manager-exclusive prepared import. Preparation synchronously reserves the
manager generation before hashing, owns a candidate source lease and exact proposed
record, and prevalidates the complete candidate catalog topology without publishing.
While reserved, competing imports reject before work. The application coordinator
then validates the GLB, commits the durable workspace transaction, and synchronously
publishes the already-prevalidated manager candidate. Abort releases the lease and
reservation. Manager destruction during a reservation becomes deferred teardown,
completed by commit/abort, so page-hide cannot invalidate the final synchronous step.

The durable project remains the recovery authority. On reload, the runtime catalog is
rebuilt from project asset payloads and source sidecars rather than separately stored.

## Rejected alternatives

- Callback after existing catalog commit: project failure leaves runtime-only state.
- Callback before existing catalog commit: a stale catalog race leaves project-only
  state.
- Compensating project revision: exposes a transient bad durable head and pollutes
  undo/history.
- Distributed rollback after IndexedDB head CAS: cannot truthfully restore the prior
  generation under all crash points.
- Persisting a second catalog document: creates two durable authorities.

## Novel extension

The prepared owner is a capability token: it proves generation reservation, verified
source identity, and prevalidated topology. A later optimization can let workspace
blob staging consume that proof to avoid the second SHA-256 pass while retaining
independent ownership checks at the IndexedDB readback boundary.

## Gates

Exact add/reimport, dependency graph, concurrent reservation, validator failure,
workspace failure, stale/closed/deferred-close, source-copy isolation, full reload
rebuild, 256 MiB boundaries, real animation.glb, browser file import, and performance.

## Measured result

Chromium imported the real 6,163,092-byte multi-animation GLB through the complete
catalog/project transaction in 104.2 ms, emitted a 6,164,136-byte portable project,
and reconstructed plus rehashed and GLB-validated the runtime catalog in 67.9 ms.
The prepared-generation reservation rejects competing imports before their hash work.
