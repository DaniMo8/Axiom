# Scene streaming runtime specifications

Status: APPROVED production integration.

`createSceneStreamingRuntime` (AX-STR-001) accepts one asynchronous loader and
returns an isolated facade with exact asset count, retained bytes and generation.
No load occurs during construction.

`applySceneStreamingPlan` (AX-STR-002) accepts a frozen AX-PRJ-094 plan. Durable
asset-entry UUIDv7 identities must be unique. Missing resources load in stable plan
order before any state publication. Each frozen resource owns 0..1 GiB and one
release callback; total retained bytes cannot exceed 1 GiB. Loader, validation or
budget failure releases newly acquired resources in reverse order and preserves
the prior residency generation. Success publishes all acquisitions together,
then releases stale resources in stable ID order and returns a frozen receipt.
Release callback failure is contained after ownership has been removed.

`destroySceneStreamingRuntime` (AX-STR-003) rejects a busy/foreign owner, releases
all resources in reverse insertion order, clears the loader and zeros metrics.
Repeated close is inert.

Production applies the plan before a guarded manual Scene-map activation and uses
project blob copies or canonical inline payload bytes as independently releasable
CPU or GPU-backed resources. Dirty World history rejects before residency changes.
Play activation prepares the AX-PRJ-094 plan, publishes residency before World and
renderer swap, and reapplies the prior plan if renderer publication fails. The
activation receipt states whether residency participated, giving agents one exact
load/eviction/rollback result boundary.
