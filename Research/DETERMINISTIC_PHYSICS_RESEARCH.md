# deterministic rigid-physics research

Status: RESEARCH COMPLETE; SPHERE/PLANE AUTHORITY ADOPTED; EXPANSION ACTIVE  
Updated: 2026-08-07

## Evidence and decision boundary

Box2D documents impulse solving, contiguous sleeping islands, BVH refitting, CCD,
and deterministic ordering based on creation order. Axiom adopts islands, warm
impulses, sleep separation, and stable ordering, but uses durable compiled ranks
rather than creation order so authoring reorder is invariant.
<https://box2d.org/documentation/md_simulation.html>

XPBD makes constraint compliance less dependent on timestep and iteration count
and supplies force estimates. It is a strong later candidate for cloth, joints,
and environmental particles, but it is not automatically preferable for rigid
contact/friction. Sequential impulses remain the rigid-body control until measured
representative experiments prove otherwise.
<https://doi.org/10.1145/2994258.2994272>

## Numeric and coordinate contract

- Right-handed world; +Y up; metre-kilogram-second-radian units.
- Authoritative fixed step: 1/60 s; maximum four catch-up ticks already enforced.
- Runtime rigid state uses finite binary64 numbers. GPU presentation may use f32.
- Scene-local physics coordinates are limited to +/-10,000 m. M29 origin rebasing
  shifts every body, broad-phase node, contact cache, and controller atomically.
- Shape scale is baked at compile time. Negative/nonuniform dynamic collider scale
  is rejected; render transforms remain independent.
- Minimum length 1e-4 m, maximum speed 1,000 m/s, mass [1e-4,1e8] kg, coefficient
  ranges friction [0,4], restitution [0,1].
- Tolerances are named configuration values derived from shape scale; no scattered
  epsilon literals.

## Ownership pipeline

Immutable shapes (sphere, capsule, box, convex hull, static triangle mesh,
heightfield) are shared by content key. Bodies and colliders use generation
handles. Dynamic concave meshes are rejected. Broad phase uses the approved M23
dynamic AABB tree for moving proxies and a separately compiled static BVH; swept
fat bounds prevent missed pairs.

Each tick performs: apply staged commands; integrate forces; update proxies;
canonical pair generation; narrow phase; persistent manifold match; deterministic
island build; velocity solve; integrate pose; bounded position correction; CCD;
sleep decision; staged events; atomic publication. No callback may mutate physics
during a step.

Narrow phase starts with analytic sphere/capsule/box cases plus GJK distance and
EPA penetration for convex pairs. Static mesh contacts query its triangle BVH.
Manifolds own up to four points with feature IDs and cached impulses. Degenerate
inputs return explicit separated/indeterminate statuses, never NaN.

## Solver and determinism

Sequential impulses use fixed iteration counts and canonical constraint ordering:
island minimum compiled body rank, pair ranks, contact feature, then constraint ID.
Warm starts are clamped and invalidated by material/shape generations. Coulomb
friction uses a declared two-tangent basis. Restitution applies only above a
velocity threshold. Sleeping uses energy and duration thresholds per island.

Determinism target is identical state hashes in the same browser/architecture and
stable gameplay outcomes across supported browsers. Bit-identical cross-engine
floating point is an experiment, not an unsupported promise. Optional diagnostic
quantization may stabilize hashes only if error and energy gates pass.

CCD sweeps declared bullet bodies against static/kinematic and eligible dynamic
shapes. Time of impact is bounded by iteration and event ceilings. Remaining time
is substepped; failure conservatively stops at the last safe fraction.

## Novel hypotheses

### H27-A — hybrid static BVH/dynamic tree

Must reduce 2,000-body broad-phase P95 by 2x versus one dynamic tree, add no missed
pairs against brute force, and keep static rebuild publication atomic. Otherwise
retain one proven dynamic tree.

### H27-B — deterministic contact coloring

Color independent constraints for optional parallel/worker solving. Adopt only if
single- and multi-worker hashes match, speed improves at least 1.5x above 1,000
bodies, and color storage is <=8 bytes/constraint. Otherwise solve serially.

### H27-C — diagnostic state quantization

Quantize published pose/velocity to configurable grids after each tick. Adopt only
if browser hashes converge, 10-minute positional error stays below 1 mm for the
reference corpus, stack energy/drift does not worsen by more than 10%, and slow
motion has no visible stepping. Otherwise report tolerant hashes only.

### H27-D — selective manifold refresh

Refresh cached contacts from feature IDs before full narrow phase. Adopt if it
avoids at least 60% of convex narrow-phase work in resting stacks, never misses a
separating contact, and stays within 1.2x during total churn.

## Required experiments

Stacks, slopes, restitution, friction, gyroscopic rotation, joint chains, sleeping,
teleport, sensors, kinematics, tunnelling, thin triangles, convex degeneracy,
2,000-body mixed scenes, reordered authoring/creation, long runs, NaN/overflow,
origin shifts, failure injection, and exact brute-force broad-phase comparison.
Sequential impulses and XPBD must be compared on the same rigid contact/joint
corpus using drift, penetration, energy, CPU P50/P95/P99, and bytes.

## Safe budget

2,048 active bodies, 8,192 colliders, 32,768 candidate pairs, 16,384 manifolds,
65,536 contact points, 16 velocity plus four position iterations, 256 CCD bodies,
96 MiB CPU, 4 ms P95 authoritative physics on the reference desktop. Every pool
overflow is explicit and transactional.

AX-PHY-001–014 and AX-APP-107–114 are now approved for the measured sphere/plane
authority and production sandbox. Convex, static-mesh/heightfield, manifolds,
joints, controllers, replay, and scene synchronization remain non-production until
their narrower specifications and remaining experiments pass.
