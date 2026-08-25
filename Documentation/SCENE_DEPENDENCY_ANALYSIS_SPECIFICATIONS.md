# Scene dependency analysis specifications

Status: APPROVED production integration.

`analyzeSceneDependencies` (AX-PRJ-093) validates and independently owns the
input Project envelope, then iteratively examines every scene payload to depth
128 with a four-million pending-node ceiling. Exact `assetId` fields resolve
against durable asset entry IDs and portable `sourceKey`/`prefabId` authorities.
Exact `targetSceneId` and `nextSceneId` fields resolve against durable scene IDs.

The function returns a frozen, stable scene-ID/path ordered list containing the
owning scene, canonical payload path, dependency kind and missing target. It never
loads assets, activates scenes, or mutates project state. Malformed envelopes,
excessive depth or excessive pending work fail before publication. Complexity is
O(project asset metadata + scene payload nodes), with an iterative bounded stack.

The Scene map calls this authority directly and appends a broken-reference count
to its status. This is a truthful readiness diagnostic: it does not claim that
asset streaming or cross-scene transitions are available merely because IDs
resolve.

`composeSceneStreamingPlan` (AX-PRJ-094) accepts one valid project, an existing
active scene UUIDv7, 0..64 unique existing preload scene IDs, and an exact asset
budget of 0..65,535. It resolves exact `assetId` payload fields through durable
entry IDs and unique `sourceKey`/`prefabId` aliases, deduplicates and stable-sorts
the resulting asset entry IDs, and returns frozen active-first scene IDs plus the
selected scenes' unresolved-reference ledger. Ambiguous aliases, missing scenes,
duplicate preloads, excessive traversal or a result above budget fail without a
partial plan. The plan is descriptive: runtime loaders retain ownership of bytes,
GPU resources, cancellation and eviction.
