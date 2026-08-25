# Attempt 0010 — warm verification worker broker

This experiment tests whether aggregate release evidence can be verified through a
prewarmed zero-, one-, or two-worker broker without changing the canonical v7
projection or publication digest.

The host performs an exact getter-zero descriptor scan, copies and bounds all input
bytes before dispatch, deterministically partitions releases, and treats worker rows
as untrusted candidate data. Every accepted returned metadata field must equal the
host's preflight snapshot. The host then rechecks complete membership, ordering,
cross-partition output conflicts, counts, and the final aggregate digest before it
issues a nominal owner.

`worker.mjs` retains no source bytes in a result. Caller buffers are copied and are
never transferred. Worker completion order does not determine merge order.

## Explicit non-claims

- Cancellation is unsupported. `destroy()` is pool teardown, not confirmed operation cancellation.
- This is experimental nominal authority, not an approved production function.
- The benchmark reports warm operation time and pool startup separately. It does not call startup-free timing a cold-load result.
- Memory figures are endpoint deltas, not measured peaks. There is no peak-memory or bounded-release proof yet.
- Crash restart, retry generations, wrong/duplicate message injection, worker-image attestation, and authentic publication inventory authority are not complete.

Run the focused tests with:

`node --experimental-strip-types --test experiments/candidates/AX-REQ-20260824-AGGEVID1/attempts/0010/*.test.ts`

Run the benchmark with:

`node --experimental-strip-types experiments/candidates/AX-REQ-20260824-AGGEVID1/attempts/0010/benchmark.mjs`
