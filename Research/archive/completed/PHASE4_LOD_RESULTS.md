# Phase 4 LOD research and experiment results

Status: reviewed; topology-aware candidate adopted  
Date: 2026-08-02

## Research basis

Garland and Heckbert's quadric-error work establishes iterative pair/edge
contraction as a high-quality simplification family and extends the metric to
texture and other vertex attributes. It also characterizes vertex clustering as
fast and general but comparatively low quality. WebGL guidance recommends
reducing unnecessary GPU work and measuring the result rather than assuming a
single optimization fits every workload.

Sources:

- Carnegie Mellon, [Surface Simplification Using Quadric Error Metrics](https://www.cs.cmu.edu/afs/cs.cmu.edu/user/garland/www/quadrics/index.html)
- Carnegie Mellon, [attribute-aware quadric simplification paper](https://publications.ri.cmu.edu/storage/publications/pub_files/pub2/garland_michael_1998_1/garland_michael_1998_1.pdf)
- Khronos, [glTF registry](https://registry.khronos.org/glTF/)
- MDN, [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

## Rejected experiments

Seam-aware spatial clustering was tested at several levels. Representative
results:

| Position/normal/UV bins | Triangles | Reduction | Generation | Result |
|---|---:|---:|---:|---|
| 96 / 6 / 128 | 312,022 | 47.5% | 126.4 ms | rejected: visible pinholes |
| 128 / 8 / 256 | 438,816 | 26.2% | 207.4 ms | rejected: pinholes remained |

The failure was structural: globally grouped vertices can collapse triangles on
one side of an independently indexed seam without updating its counterpart.
Normal and UV quantization reduce inappropriate merging but do not establish
topological ownership.

An initial topology-local collapse reduced to 321,562 triangles but also cracked
duplicated UV/hard-normal boundaries. It was rejected before production.

## Adopted technique

The accepted candidate adds exact-position seam locking. Any position represented
by more than one source vertex is immutable during simplification. Remaining
edges collapse only when:

- the endpoints already share a triangle;
- neither endpoint is seam-locked or used by another collapse in that pass;
- normal dot product is at least `0.98`;
- UV distance is at most `0.08`;
- edge length is at most 1.5% of the primitive bounding-box diagonal.

Configuration: target ratio `0.6`, maximum 4 passes, minimum accepted reduction
25%. `test.glb` reaches the target boundary after two deterministic passes.

## Measured result

| Metric | Original | Adopted LOD |
|---|---:|---:|
| Vertices | 336,187 | 165,576 |
| Triangles | 594,589 | 253,544 |
| Triangle reduction | — | 57.36% |
| Geometry output | ~17.1 MiB | 7.95 MiB |
| Estimated total GPU ownership | 38.4 MiB | 29.3 MiB |
| Load-time generation | — | ~1,014 ms |
| Probe P95 | 55–70 ms prior measurement | 7.1 ms observed |

The browser comparison showed no visible pinholes, texture collapse, or silhouette
breakage at the tested orbit view. This is a load-time operation; the one-second
cost is never paid inside the animation loop.

## Novel contribution

The practical improvement is treating duplicated positions as ownership
boundaries rather than merely comparing their attributes. It is less general
than full attribute-aware QEM but avoids an adjacency object graph and global
heap, preserves the asset's authored seams, reduces peak retained geometry, and
remains deterministic enough for strict regression tests.
