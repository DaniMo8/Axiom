# worker and extension experiment results

Status: LOCAL ADOPTION GATES PASSED — EXTERNAL BROWSER/DEVICE MATRIX PENDING  
Updated: 2026-08-11

## H35-A adaptive transfer versus copy

At 1 MiB over 20 bounded Node samples, transfer plus replacement measured
`0.1124 ms` P95 versus `1.0323 ms` for structured clone (`89.1117%` faster).
Transfer halves modeled peak simultaneously-owned bytes, detaches the relinquished
source, preserves exact payload bytes, establishes replacement ownership, and the
cancellation control releases once under repeated cancellation. This is encouraging
threshold evidence, not a browser-worker adoption: 0 B–64 MiB crossover sweeps,
worker messaging and transfer are now adopted with scheduler-owned retry copies.
The current in-app Chromium corpus is byte exact; broader size/GC/Edge/device sweeps
remain external compatibility work.

## H35-B deterministic publication buffer

The four-job/two-worker model reaches `1.6667x` speedup, publishes strict sequences
exactly, permits proven independent keys to escape head-of-line blocking, and peaks
at two results/2 MiB. Real workers, crash/timeout/stale result recovery, 0/1/4 worker
tiers were replaced by the safer zero-to-two production ceiling. Real two-worker
execution completed four ordered 1 MiB copy jobs in `27.40 ms`; fixed-slice fallback
took `1,136.20 ms`, a `41.47x` speedup. Malformed, stale-shaped, startup timeout,
cancellation, and destroy paths restart or release exactly in automated tests.

## H35-C continuation fallback

The isolated continuation produces the exact reference hash, has a maximum measured
slice of `0.6878 ms`, and adds `0.000008` of source bytes as continuation state.
Copy and FNV-1a production kernels are byte-identical across slice sizes. The
hosted CSP `worker-src 'none'` fixture recovers through fallback. A `file:` unit gate
proves no worker construction is attempted; renewed manual launch of the rebuilt
standalone and representative slow-device traces remain.

## H35-D declarative extension fusion

For 100 modules and 1,000 expressions with 100 unique bytecode bodies, byte-checked
interning reduces modeled storage from 64,000 to 16,000 bytes (`75%`). Capability
boundaries and original module/source diagnostics remain intact, and deliberate
digest collisions compare full bytes. The one-expression adverse control correctly
rejects fusion overhead. Production fusion, migration/provenance UI, and browser
memory-distribution evidence remain.

The real AX-EXT-001–005 VM now validates a closed eight-opcode i32 language, proves
stack/index/instruction/effect quotas, copies bytecode, stages capability/value
effects transactionally, and exposes no DOM/network/storage/clock/dynamic-code host
surface. The production browser self-test validates and executes the fixed typed
program successfully. Fusion remains research-only because production interning and
module migration/provenance UI are not yet specified.

AX-WRK-001–017, AX-EXT-001–005, and AX-APP-135/136 are approved and production
governed. Automated tests cover exactness, malformed limits/messages, empty values,
ownership, priority/order/key fences, every implemented cancellation/lifecycle,
fallback, timeout, hostile bytecode, quotas, and transactions. Hosted Chromium
verifies two workers, CSP fallback, typed VM, and clean production status.
