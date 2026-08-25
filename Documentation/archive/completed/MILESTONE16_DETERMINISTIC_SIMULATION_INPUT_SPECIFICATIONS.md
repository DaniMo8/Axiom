# Milestone 16 deterministic simulation and input specifications

Status: CLOCK INTEGRATED; INPUT FOUNDATION APPROVED AND ISOLATED  
Date: 2026-08-06

## AX-TIM-002 — `createFixedClock`

- Inputs: finite step seconds `(0,1]`, maximum frame seconds
  `[stepSeconds,10]`, integer maximum steps `[1,1000]`.
- Output: new `FixedClock`, uninitialized timestamp, zero accumulator.
- Failure: validates before allocation. Cold path, deterministic.

## AX-INP-001 — `createInputState`

- Inputs: integer action count `[1,256]`, axis count `[0,32]`.
- Output: fixed state with current/previous `Uint8Array` actions and
  `Float32Array` axes; tick begins at zero.
- Failure: validates before allocation. State is caller-owned.

## AX-INP-002 — `setInputAction`

- Inputs: live state, integer action index in range, boolean down state.
- Output: `void`; idempotently updates current state.
- Failure: rejects before mutation. No allocation.

## AX-INP-003 — `setInputAxis`

- Inputs: live state, integer axis index in range, finite value `[-1,1]`.
- Output: `void`; stores canonical zero when magnitude is below `1e-6`.
- Failure: rejects before mutation. No allocation.

## AX-INP-004 — `writeInputSnapshot`

- Inputs: live state and caller-owned `InputSnapshot` with exact matching fixed
  storage; integer tick `[0,Number.MAX_SAFE_INTEGER]` strictly greater than the
  last published tick.
- Output: `void`; writes down/pressed/released/axes and publishes the tick, then
  commits current actions as previous.
- Failure: full validation before any mutation. No allocation; deterministic.

## Production amendment

AX-APP-013 owns a 60 Hz clock (`1/60`, `0.25`, 8) and resets its timestamp on
start. AX-APP-017 advances animation/gameplay-affecting root motion only inside
emitted fixed ticks; rendering and interpolation diagnostics remain frame-rate
driven. Host input adapters will write semantic actions and axes but never call
game systems directly.

Acceptance: boundaries, atomic failures, action edges, axis canonicalization,
identical results across 30/60/144 Hz timestamp sequences, long-gap cap, zero
hot typed-array allocations, browser lifecycle, and existing frame/GPU budgets.
