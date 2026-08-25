# Engine charter

Status: Approved governance document  
Version: 1.1.0  
Date: 2026-08-02

## Mission

Build a small, understandable, portable 3D engine whose observable behavior is
defined before it is integrated. Optimize measured bottlenecks while keeping
memory lifetime, failure behavior, and compatibility explicit.

## Interpretation of “from scratch”

The engine may call standardized host facilities supplied by the browser or
ECMAScript runtime, including WebGL, Canvas, DOM events, typed arrays,
`requestAnimationFrame`, workers, and timing APIs. It may not use third-party
runtime packages, copied library code, hosted scripts, or framework-generated
engine code. TypeScript's compiler is a build tool and is not shipped with the
engine.

## Documentation gate

Every callable engine function has a unique ID. Its lifecycle is:

`PROPOSED -> SPECIFIED -> IMPLEMENTED -> VERIFIED -> APPROVED -> DEPRECATED`

- `PROPOSED`: motivation exists; signature can change freely.
- `SPECIFIED`: inputs, outputs, units, ranges, side effects, errors, complexity,
  allocation behavior, compatibility, dependencies, and tests are recorded.
- `IMPLEMENTED`: code exists but cannot be called by production orchestration.
- `VERIFIED`: required automated tests and reviews pass.
- `APPROVED`: production orchestration may call it.
- `DEPRECATED`: retained temporarily; new production calls are prohibited.

The main loop may directly or transitively use only APPROVED functions. Host
callbacks and constructors are documented entry points even when JavaScript
syntax does not use the `function` keyword.

Exported functions in modules explicitly classified as non-production tested
foundations may be recorded as IMPLEMENTED or VERIFIED so isolated tests can
import them. Production reachability and application imports remain restricted
to APPROVED functions. This exception enables the documented lifecycle without
weakening the main-loop gate.

Private named helpers are documented in `INTERNAL_FUNCTION_CONTRACTS.md` and
cannot be imported as reusable APIs. Inline callbacks that do not escape their
owning approved function are documented and verified as clauses of that owner.

## Change control

- A contract-compatible correction increments the patch version and reruns all
  dependent verification.
- A new optional behavior increments the minor version.
- A signature, range, units, mutation, failure, or semantic change increments
  the major version.
- Approval evidence is tied to a source revision. Modified code returns to
  IMPLEMENTED until its required checks pass again.

## Performance doctrine

- Measure frame time distributions, not only average frames per second.
- Separate simulation, render preparation, submission, and presentation costs.
- Avoid garbage production in hot paths. Reuse caller-owned typed arrays.
- Prefer contiguous, iteration-oriented data layouts for frequently processed
  state; do not impose an ECS where access patterns do not justify one.
- Cache static GPU state. Batch only when batching lowers measured total cost.
- Never perform synchronous GPU readback or capability queries in the frame
  loop.
- Maintain CPU heap and estimated GPU-memory ledgers with explicit budgets.
- Adapt resolution or optional work to sustained measurements with hysteresis,
  not to a single slow frame.

## Compatibility doctrine

WebGL 2 is the baseline renderer. Current desktop and mobile browsers are the
target. Capabilities are discovered once at initialization and represented as
immutable engine data. Optional features must have a documented fallback.
Context loss is a normal lifecycle event: simulation state survives it and GPU
resources are reconstructible.

WebGL 1 is a future restricted backend, not an implicit fallback. Silent use of
a software renderer is forbidden for performance-sensitive modes; a reduced
quality retry may be offered explicitly.
