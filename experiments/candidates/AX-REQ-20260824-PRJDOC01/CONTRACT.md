# Project v2 descriptor authority candidate contract

Status: isolated experiment; V3 fresh-process cold gate failed

## Cold ownership boundary

`createProjectV2DescriptorAuthority` is the only construction boundary. It
accepts one Manifest-v2 value plus frozen exact arrays of document and blob
descriptors. It performs complete hostile Manifest validation and cloning,
then validates and snapshots every descriptor, proves the exact typed-root and
blob closure, canonicalizes order, builds private indexes, and publishes one
nominal frozen `AXPRJDESCAUTH2` owner. It never accepts a caller assertion that
the Manifest was previously validated.

Document descriptors contain only `id`, `payloadHash`, and `revision`; blob
descriptors contain only `sha256`, `byteLength`, and `mime`. Inputs are bounded
to 262,144 entries per array. Sparse, accessor-bearing, symbol-bearing,
noncanonical, duplicate, extra, stale, unsafe, or incomplete input is rejected
before an owner is published. Input is not mutated.

The retained cold performance contract remains 4,096 documents plus 4,096
blobs at P95 <= 25 ms. V3 does not amend or replace that original gate. Its
authoritative diagnostic corpus uses 30 fresh Node processes with exactly one
measured authority creation per process. Module loading and corpus construction
are excluded; no authority warm-up occurs. Phase P95 values are attribution,
not additive estimates of total P95.

The V3 implementation avoids repeated validation of IDs that this boundary has
already cloned and validated, avoids locale-sensitive comparison, and scans
exact descriptor shapes without intermediate sorted key arrays. These are
implementation efficiencies only. They do not accept a caller's validation
assertion, weaken descriptor/accessor/symbol rejection, change canonical output,
or bypass complete Manifest-v2 validation and cloning.

## Warm owner boundary

Document lookup, blob lookup, blob-list projection, and four-domain projection
accept only the exact live owner held in the module's private `WeakMap`. They
do not revalidate or reclone the Manifest because the immutable snapshot is
created only by the cold boundary. Foreign values are rejected without reading
their properties. Lookup is O(1) expected; domain/blob projection is O(1) and
returns retained frozen snapshots. The experimental warm budget is P95 <=
0.05 ms per operation over the fixed 4,096 + 4,096 corpus.

Explicit idempotent destruction invalidates every accessor and releases the
private lookup maps. The public owner cannot be used to recover its retained
state. This authority is editor Open/Save/Build metadata and must not enter
production, the catalog, or standalone output before independent approval and
Project adoption.
