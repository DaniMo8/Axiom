# completion function specifications

Status: SPECIFIED — NOT IMPLEMENTED  
Version: 1.0.0  
Research: `../Research/COMPLETION_RESEARCH_2026-08-07.md`

All coordinates are finite scene-local metres within ±10,000. Quaternions are
finite normalized XYZW within `1e-6`. Collision output is caller-owned binary64.
Contact status is `1`, separation `0`, or indeterminate `-1`.

## Shape narrow phase — AX-PHY-033 through AX-PHY-038

- AX-PHY-033 `testPhysicsSphereObb` — APPROVED: sphere centre/radius, OBB centre,
  half-extents `[1e-4,1e4]`, quaternion, output length ≥4. Writes signed
  separation and A-to-B normal. Closed form, zero warm allocation.
- AX-PHY-034 `testPhysicsCapsuleAabb` — APPROVED: capsule endpoints/radius and AABB
  min/max, output length ≥7. Exact segment-box exterior distance including
  intersection and parallel degeneracy. When the centre segment intersects the
  box, separation is exactly `-radius` and the normal is the canonical nearest
  box face at the first intersection; this is a detection query, not a deep-
  penetration solver. Zero warm allocation.
- AX-PHY-035 `testPhysicsObbObb` — APPROVED: two caller-owned `Float64Array` OBB descriptors
  of exact prefix `[centre XYZ, half XYZ, quaternion XYZW]`, each length ≥10,
  and output length ≥31 (first four values are result; remainder is caller scratch).
  Full 15-axis SAT with scale-aware epsilon; minimum separating/penetrating axis,
  canonical unoriented-axis tie-break, equal separation under reversal, opposite
  normals when the chosen centre projection is nonzero, and zero warm allocation.
- AX-PHY-036 `createPhysicsConvexWorkspace` — APPROVED: maximum vertices per hull `[4,256]`
  and iterations `[4,64]`; owns simplex/witness scratch below 64 KiB.
- AX-PHY-037 `testPhysicsConvexDistance` — APPROVED: live workspace, two exact XYZ vertex
  prefixes with explicit vertex counts `[4,max]`, and output length ≥10. Returns
  `1` intersecting/touching, `0` separated, or `-1` indeterminate. Writes distance,
  A-to-B normal, witness A XYZ and witness B XYZ. GJK distance uses exact simplex
  region reduction, progress/duplicate fences and a `1e-9` relative termination.
- AX-PHY-038 `destroyPhysicsConvexWorkspace` — APPROVED: authentic idempotent complete release.

## Joint world — AX-PHY-039 through AX-PHY-045

An immutable-capacity owner stores generation handles and typed XPBD distance
joints. Durable IDs are lowercase 128-bit hex. Body ranks are dense caller ranks.

- AX-PHY-039 `createPhysicsJointWorld(maximumJoints, maximumBodies,
  maximumCorrection)`: limits `[1,16384]`, `[2,65536]`, and `[1e-6,10]` metres.
  Owns generation-safe joint columns, canonical-order scratch and a complete staged
  XYZ position buffer. Output is a frozen opaque owner below 32 MiB.
- AX-PHY-040 `allocatePhysicsDistanceJoint`: live owner, durable ID, distinct body
  ranks `[0,maximumBodies)`, rest length `[0,1e4]` metres, compliance `[0,1]`
  m/N, and maximum force `[0,1e9]` N (`0` means unbounded). Returns a positive
  safe-integer generation handle. Duplicate IDs/capacity reject atomically.
- AX-PHY-041 `releasePhysicsDistanceJoint`: current handle. Clears retained lambda,
  retires the generation and returns its slot; stale handles reject.
- AX-PHY-042 `solvePhysicsDistanceJoints`: live owner, caller XYZ positions,
  inverse-mass prefix `[0,1e6]`, body count `[2,maximumBodies]`, step `(0,0.25]`
  seconds, iterations `[1,32]`, and caller `Float64Array` output length ≥4.
  Candidate-first copies positions to owned staging, sorts occupied joints by
  durable ID, performs XPBD with retained total lambda and the world correction
  cap, validates all staged coordinates, then publishes positions/lambdas together.
  Output is solved count, maximum absolute error, iterations and generation.
- AX-PHY-043 `readPhysicsJointWorldSnapshot`: frozen independent durable-order
  joint records with handles, body ranks, parameters, lambda, counts and bytes.
- AX-PHY-044 `clearPhysicsJointLambdas`: zeros every occupied retained lambda and
  advances generation exactly once; used after teleport/origin discontinuities.
- AX-PHY-045 `destroyPhysicsJointWorld`: authentic idempotent complete release.

Reordered definitions solve in canonical durable-ID order. Validation failures
leave positions, lambdas and generations byte-identical. Warm solves construct no
typed storage.

AX-PHY-039–045 are APPROVED as an isolated foundation. Rigid/compliant, retained-
lambda clearing, force/correction limits, static bodies, stale handles, reversed
definition order, a 64-link convergence corpus, validation atomicity, teardown,
and 10,000 zero-construction solves pass. Chromium solves 2,048 canonically
ordered joints for eight iterations at P50/P95/P99 1.4/2.0/2.3 ms with 296,984
owned bytes. Production coupling waits for the specified tick synchronization
adapter so joint results cannot bypass world publication.

## Character controller — AX-PHY-046 through AX-PHY-051

The first controller authority is an upright capsule moving against caller-owned
immutable AABB records `[min XYZ,max XYZ]`; static triangle sweeps remain gated
until capsule/triangle time-of-impact receives independent evidence. Obstacle
buffers contain `[0,4096]` exact records, are validated before mutation, and are
never retained.

- AX-PHY-046 `createPhysicsCharacterController`: initial centre XYZ within
  ±10,000; radius and half-segment `[1e-4,10]`; skin `[1e-5,min(radius/2,.1)]`;
  slope cosine `[0,1]`; step height and ground probe `[0,2]`; iterations `[1,8]`.
  Owns one seven-value analytic-query scratch and immutable configuration.
- AX-PHY-047 `movePhysicsCharacterController`: live owner, AABB buffer/count,
  displacement XYZ each `[-100,100]`, caller `Float64Array` output length ≥12.
  Prevalidates all authority, boundedly depenetrates, conservative-advances the
  capsule, slides, attempts grounded step-up/forward/down, then performs a
  rising-disabled downward adhesion probe. Publishes once. Output is centre XYZ,
  realized displacement XYZ, grounded flag, outward ground normal XYZ, collision
  count and iteration count. No warm typed construction.
- AX-PHY-048 `teleportPhysicsCharacterController`: live owner, validated AABB
  authority and candidate centre. Rejects any penetration deeper than skin before
  publishing; clears grounded state and advances generation once.
- AX-PHY-049 `resetPhysicsCharacterController`: restores the exact initial centre,
  clears contacts and advances generation once. This is an explicit discontinuity;
  callers must validate changed scene geometry separately.
- AX-PHY-050 `readPhysicsCharacterControllerSnapshot`: frozen independent scalar
  configuration, centre, grounded state, normal, generation and owned bytes.
- AX-PHY-051 `destroyPhysicsCharacterController`: authentic idempotent scratch
  and authority release.

Conservative advancement uses at most 16 distance refinements per obstacle per
outer iteration, a `1e-7` time tolerance, and explicit no-progress containment.
Sweep, slide, depenetration, step-up/forward/down and adhesion are separately tested.

AX-PHY-046–051 are APPROVED as an isolated foundation. Ground contact, 100-metre
thin-wall anti-tunnelling, diagonal slide, rising-disabled adhesion, grounded
step-up/forward/down, obstacle reorder identity, penetration-fenced teleport,
reset, malformed atomicity, teardown and 10,000 zero-construction moves pass.
Chromium performs 100 movements against 1,024 validated candidate AABBs at
P50/P95/P99 46.0/48.2/48.5 ms (0.460/0.482/0.485 ms per move); the owner is 56
bytes. Production supplies spatially culled candidates through the pending scene
synchronization adapter rather than scanning an entire scene.

## Replay and scene synchronization — AX-PHY-052 through AX-PHY-066

AX-PHY-052 `resolvePhysicsBodyHandle` accepts a live idle world and lowercase
128-bit durable body ID, returning its current positive generation handle or `0`
when absent. It performs an allocation-free bounded scan and never exposes a slot.

A bounded trace uses command kinds `impulse | kinematicVelocity | teleport |
step`. Non-step commands carry a durable body ID, finite XYZ, target tick equal
to the next unpublished world tick, and zero expected hash. Step commands carry
the all-zero body ID, zero XYZ and the expected post-step u32 state hash.

- AX-PHY-053 `createPhysicsReplayTrace(capacity)`: capacity `[1,262144]`; owns
  fixed typed tick/kind/body-word/vector/hash columns below 16 MiB.
- AX-PHY-054 `appendPhysicsReplayCommand`: validates the closed command union,
  monotonic ticks and exactly one terminal step per tick. Complete failure atomicity.
- AX-PHY-055 `encodePhysicsReplayTrace`: independently owned canonical `AXPR1`
  fixed-width little-endian bytes with zero padding and FNV-1a checksum.
- AX-PHY-056 `decodePhysicsReplayTrace`: exact magic/version/length/padding/
  checksum/semantic validation into a new owner; no partial owner escapes.
- AX-PHY-057 `replayPhysicsTrace`: trace, unpublished tick-zero world and caller
  `Uint32Array` length ≥4. Resolves every durable ID, applies commands, steps in
  exact order and rejects the first hash divergence. Output is processed commands,
  steps, last tick and last hash. A failed candidate world must be destroyed and
  is never suitable for publication; replay does not promise rollback of that
  private candidate.
- AX-PHY-058 `readPhysicsReplaySnapshot`: frozen independent durable command list,
  counts, generation and byte ownership.
- AX-PHY-059 `clearPhysicsReplayTrace`: zeroes the entire recorded prefix and
  advances generation once.
- AX-PHY-060 `destroyPhysicsReplayTrace`: authentic idempotent complete release.

AX-PHY-053–060 are APPROVED as an isolated foundation. Exact two-world replay,
impulse/teleport/step commands, per-step divergence, incomplete/corrupt/padding/
checksum rejection, canonical round-trip, clearing, maximum ownership, teardown
and zero-construction append pass. Chromium replays 600 steps plus 600 durable-ID
commands at P50/P95/P99 1.1/1.4/1.6 ms; 1,200 commands own 58,800 bytes and
encode to 67,220 bytes. Thirty decodes take 9.1 ms total.

Scene synchronization uses the following closed APIs:

- AX-PHY-061 `createPhysicsSceneBinding(capacity)`: capacity `[1,65536]`; owns
  one-to-one durable entity/body identity pairs and complete XYZ staging.
- AX-PHY-062 `bindPhysicsSceneEntity`: live idle world plus distinct lowercase
  durable entity and body IDs. The body must exist when bound. The binding caches
  its current generation-safe handle; duplicate either side rejects before
  publication. Releasing or reusing that body makes later synchronization reject.
- AX-PHY-063 `unbindPhysicsSceneEntity`: current durable entity ID; reclaims both
  identities or returns `false` if absent.
- AX-PHY-064 `stagePhysicsKinematicTransforms`: live binding/world, exact entity-ID
  array, XYZ input, count `[0,capacity]`. Exact indexed lookup and candidate-first
  validation check every cached current kinematic handle and position, then
  teleport without clearing velocity. No dynamic body can be staged.
- AX-PHY-065 `writePhysicsDynamicTransforms`: same requested entity order and
  caller XYZ output. Candidate-first resolves only dynamic bodies into owned
  staging, then publishes the complete prefix. Returns count.
- AX-PHY-066 `readPhysicsSceneBindingSnapshot`: frozen independent durable-order
  pairs, count, generation and owned bytes.
- AX-PHY-067 `destroyPhysicsSceneBinding`: authentic idempotent complete release.
- AX-PHY-068 `readPhysicsBodyState`: live idle world, current handle and caller
  `Float64Array` length ≥7. Writes type code `1 static | 2 dynamic | 3 kinematic`,
  position XYZ and velocity XYZ without allocation or generation mutation.

Duplicate request identities, stale/missing bodies, wrong body types, undersized
output, and partial publication reject atomically. Production ordering is
stage kinematics → step → publish dynamics.

A synchronization owner maps
durable scene entity IDs to generation-safe body handles. It stages kinematic
transforms before a tick and publishes dynamic transforms only after the complete
tick. Overflow, stale entities, mismatched ticks, cancellation and callback failure
are atomic and diagnosable.

Approval requires the full hostile/property/browser matrix and production use;
no function in this document may be imported before its own evidence passes.

AX-PHY-033 passes identity/rotation/interior/separation, invalid quaternion,
failure-atomic and 10,000 warm zero-construction tests. Chromium P50/P95/P99 for
20,000 queries is 1.7/2.3/2.7 ms. AX-PHY-034 passes 500 dense-sampled segment
oracles, intersection/inside/parallel, malformed and 10,000 zero-construction
calls; Chromium P50/P95/P99 for 20,000 queries is 1.1/1.6/1.6 ms. The remaining
AX-PHY-035 passes 5,000 independent rotated-projection oracles, reversal,
touching, malformed and 10,000 zero-construction calls; Chromium P50/P95/P99 for
20,000 full 15-axis queries is 19.9/21.6/22.4 ms. The remaining IDs are still
specifications only.

AX-PHY-036–038 pass 10,000 exact axis-aligned distance/witness controls, 5,000
independent rotated SAT controls, coordinate-canonical vertex reversal, overlap,
malformed/lifecycle and 10,000 zero-typed-construction calls with no ordinary
indeterminate result. The owner is 376 bytes. Chromium P50/P95/P99 for 20,000
queries is 6.6/7.5/7.9 ms. They remain an approved foundation until convex body
catalog ownership is integrated; no placeholder production query is added merely
to claim reachability.
## AX-FLW-019 — complete campaign-flow routes

`assessGameFlowRouteCompleteness` compares a validated live route catalog with the
actual frozen emitted intents and canonical project scene IDs. It returns exact
missing route and missing target-scene IDs plus ending/scene-transition presence.
Required route kinds participate in `complete`; labels never do. Event-only intents
do not require presentation routes. The report is deeply frozen and deterministic.
