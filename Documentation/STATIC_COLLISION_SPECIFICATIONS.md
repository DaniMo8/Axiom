# static triangle and heightfield collision specifications

Status: APPROVED — PRODUCTION INTEGRATED  
Version: 2.0.0  
Research: `../Research/PHYSICS_EXPERIMENT_RESULTS.md`

Static collision geometry is immutable, independently owned, and never attached to
dynamic bodies. Coordinates are finite scene-local metres within ±10,000. Triangle
meshes contain `[1,1,000,000]` vertices and `[1,1,000,000]` triangles. Indices are
u32 and in range. Degenerate triangles reject compilation rather than producing
NaN. Input buffers are copied before publication. Queries are two-sided in this
tranche; one-sided material policy requires a later documented function.

## AX-PHY-028 — `createStaticTriangleCollision`

Input: `Float64Array` XYZ positions and `Uint32Array` triangle indices. Output:
frozen owner containing independent geometry, canonical triangle feature hashes,
triangle AABBs, and an immutable median BVH using largest-centroid-axis splits with
feature-hash ties. Compiles candidate-first, iteratively, below 256 MiB. Reordered
triangle blocks produce identical query results and hashes.

## AX-PHY-029 — `queryStaticTriangleSphere`

Input: live owner, finite sphere centre, radius `[1e-4,1e4]`, caller-owned
`Float64Array` output length ≥8. Output returns `1` contact, `0` separated, or `-1`
indeterminate and writes separation, normal XYZ, closest XYZ, and exact feature.
Traverses overlapping BVH nodes, evaluates exact closest-point triangle distance,
chooses minimum separation then feature, and constructs no hot storage. Degenerate
runtime authority is impossible after compilation.

## AX-PHY-030 — `readStaticTriangleCollisionSnapshot`

Input: live owner. Output: frozen scalar vertex/triangle/node/byte counts and
deterministic geometry hash. Cold path; geometry buffers do not escape.

## AX-PHY-031 — `destroyStaticTriangleCollision`

Input: authentic owner. Output: void. Idempotently releases geometry, feature,
AABB, BVH and scratch ownership. Foreign facades reject.

## AX-PHY-032 — `createHeightfieldTriangleCollision`

Input: width/depth `[2,4096]`, finite cell sizes `[1e-4,1e4]`, caller-owned
`Float64Array` heights of exact `width*depth`, and diagonal policy `alternating`.
Output: AX-PHY-028 owner compiled with canonical shared border vertices and
alternating diagonals. Dimensions, multiplication, coordinate limits and byte cap
validate before allocation; failure is complete.

Approval requires sampled barycentric oracles, edges/vertices/touching, reversed
blocks, winding reversal, generated border seams, 4096² hostile rejection, BVH
versus brute force, zero warm construction, exact teardown, Chromium P50/P95/P99,
and integration into the production physics coordinator before manifest promotion.

## Approval evidence

The five-group isolated suite passes copied ownership, face/edge/vertex/touching,
1,000 deterministic reordered and reversed-winding queries, 17×13 shared-border
heightfield seams, malformed/degenerate/hostile rejection, idempotent teardown,
the 256 MiB ownership ceiling, and 10,000 warm queries with zero typed-array
construction. Chromium measured 20,000 queries over 130,050 triangles at P50
53.9 ms, P95 72.1 ms, and P99 77.6 ms; this is 2.70 microseconds per query at
the median, with 18,739,560 owned bytes. Production owns a separate two-triangle
ground authority and feeds its exact feature/point/separation into the persistent
manifold without replacing the deterministic plane solver.
