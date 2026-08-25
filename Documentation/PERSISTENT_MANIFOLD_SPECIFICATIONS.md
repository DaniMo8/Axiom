# persistent manifold specifications

Status: APPROVED  
Version: 2.0.0  
Research: `../Research/PHYSICS_EXPERIMENT_RESULTS.md`

This tranche replaces the allocating manifold experiment with bounded reusable
authority. It does not adopt rejected normal-only refresh. Every update receives
fresh exact candidates, retains at most four points, and matches warm impulses only
by exact feature identity and unchanged material/shape generations.

## Shared numeric and ownership contract

Durable pair IDs are lowercase 128-bit hex. Pool capacity is `[1,16,384]`.
Candidate capacity per update is `[0,64]`; larger narrow-phase products must first
perform their documented shape-specific reduction. Features are u32 integers;
positions are finite scene coordinates; separation is finite `[-20,20]` metres.
Normal impulse is `[0,1e12]`; two tangent impulses are `[-1e12,1e12]`. Material and
shape generations are u32 `[1,2^32-1]`. All definition and candidate arrays are
frozen, dense, exact data. No caller storage survives. Hot update/clear/impulse
operations construct no arrays or typed storage. Every overflow/failure preserves
all published columns and generation.

## AX-PHY-020 — `createPhysicsManifoldPool`

Input: capacity. Output: unique frozen owner with generation-safe slots; four-point
feature/position/separation/normal/tangent columns; material/shape generations;
durable pair identity words; occupied/generation columns; selection scratch; exact
byte ledger and generation zero. Allocation is bounded and failure-complete.

## AX-PHY-021 — `allocatePhysicsManifold`

Input: live idle pool and unique durable pair ID. Output: nonzero generation handle.
Publishes an empty manifold. Capacity exhaustion and duplicates reject unchanged.

## AX-PHY-022 — `updatePhysicsManifold`

Input: live pool, current handle, caller-owned `Float64Array`, candidate count
`[0,64]`, material/shape generations, and caller-owned `Uint32Array` output of
length at least three. Each validated five-scalar record is `[feature,x,y,z,
separation]`; only the exact prefix is read. Output writes point count, warm count,
and generation to indices 0–2. Candidate-first validation rejects
duplicates. Selection retains deepest separation first, then repeatedly maximizes
minimum squared spatial distance with feature tie, finally orders by feature.
Matching features retain prior impulses only when both generations match. Update
publishes all selected columns once and zeroes every unused/warm-invalid slot.

## AX-PHY-023 — `setPhysicsManifoldImpulse`

Input: live pool, current handle, point rank `[0,pointCount)`, finite bounded normal
and tangent impulses. Output: pool generation. Atomically publishes solver output;
invalid input preserves authority.

## AX-PHY-024 — `clearPhysicsManifold`

Input: live pool and current handle. Output: pool generation. Zeroes points and
impulses for teleport/contact loss without releasing identity.

## AX-PHY-025 — `releasePhysicsManifold`

Input: live pool and current handle. Output: void. Reclaims identity bytes and
advances or retires the slot generation. Stale handles reject unchanged.

## AX-PHY-026 — `readPhysicsManifoldSnapshot`

Input: live pool and current handle. Output: independent deeply frozen cold snapshot
of pair ID, generations and feature-ordered points/impulses. No facade escapes.

## AX-PHY-027 — `destroyPhysicsManifoldPool`

Input: authentic pool facade. Output: void. Idempotently releases every typed and
identity owner; foreign facades reject.

## Approval gates

- Exact equivalence to the experimental deepest/spread selector over reordered,
  duplicate-distance, collinear, coincident, empty, and 64-candidate corpora.
- Warm preservation for all four features; exact invalidation on material/shape
  generation changes, clear, release/reuse and stale handles.
- Randomized reference selector for 10,000 candidate sets and allocation-order
  invariant snapshots/state hashes.
- Failure injection for malformed records, duplicates, capacity, generations,
  impulse bounds and closed owners with byte-identical snapshots.
- 10,000 warm update/impulse/clear cycles without typed construction; 16,384-owner
  byte ledger below 32 MiB and Chromium P95 below 2 ms for 4,096 four-point updates.

## Candidate result

The first frozen object-record implementation passes five isolated test groups,
including 10,000 randomized reference/reorder sets, lifecycle rollback, a maximum
pool below 32 MiB, and zero typed construction. Chromium P95 is `6.2000 ms`, so it
is rejected. AX-PHY-022 must be revised before approval to accept caller-owned
typed candidate records with stride five: exact integer feature followed by XYZ and
separation. Candidate count remains explicit `[0,64]`; only the validated prefix is
read. No browser gate or semantic requirement changes.
