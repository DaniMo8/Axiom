# terrain experiment results

Status: PARTIAL EXPERIMENT EVIDENCE — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## H29-A analytic base plus sparse residual

The 100 km, one-metre sample byte model compares 40,000,000,000 bytes of complete
i32 height storage with a one-percent edited 32x32 residual/page table requiring
239,064,100 bytes. The sparse form saves `99.4023%`.

On a 4,194,304-sample representative owner and one million randomized reads, the
full control took `42.2457 ms`; analytic reconstruction plus typed page lookup took
`17.0231 ms` (`0.4030x`). Checksums match exactly after regeneration. The memory,
read, and regeneration gates pass, but H29-A remains **provisional** until edit P95,
version conflicts, cancellation, browser performance, persistence compression, and
real chunk traversal are measured.

## H29-B shared-border single ownership

A 257-sample canonical border received 10,000 edits in forward and reversed order.
Dependent west/east ghost publication produced zero exact height, derived-normal,
or collision seam differences and identical reorder hashes. Two ghost rows add
`0.3891%` memory, below the two-percent gate. A three-sample degenerate owner remains
exact but correctly fails the overhead adoption threshold.

The reference numeric gates pass. H29-B remains **provisional** until corners,
four-chunk ownership, generator-version changes, randomized publication scheduling,
transaction failure, and browser render seams pass.

Four isolated tests cover exact regeneration, byte models, read bounds, seam
identity, reorder, zero edits, degenerate overhead, and malformed limits. Governance
and TypeScript gates pass. H29-C and H29-D remain.

## H29-C error-driven clipmap activation

Across 4,096 deterministic blocks, a conservative distance-only control submits
417,408 triangles. Per-block projected geometric error submits 90,752 triangles,
a `78.2582%` reduction, while every inactive block remains at or below the identical
one-pixel error bound. Traversal measures `0.0143 ms` P95 in Node. A 10,000-frame
0.95/1.05-pixel jitter sequence produces zero toggles under 0.9/1.1 hysteresis.

The declared numeric gates pass, but H29-C remains **provisional** until real camera
paths, clipmap seams/morphs, upload residency, browser CPU/GPU timings, and golden
image error pass.

## H29-D compiled material micrograph

In the 100-graph bounded corpus, 96% use at most eight texture reads and 64 scalar
operations. Sixteen stable variants remain below the 32-per-tier ceiling. The CPU
bytecode model occupies 9,510 bytes; its f32 shader-equivalent evaluator has zero
numeric difference on this corpus. Four deliberately exceptional graphs reach 12
reads and 80 operations and are correctly outside the common budget.

The structural gates pass, but H29-D remains **provisional**: using the same f32
evaluator on both sides is only a compiler arithmetic control, not GPU evidence.
Real GLSL compilation, WebGL execution/readback, derivative/texture nodes, hostile
graphs, cancellation, variant caching, and golden thumbnails remain.
