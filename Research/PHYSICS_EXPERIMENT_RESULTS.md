# physics experiment results

Status: SPHERE/PLANE EVIDENCE ADOPTED; EXPANSION EVIDENCE PARTIAL  
Updated: 2026-08-07

## H27-A hybrid static/dynamic broad phase

An immutable median BVH for 1,500 static AABBs plus the approved dynamic AABB tree
for 500 moving AABBs returned exactly the brute-force overlap set for 1,000
deterministic queries. The same query corpus took `12.8465 ms` in one dynamic tree
and `7.8300 ms` in the hybrid, a `1.6407x` Node speedup.

Exactness and graceful-degeneration checks pass, but the predeclared adoption gate
requires at least `2x` speedup. H27-A is therefore **REJECTED** for production. The
experiment remains evidence that static/dynamic separation helps this corpus, not
evidence strong enough to justify a second production acceleration structure.

## H27-B deterministic contact coloring

A canonical greedy coloring over 2,000 bodies and 2,116 chain/cross constraints
produced four colors. Exhaustive validation found zero same-color shared-body
conflicts. Forward input/forward-within-color and reversed input/reversed-within-
color execution produced the identical state hash `589308053`.

Colors consume one u8, exactly one byte/constraint, below the eight-byte ceiling.
Empty, maximum-degree star, duplicate identity, invalid body, and 65-color overflow
cases pass. Deterministic independence/storage gates pass, but H27-B is not adopted:
actual worker parallel speedup >=1.5x above 1,000 bodies and single/multi-worker hash
equality remain.

## H27-C diagnostic state quantization

One harmonic oscillator was integrated with symplectic Euler for 36,000 fixed 60 Hz
ticks (ten minutes). Quantizing position and velocity to a 1e-6 grid after each tick
produced:

- final position error: 0.0266 mm;
- maximum position error: 0.0949 mm, below the 1 mm gate;
- baseline absolute energy drift: `0.0003102548`;
- quantized absolute energy drift: `0.0002808142`;
- additional drift: -9.49%, therefore no energy worsening;
- unchanged position ticks: 1 of 36,000;
- deterministic Node hash: `2346250107`.

The local numeric/error gates pass. Cross-browser hash convergence, stacks,
collisions, sleep thresholds, slow translation/rotation, origin rebasing, and visual
stepping remain, so quantization is not adopted.

## H27-D selective manifold refresh

The proposed normal-only cached-contact refresh is **REJECTED before implementation**
by a separating-axis counterexample. Two boxes can retain overlap along the cached
contact normal while one moves completely outside the other's tangential extent.
A normal-only refresh reports contact although the shapes are separated. Checking
all tangential feature bounds restores safety but approaches the same work as the
analytic narrow phase and cannot assume the required 60% avoidance.

The safe control is exact narrow phase with warm-start feature matching. A future
shape-specific refresh may be proposed only with a conservative validity region and
brute-force metamorphic corpus; no generic shortcut is adopted.

## Initial sequential-impulse/XPBD comparison

A 64-body vertical constrained chain ran for 600 fixed ticks with a ground contact,
gravity, identical initial disturbance, and fixed iteration budgets. Both solvers
were deterministic on repeated runs. The initial Node measurements were:

| Solver | Max contact/joint error | Final kinetic energy | Time | Persistent bytes |
| --- | ---: | ---: | ---: | ---: |
| Sequential impulses | 57.91 mm | 2.66896 J | 14.30 ms | 1,024 |
| XPBD | 8.40 mm | 0.00414 J | 14.52 ms | 2,040 |

XPBD is substantially more stable on this deliberately difficult chain at almost
equal time, but consumes `1.99x` persistent storage. This is **partial evidence**,
not a solver decision: the corpus does not yet cover friction, restitution, slopes,
free rotation, mixed mass, warm starts, joints of multiple kinds, CCD, sleeping,
or browser P50/P95/P99. Sequential impulses remains the control until those cases
are measured under equivalent convergence targets.

## Verification

Eleven isolated tests pass hybrid/brute-force exactness, mix and malformed boundaries,
coloring independence/reorder/storage, degree/empty/overflow boundaries, ten-minute
quantization/error/energy, tighter-grid determinism, deterministic solver-chain
comparison, and malformed limits. The expanded solver comparison corpus remains.

## Expanded rigid-body controls

Analytic mixed-mass/restitution impulses preserve momentum to machine precision and
never add energy for restitution <=1. Static/dynamic friction slope predicates,
a 100 m/s bullet tunnelling through a thin plane under discrete integration, exact
CCD fraction `0.54`, sleep at tick 69 plus impulse wake, sensor non-response,
kinematic response, teleport contact-generation invalidation, and exact relative
coordinates after a 10,000 m origin shift pass.

The explicit torque-free asymmetric-body control drifts `2.2441%` energy and
`1.4466%` angular-momentum magnitude over 3,600 ticks. A deterministic eight-
iteration implicit-midpoint candidate reduces both to roughly `2.30e-15` and
`1.49e-15`. Node corpus time is 4.82 versus 3.85 ms (`1.25x`); Chromium P50/P95
is 0.2/1.5 versus 0.1/1.3 ms across the same 3,600 single-body ticks. This is a
promising rotation-specific candidate, not a full-solver adoption.

Chrome reproduces the Node ten-minute quantization hash `2346250107`, adding one
same-architecture browser convergence point. Two isolated tests cover the expanded
rigid controls and hostile analytic limits.

## Analytic narrow phase

Sphere/sphere, axis-aligned box/box, and capsule/capsule analytic controls return
finite explicit contact/separated states. One hundred randomized capsule pairs have
zero A/B symmetry error and the exact segment distance never exceeds a 101×101
sampled-parameter oracle. Touching, penetration, separation, point-degenerate
capsules, malformed extents/radii, and the cached-normal tangential-separation case
pass two isolated tests. Oriented boxes, sphere/capsule/box cross-pairs, convex
GJK/EPA, mesh/heightfield triangles, feature manifolds, and fuzzed 3D oracles remain.

## Convex GJK foundation

A bounded 3D support-mapped GJK control matches independent SAT classifications for
10,000 translated cubes and 5,000 independently rotated Z-axis boxes. Forward and
fully reversed vertex orders agree in all 15,000 cases; touching is contact,
line-degenerate input returns an explicit non-contact status, hostile vertices and
iteration limits reject, and observed convergence is at most five of 32 iterations.
Two isolated tests pass. Arbitrary 3D orientations/shapes, scale extremes, near-
coplanar fuzzing, distance witnesses, EPA penetration, features, and allocation/
browser budgets remain; no production convex function is approved yet.

A bounded canonical EPA follow-up expands the terminal GJK tetrahedron with
byte-stable face and horizon-edge ordering. It matches independent box SAT depth
for 1,000 randomized penetrating translations and preserves every depth/status
under complete vertex reversal. Separated shapes and iteration/tolerance bounds
are explicit. Arbitrary convex/rotation depth, touching/near-coplanar policy,
feature witnesses, hostile polytope growth, and browser/allocation evidence remain.

## Equivalent mixed-material solver corpus

Sequential impulses and XPBD run the same 256-body/1,800-tick mixed-mass ground
contact corpus with restitution threshold and Coulomb friction. Both settle every
body and produce the identical final hash `1618378330`; XPBD has no accuracy benefit
here, takes 23.94 versus 11.67 ms (`2.05x`), and uses 14,336 versus 10,240 bytes
(`1.4x`). At 2,048 bodies/600 ticks, both hash `2716402061`; Node totals are
22.96/35.19 ms and Chromium totals 8.9/25.1 ms for SI/XPBD. These are independent-
contact corpus totals, not full-scene tick costs.

Combined with XPBD's much lower chain drift, the provisional direction is hybrid:
sequential impulses for rigid contact/friction/restitution and XPBD for declared
compliant/joint constraints. Two tests cover deterministic outcomes and limits.
Coupled stacks, slopes, rotational contact, warm starts, multiple joint kinds,
equivalent convergence, and full-scene CPU remain before solver approval.

## Static triangle and heightfield contacts

A closest-point sphere/triangle control matches or improves a 5,151-sample
barycentric distance upper bound for 100 randomized triangles. A generated 5×5
heightfield mesh reports finite seam contact, and reversing all triangle blocks
preserves status, separation, and canonical sorted-index feature hash exactly.
Collinear triangles return explicit indeterminate status; hostile indices, buffers,
radii, and extents reject. Two isolated tests pass. BVH candidate integration,
one-/two-sided policy, triangle thickness, capsule/convex mesh contacts, large
heightfields, border ownership, and browser/performance evidence remain.

Sphere/capsule cross-shape distance also stays below a 101-sample segment oracle
for 100 randomized cases. Sphere/AABB handles outside, touching, and inside-box
penetration explicitly; the inside depth includes radius plus nearest-face distance
rather than the incorrect zero-distance clamp shortcut. One additional isolated
test covers these cross-shape boundaries and malformed radii.

## Persistent feature manifold

A four-point manifold control retains the deepest candidate first, then maximizes
minimum spatial coverage with canonical feature ties and final feature ordering.
All four cached normal/tangent impulses match after candidate reversal. Material or
shape generation changes zero every warm impulse; teleport publishes an empty owner.
The four-point typed payload is 240 bytes. Duplicate features, non-finite candidates,
and invalid generations reject in two isolated tests. Long resting-stack hit rate,
feature creation from every shape pair, impulse clamping, cache lifetime/pool bytes,
and solver/browser integration remain.
