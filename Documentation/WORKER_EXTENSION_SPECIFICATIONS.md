# workers and typed-extension specifications

Status: COMPLETE LOCALLY — AX-WRK-001–017 AND AX-EXT-001–005 PRODUCTION-INTEGRATED  
Date: 2026-08-08

Research and experiment evidence are canonical in
`../Research/WORKERS_EXTENSIONS_RESEARCH.md` and
`../Research/WORKER_EXTENSION_EXPERIMENT_RESULTS.md`. Workers are an
optional accelerator. Zero-worker direct-file fallback is mandatory and must publish
byte-identical results in the same sequence.

## Pure bounded worker kernel

- AX-WRK-001 `runWorkerByteKernel(kind,input,output)` accepts kind `copy|fnv1a`,
  caller Uint8 input `[0,67108864]`, and exact output (same length for copy; length
  four for FNV-1a). It validates all storage/alias rules before writing, runs without
  browser state, and returns written bytes. FNV output is little-endian uint32.
- AX-WRK-002 `createWorkerContinuation(kind,input,unitsPerSlice)` copies input up to
  64 MiB, validates work units `[1,1048576]`, and owns output plus cursor/hash state.
- AX-WRK-003 `serviceWorkerContinuation(owner)` processes at most declared units,
  returning frozen `{complete,processed,total}`. It never uses wall time; identical
  slice sizes are not required for identical bytes.
- AX-WRK-004 `takeWorkerContinuationResult(owner)` transfers one complete owned
  Uint8Array result, closes continuation ownership, and rejects incomplete/repeated.
- AX-WRK-005 `cancelWorkerContinuation(owner)` authentic/idempotently releases input/
  output state and records closed cancellation without returning bytes.

## Deterministic job publication

- AX-WRK-006 `createWorkerJobQueue(capacity,maximumInFlightBytes)` accepts capacity
  `[1,128]` and safe byte ceiling `[1,67108864]`, owning fixed job/result metadata.
- AX-WRK-007 `enqueueWorkerJob(owner,kind,input,priority,independentKey)` copies input,
  accepts priority `[0,255]` and independent key uint32, reserves bytes atomically,
  and returns strictly increasing nonzero uint32 sequence. Full/byte overflow reject.
- AX-WRK-008 `cancelWorkerJob(owner,sequence)` marks queued/running/completed-
  unpublished work cancelled exactly once, releases bytes/result, and preserves the
  publication fence by converting it to a tombstone.
- AX-WRK-009 `serviceWorkerJobQueue(owner,workUnits)` accepts `[1,1048576]`, chooses
  highest priority then lowest sequence queued job, and advances the identical
  continuation kernel. Completed results enter a bounded reorder map. Publication
  cursor advances through completed/cancelled sequences only; later independent keys
  may be taken early but duplicate key/order publication is forbidden.
- AX-WRK-010 `takeWorkerJobResult(owner,sequence)` returns and releases one owned
  result only when sequence-order eligible or its nonzero independent key has no
  earlier unpublished job with that key. Otherwise it returns null without mutation.
- AX-WRK-011 `readWorkerJobQueueSnapshot(owner)` returns frozen queued/running/
  completed/cancelled/published counts, byte ledger, next/publication sequence,
  maximum buffered results/bytes, and closed state.
- AX-WRK-012 `destroyWorkerJobQueue(owner)` cancels every continuation, releases all
  input/result ownership, and authentic/idempotently closes the queue.

Approval requires pure-kernel cross-oracles, transfer/copy ownership, empty/64-MiB
boundaries, every cancellation phase, priority/order/key proofs, queue and byte
overflow, malformed/accessor inputs, continuation slice equivalence, crash-model
tombstones, zero warm proportional allocation, real module-worker/CSP failure, and
direct-file browser fallback. Only approved functions may then back production UI.

## Typed declarative extension VM

The first VM revision admits only bytes, signed 32-bit values, and declared staged
effects. Its bytecode is a caller-owned `Uint8Array` copied during validation. The
closed opcodes are `HALT=0`, `PUSH_I32=1` followed by little-endian i32, `READ_I32=2`
followed by an unsigned input index, `ADD_I32=3`, `SUB_I32=4`, `MUL_I32=5`,
`EQ_I32=6`, `SELECT_I32=7`, and `STAGE_I32=8` followed by an unsigned capability
index. There are no jumps, loops, calls, heap access, host objects, or implicit
coercions. Arithmetic wraps to signed i32. Validation requires exactly one terminal
HALT, rejects trailing bytes, proves every stack transition, and limits program
bytes `[1,1048576]`, stack `[1,1024]`, declared input count `[0,65535]`, declared
capability count `[0,65535]`, instructions `[1,100000]`, and effects `[0,4096]`.

- AX-EXT-001 `validateExtensionProgram(bytecode,inputCount,capabilityCount,
  maximumStack,maximumInstructions,maximumEffects)` copies and validates the full
  program before returning an immutable authentic program owner and exact maxima.
- AX-EXT-002 `executeExtensionProgram(owner,inputs)` validates exact Int32Array
  input length, executes into private bounded stack/effect columns, and atomically
  replaces the prior successful transaction. Any failure publishes no partial
  effects and preserves the prior transaction.
- AX-EXT-003 `takeExtensionEffects(owner)` transfers a fresh interleaved Int32Array
  of capability/value pairs from the latest untaken successful transaction exactly
  once, or returns null when none exists.
- AX-EXT-004 `readExtensionProgramSnapshot(owner)` returns frozen program byte,
  declared input/capability, static stack/instruction/effect, execution generation,
  pending-effect, failure, and closed diagnostics.
- AX-EXT-005 `destroyExtensionProgram(owner)` authentic/idempotently releases copied
  bytecode, execution columns, and pending transaction ownership.

Approval requires malformed/truncated/trailing opcode rejection, static underflow/
overflow proofs, exact i32 wrap/selection/equality semantics, input/capability bounds,
instruction/effect quotas, copied ownership, transactional failure injection,
repeat/take/destroy behavior, hostile foreign facades, and deterministic replay.

## Browser worker accelerator

The trusted engine accelerator uses at most two dedicated classic workers created
from an engine-owned Blob. Blob creation, worker construction, protocol startup, or
runtime failure disables only the affected accelerator path; authoritative work is
restarted from the scheduler-owned copied input through AX-WRK-002–004 in fixed
16,384-work-unit task slices. `file:` origins deliberately select zero workers.
Every message carries protocol `AXIOM-WRK-1`, a pool nonce, and a nonzero sequence.
The receiver accepts only a matching live assignment with an exact owned
`ArrayBuffer` result length. Promises settle strictly in submission sequence; a
cancelled job is a tombstone. Worker timeouts are `[100,60000]` milliseconds.

- AX-WRK-013 `createBrowserWorkerPool(maximumWorkers,timeoutMilliseconds)` accepts
  worker count `[0,2]`, creates only successfully handshaken trusted workers, and
  returns an immutable authentic owner. Unsupported, blocked, or `file:` contexts
  return a live zero-worker pool without throwing.
- AX-WRK-014 `submitBrowserWorkerJob(owner,kind,input)` copies bounded input,
  assigns a strictly increasing sequence, and returns a promise for a caller-owned
  byte-exact result. Pool capacity is 128 jobs/64 MiB including fallback ownership.
- AX-WRK-015 `cancelBrowserWorkerJob(owner,sequence)` cancels queued, accelerated,
  buffered, or fallback work exactly once, rejects its promise with `AbortError`,
  and preserves ordered settlement using a tombstone.
- AX-WRK-016 `readBrowserWorkerPoolSnapshot(owner)` returns frozen configured/live
  workers, queued/running/buffered/fallback/cancelled/settled counts, byte ledger,
  next/settlement sequences, failures, timeouts, and closed state.
- AX-WRK-017 `destroyBrowserWorkerPool(owner)` authentic/idempotently terminates
  workers, cancels timers/tasks/jobs, releases all ownership, and closes the pool.

Approval requires zero-worker byte identity, out-of-order strict settlement,
transfer ownership, malformed/stale/duplicate responses, startup/runtime failure,
timeout retry, every cancellation phase, capacity/byte limits, destroy with pending
work, CSP denial, hosted real-worker execution, and direct-file fallback evidence.

## Production diagnostics integration

- AX-APP-135 `initializeWorkerExtensionUi(workerButton,extensionButton,status)`
  validates three distinct connected native elements, creates a maximum-two worker
  pool selected from logical concurrency, and owns click handlers. Worker self-test
  submits a fixed 256 KiB deterministic copy and verifies every output byte before
  reporting accelerator/fallback diagnostics. Extension self-test validates and
  executes a fixed typed program, verifies its capability/value effect, and reports
  through plain `textContent`; neither test changes scene/game authority.
- AX-APP-136 `destroyWorkerExtensionUi(owner)` authentic/idempotently removes both
  listeners, destroys the pool, and releases element ownership.

Approval requires wrong/detached/aliased elements, repeated clicks, fallback and
worker modes, output mismatch, rejected promises, typed-VM mismatch, plain-text
status publication, pagehide teardown, and real hosted/direct-file browser checks.
