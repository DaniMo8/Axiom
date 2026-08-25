# Phase 5B measurement and resolution function specifications

Status: APPROVED AS ISOLATED PRIMITIVES  
Date: 2026-08-02

## AX-GPU-017 — `createGpuTimerPool`

- Signature: `(gl: WebGL2RenderingContext, capacity: number) => GpuTimerPool | null`.
- Purpose: create a fixed-capacity asynchronous GPU elapsed-time query ring.
- Inputs: live WebGL2 context; integer capacity `[2, 16]`.
- Output: a pool owning exactly `capacity` reusable query slots, or `null` when
  `EXT_disjoint_timer_query_webgl2` is unavailable.
- Failure: invalid capacity throws `RangeError` before extension/query allocation;
  partial query-allocation failure deletes every created query and throws `Error`.
- Allocation: pool, typed slot-state array, and query array at creation only.
- Compatibility: optional WebGL 2 extension; unsupported devices degrade to
  frame-interval measurement.

## AX-GPU-018 — `beginGpuTimer`

- Signature: `(gl: WebGL2RenderingContext, pool: GpuTimerPool) => boolean`.
- Purpose: begin one `TIME_ELAPSED_EXT` query without waiting for the GPU.
- Output: `true` when a free ring slot begins; `false` when a query is already
  active, the pool is full, or the pool was destroyed.
- Side effects: begins a WebGL query and marks one slot active; no allocation.
- Complexity: O(capacity), capacity bounded by 16.

## AX-GPU-019 — `endGpuTimer`

- Signature: `(gl: WebGL2RenderingContext, pool: GpuTimerPool) => boolean`.
- Purpose: end the active elapsed query and make its slot pending.
- Output: `true` when ended; `false` when no slot is active or pool destroyed.
- Side effects: ends one WebGL query; no allocation; never reads its result.
- Complexity: O(1).

## AX-GPU-020 — `resolveGpuTimer`

- Signature: `(gl: WebGL2RenderingContext, pool: GpuTimerPool) => number`.
- Purpose: non-blockingly resolve the oldest pending query.
- Output: finite milliseconds `[0, Number.MAX_VALUE]` when available; `NaN` when
  no result is ready, pool is destroyed, or a disjoint event invalidates results.
- Disjoint rule: all pending slots are released without reading query results.
- Availability rule: `QUERY_RESULT` is never read unless
  `QUERY_RESULT_AVAILABLE === true`.
- Side effects: updates slot states; no allocation; O(capacity), maximum 16.

## AX-GPU-021 — `destroyGpuTimerPool`

- Signature: `(gl: WebGL2RenderingContext, pool: GpuTimerPool) => void`.
- Purpose: delete every owned query exactly once and invalidate the pool.
- Behavior: idempotent; an active query is ended before deletion.
- Complexity: O(capacity); no JavaScript allocation.

## AX-REN-001 — `createResolutionController`

- Signature: `(minimumScale, maximumScale, initialScale, targetMs, step,
  overloadSamples, headroomSamples, cooldownSamples) => ResolutionController`.
- Scale inputs: finite `[0.25, 2]`, ordered
  `minimumScale <= initialScale <= maximumScale`.
- `targetMs`: finite `[4, 100]`; `step`: finite `(0, maximumScale-minimumScale]`.
- Counts: integers; overload `[1, 60]`, headroom `[2, 600]`, cooldown `[0, 600]`.
- Output: fixed mutable state with scale quantized relative to `minimumScale`.
- Allocation: one object at creation; no typed arrays or host resources.

## AX-REN-002 — `updateResolutionController`

- Signature: `(controller, frameP95Ms, gpuMs) => number`.
- Inputs: frame P95 finite `[0, 60000]`; GPU milliseconds either finite
  `[0, 60000]` or `NaN` when unavailable.
- Overload: either available signal `> targetMs`.
- Headroom: frame P95 and every available GPU signal `< targetMs * 0.8`.
- Transition: after the configured consecutive sample count and zero cooldown,
  scale changes by one step and clamps to its documented range.
- Hysteresis: neutral samples reset both streaks; overload resets headroom;
  headroom resets overload. Each change starts cooldown.
- Output: current finite scale `[minimumScale, maximumScale]`.
- Invalid input: throws `RangeError` without mutating controller.
- Side effects/allocations: mutates controller; no intentional allocation.
- Complexity: O(1).

## Approval gates

- Full boundary, state-transition, disjoint, availability, cleanup, and failure
  atomicity tests.
- Strict build and governance validation.
- Real WebGL query lifecycle without synchronous completion.
- Controller trace tests proving fast degradation, slow recovery, cooldown,
  clamping, missing-GPU fallback, and no response to isolated spikes.
- No production import until browser evidence passes.

## Approval result

All seven functions passed 87-test suite integration. The real WebGL2 harness
resolved eight elapsed queries asynchronously and destroyed its four-slot pool.
The controller completed 1,000,000 deterministic updates in 13.81 ms
(13.81 ns/update) locally. Registry 5.0.0 records isolated approval.
