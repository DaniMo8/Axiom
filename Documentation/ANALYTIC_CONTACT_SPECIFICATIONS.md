# analytic contact-query specifications

Status: APPROVED  
Version: 2.0.0  
Research: `../Research/PHYSICS_EXPERIMENT_RESULTS.md`

This isolated tranche converts the measured analytic controls into allocation-free
production candidates. Every function writes `[separation,normalX,normalY,normalZ]`
to a caller-owned `Float64Array` of length at least four and returns `1` for contact
or `0` for separated. Touching is contact. Inputs use finite binary64 metres within
`[-10,000,10,000]`; radii are `[1e-4,1e4]`. Invalid input rejects before output
mutation. Coincident features choose +X; equal AABB face depths choose -X,+X,-Y,
+Y,-Z,+Z in that exact order. No function constructs typed arrays or retains input.

## AX-PHY-015 — `testSphereSphereContact`

Inputs: two centre XYZ triples, two radii, output. Output status as above. Exact
centre distance minus radius sum; normal points A to B. O(1), zero construction.

## AX-PHY-016 — `testSphereCapsuleContact`

Inputs: sphere centre/radius, capsule endpoint A/B XYZ, capsule radius, output.
Uses the exact clamped closest segment parameter, including point-degenerate
capsules. Normal points sphere to capsule axis. O(1), zero construction.

## AX-PHY-017 — `testSphereAabbContact`

Inputs: sphere centre/radius, ordered AABB min/max XYZ, output. Outside uses exact
closest point. Inside uses nearest face and separation `-(radius+faceDistance)`.
O(1), zero construction.

## AX-PHY-018 — `testAabbContact`

Inputs: two ordered AABBs and output. Separated state reports the largest positive
axis gap; contact reports the smallest overlap. Normal points A to B with canonical
axis ties. O(1), zero construction.

## AX-PHY-019 — `testCapsuleCapsuleContact`

Inputs: both capsule endpoint triples and radii, output. Uses the bounded exact
closest-points-on-segments solution, including parallel and point-degenerate axes.
Normal points A axis to B axis. O(1), zero construction.

Approval requires prototype equivalence, A/B separation symmetry and inverted
normal, sampled upper-bound oracles, touching/inside/degenerate/extreme cases,
failure atomicity, reordered corpora, 100,000 warm calls without typed construction,
and browser P50/P95/P99 evidence.
