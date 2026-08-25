# persistent-manifold browser evidence

Date: 2026-08-07  
Target: Chromium 151 on Windows x64  
Candidate: frozen object-record AX-PHY-022 input

After ten warm passes, 120 samples each updated 4,096 four-point manifold owners.
The pool owned 1,302,596 bytes and preserved 1,966,080 warm points. Timings were
P50 `5.2000 ms`, P95 `6.2000 ms`, P99 `6.6000 ms`.

Result: **REJECTED**. The predeclared P95 gate is `2.0000 ms`. Profiling by code
inspection identifies repeated exact object-key validation and object-field access
as structural hot-path work. The implementation remains `IMPLEMENTED` and outside
production. The next candidate will use an exact caller-owned typed record buffer,
retaining validation, selection, warm matching, and rollback semantics without
per-record enumeration. The gate is not relaxed.

## Typed-buffer revisions

Typed candidate records reduced P95 to `2.3000 ms`. Replacing the per-update
frozen receipt with caller-owned `Uint32Array` output then produced three P95 runs
of `2.1000`, `2.0000`, and `2.1000 ms` (P50 `1.7 ms`; P99 `2.3–2.6 ms`). Because
two of three runs still miss the gate, approval remains withheld. The common
four-or-fewer-point path still performs unnecessary deepest/spread selection even
though every point is retained; a direct feature-order fast path is required before
the next browser decision.

The final canonical four-or-fewer fast path measured P50 `0.9/0.9/0.9 ms`, P95
`1.4/1.1/1.1 ms`, and P99 `1.7/1.5/1.5 ms` across three complete Chromium reruns.
All 1,966,080 warm points matched per run and ownership remained 1,302,596 bytes.
Result: PASS; AX-PHY-020–027 are approved and production-integrated.
