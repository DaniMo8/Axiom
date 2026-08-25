# AGGEVID1 attempt 0016 profiling lab

Research-only diagnostic instrumentation based on reviewed attempt 0015. The uninstrumented V12 source remains unchanged and is the A arm. The profiled copy records descriptor/path preflight, expected-evidence emit/encode, artifact copying, per-span hashing, evidence copy/compare, evidence hashing, aggregate emit, aggregate hashing, owner construction/registration, release/output counts, and copied/hashed bytes.

Instrumentation is not authority and its elapsed time is not a budget result. The interleaved harness launches 30 fresh processes per arm in alternating A/B order, compares uninstrumented full issue+activation against instrumented full issue+activation, and refuses differing digests. It binds Node, OS, architecture, CPU, source, worker, harness and parity/differential test hashes. Memory data is endpoint sampling only and makes no peak claim.

Raw frozen fixtures remain an oracle limitation rather than authentic AX-TOOL-CAP-015 authority. Proxy safety is not claimed. This lab grants no approval, publication, adoption, lifecycle transition, baseline update or budget pass.

Tests:

`node --experimental-strip-types --test experiments/candidates/AX-REQ-20260824-AGGEVID1/attempts/0016/*.test.ts`

Independent diagnostic run:

`node experiments/candidates/AX-REQ-20260824-AGGEVID1/attempts/0016/profile-ab.mjs`

The independent interleaved 30+30 fresh-process run measured the uninstrumented control at 45.2612 ms P95 and the diagnostic instrumented arm at 53.1291 ms P95. Descriptor/path preflight dominates at 19.3289 ms P95. Copying was 2.0737 ms, artifact hashing 6.4451 ms, evidence comparison 6.4089 ms, and aggregate emit plus hash 5.8933 ms. Instrumented timing is diagnostic only and cannot qualify the budget.
