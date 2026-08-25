# deterministic rigid-physics function specifications

Status: SPHERE/PLANE AUTHORITY TRANCHE — APPROVED  
Version: 2.0.0  
Research authority: `../Research/DETERMINISTIC_PHYSICS_RESEARCH.md`

This tranche establishes the world/body/step/query authority before convex and
static-mesh narrow phase enter production. It adopts sequential impulses for rigid
contacts, exact narrow phase, immutable shapes, fixed 60 Hz stepping, and durable
canonical ordering. Hybrid broad phase, generic manifold refresh, and rigid-contact
XPBD remain rejected. Worker coloring and diagnostic quantization remain unadopted.

## Numeric contract

Right-handed, +Y-up MKS coordinates; binary64 authority; positions within
`[-10,000,10,000]` metres; speeds at most `1,000 m/s`; masses `[1e-4,1e8] kg`;
friction `[0,4]`; restitution `[0,1]`; fixed step exactly `1/60 s`. No function
below accepts NaN, Infinity, negative zero where identity-bearing, accessors,
sparse arrays, callbacks, or mutable definition records.

## AX-PHY-001 — `createPhysicsShapeCatalog`

Input: frozen dense exact shape definitions `[1,8,192]`. Sphere record:
`{id,kind:"sphere",radius}` with radius `[1e-4,1e4]`. Plane record:
`{id,kind:"plane",normalX,normalY,normalZ,offset}` with normalized normal tolerance
`1e-12`, offset `[-1e4,1e4]`; planes are static-only. Output: unique frozen catalog
owning durable-ID canonical ranks, typed parameters, and exact byte ledger. Duplicate
IDs, nonnormalized planes, or malformed closed records reject before publication.

## AX-PHY-002 — `createPhysicsWorld`

Input: live catalog; body capacity `[1,2,048]`; pair capacity `[1,32,768]`;
contact capacity `[1,16,384]`; finite gravity XYZ `[-1e4,1e4]`; velocity iterations
`[1,16]`; position iterations `[1,4]`; sleep linear threshold `[0,10]`; and sleep
ticks `[1,65,535]`. Output: unique frozen world owning a complete catalog snapshot,
generation-safe body columns, sweep ordering, candidate/contact/impulse scratch,
sleep state, query scratch, exact byte ledger, and fixed-step tick zero. Allocation
is bounded and failure-complete.

## AX-PHY-003 — `allocatePhysicsBody`

Input: live idle world and frozen exact definition `{id,shapeId,type,positionX,
positionY,positionZ,velocityX,velocityY,velocityZ,mass,friction,restitution,bullet,
sensor}`. Type is `static | dynamic | kinematic`; plane requires static. Dynamic
mass follows the numeric contract; static/kinematic mass must be zero. Output:
nonzero safe generation handle. Durable identity, shape, pose, material, body and
pair ceilings validate before one publication. No caller alias survives.

## AX-PHY-004 — `releasePhysicsBody`

Input: live idle world and current handle. Output: void. Removes all pending contact
authority, releases the slot, and advances or retires its generation. Stale handles
reject without mutation.

## AX-PHY-005 — `applyPhysicsBodyImpulse`

Input: live idle world, current dynamic handle, finite impulse XYZ `[-1e12,1e12]`.
Output: void. Atomically updates linear velocity and wakes the body; static,
kinematic, sensor misuse or resulting speed/finite violation rejects unchanged.

## AX-PHY-006 — `setPhysicsKinematicVelocity`

Input: live idle world, current kinematic handle, finite velocity XYZ with magnitude
at most `1,000 m/s`. Output: void. Publishes once and wakes overlapping dynamics on
the following step; non-kinematic handles reject.

## AX-PHY-007 — `teleportPhysicsBody`

Input: live idle world, current handle, finite position within scene limits, and
boolean clear velocity. Output: void. Invalidates contact generation, wakes the
body, and publishes pose atomically; failure preserves every column.

## AX-PHY-008 — `stepPhysicsWorld`

Input: live idle world and exact next tick `[1,2^53-1]`. Output: frozen receipt with
tick, active bodies, candidate pairs, contacts, sensor overlaps, slept/woke counts,
CCD clamps, solver iterations, generation, and deterministic state hash. Performs
one exact `1/60 s` step: gravity, sweep-and-prune pairs, sphere/sphere and sphere/
plane narrow phase, canonical pair ordering, fixed sequential impulses, bounded
position correction, bullet plane TOI clamp, sleep decision, then one publication.
Sensors publish overlap records but never impulses. Pair/contact overflow rejects
and restores all pose/velocity/sleep authority byte-for-byte. No callbacks,
recursion, typed construction, or wall-clock decisions occur.

## AX-PHY-009 — `readPhysicsWorldSnapshot`

Input: live idle world. Output: deeply frozen independent durable-ID ordered body
pose/velocity/type/sleep metadata, last-step counters, generation, hash, and exact
owned bytes. Cold editor/debug path.

## AX-PHY-010 — `raycastPhysicsWorld`

Input: live idle world; finite origin; normalized-or-normalizable direction;
maximum distance `[0,2e4]`; category inclusion is deferred; caller Float64 output
with at least four elements. Output: current body handle or zero. Finds canonical
nearest sphere/plane hit, writes distance and normal XYZ only on hit, breaks equal
distance by durable body ID, and constructs no typed arrays.

## AX-PHY-011 — `overlapPhysicsSphere`

Input: live idle world, finite centre/radius within scene limits, and caller
Float64 handle output. Output: total overlap count; stores the smallest durable-ID
prefix fitting output. Exact sphere/sphere and sphere/plane overlap, sensor inclusion,
and output truncation are explicit. No world mutation or typed construction.

## AX-PHY-012 — `shiftPhysicsOrigin`

Input: live idle world and finite shift XYZ whose resulting bodies remain within
scene limits. Output: world generation. Candidate-first validates all positions,
then subtracts the shift from every body; translated plane offsets derive from the
shifted body positions. Invalidates contacts exactly once; failure is
byte-preserving.

## AX-PHY-013 — `destroyPhysicsWorld`

Input: authentic world. Output: void. Idempotently releases catalog snapshot and
every body/broad-phase/contact/query column without closing the source catalog.
Foreign owners reject.

## AX-PHY-014 — `destroyPhysicsShapeCatalog`

Input: authentic catalog. Output: void. Idempotently releases every typed parameter
and durable identity owner. Foreign facades reject.

## Required evidence before approval

- Random sphere/sphere and sphere/plane symmetry against analytic controls;
  touching, coincident, extreme mass, friction/restitution, sensor, kinematic,
  teleport, release/reuse, sleep/wake, bullet tunnelling, and origin-shift corpora.
- Sweep pairs exactly equal brute force over reordered 2,048-body scenes; all pair/
  contact/solver failure points preserve source authority.
- Ten-minute fixed-step hash replay at 30/60/144 Hz presentation and repeated Node/
  Chromium runs; no NaN and named tolerance boundaries.
- 2,048 active bodies remain below 4 ms P95 and total world ownership below 96 MiB.
- 10,000 warm step/query calls construct no typed arrays; complete lifecycle and
  stale-handle rejection.
- Convex, capsule, box, triangle/heightfield, manifolds, controllers, and M26
  perception-occlusion adapters receive later IDs only after their remaining gates.

## Production sandbox adapter (specified before implementation)

### AX-APP-107 — `createGamePhysicsCoordinator`

Input: none. Output: frozen coordinator owning one approved catalog, a 32-body
world, one ground plane, and one dynamic demo sphere. Construction is failure-
complete. Initial tick and generation are zero.

### AX-APP-108 — `advanceGamePhysicsCoordinator`

Input: live coordinator and action `step | impulse | reset`. Output: frozen AX-APP-
109 snapshot. Step advances exactly one next physics tick; impulse applies `(0,5,0)`
N·s then advances; reset candidate-first replaces all authority and retains the
coordinator facade. Failures preserve published authority.

### AX-APP-109 — `readGamePhysicsCoordinatorSnapshot`

Input: live coordinator. Output: independent frozen sphere position/velocity,
tick, contact count, CCD count, state hash, generation, and owned-byte projection.
Cold debugger path; no facade or mutable buffer escapes.

### AX-APP-110 — `resetGamePhysicsCoordinatorProject`

Input: live coordinator. Output: void. Candidate-first New/Open replacement;
displaced world and catalog are destroyed only after publication.

### AX-APP-111 — `destroyGamePhysicsCoordinator`

Input: coordinator facade. Output: void. Idempotently releases world then catalog;
foreign facades reject.

### AX-APP-112 — `initializeGamePhysicsUi`

Input: document and live coordinator. Output: frozen UI owner. Requires the exact
native controls specified in `index.html`, installs bounded Step/Impulse/Reset
listeners publication-last, renders once, and contains action errors in the status.

### AX-APP-113 — `refreshGamePhysicsUi`

Input: live UI owner. Output: void. Projects one independent AX-APP-109 snapshot
to accessible outputs without changing physics authority.

### AX-APP-114 — `destroyGamePhysicsUi`

Input: UI facade. Output: void. Idempotently removes every listener and releases
DOM/coordinator references; foreign facades reject.
