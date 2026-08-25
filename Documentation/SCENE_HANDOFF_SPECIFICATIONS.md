# scene-engine handoff specifications

Status: APPROVED AND PRODUCTION-INTEGRATED  
Version: 1.0.0  
Updated: 2026-08-07

## AX-APP-062 — `commitSceneEngineReplacement`

Purpose: validate a fully constructed replacement `SceneEngine` with one real
prepare-and-submit pass before releasing the active engine.

Signature:

`commitSceneEngineReplacement(source: SceneEngine, target: SceneEngine, time: number): SceneEngine`

Inputs:

- `source`: live, non-destroyed active owner. It may be running or stopped.
- `target`: distinct, stopped, non-destroyed replacement owner on the same canvas.
  Its decoded asset must be a distinct owner from `source.asset`.
- `time`: finite first-frame timestamp in milliseconds, range `0..Number.MAX_VALUE`.

Output: `target` by identity after successful publication. The returned engine is
running exactly when `source` was running on entry.

Ownership and mutation:

- The function temporarily stops a running source before target validation.
- Success destroys `source` exactly once and leaves `target` live.
- Validation or first-frame failure destroys `target`, leaves `source` live, and
  restores its entry running state before rethrowing the original error.
- The function retains no references and allocates no engine-owned buffers.
- Shared decoded-asset identity is rejected before either engine is mutated,
  because decoded images have exclusive close ownership.

Errors and failure atomicity:

- `TypeError`: aliased engines, canvas mismatch, or shared asset identity.
- `RangeError`: invalid `time`.
- `Error`: destroyed source/target, running target, lost target context, or target
  preparation/submission failure.
- Preconditions fail before mutation. A validation failure restores the source's
  scheduling state; cleanup failure is surfaced as an `AggregateError` containing
  the original failure and cleanup/restart failures.

Complexity: one target preparation and submission, `O(nodes + instances + draws)`;
engine close is `O(resources)`. Not a steady-state function.

Compatibility: TypeScript/ES2022, WebGL2, `AggregateError`, and browser animation
frame scheduling already required by `SceneEngine`.

Required evidence:

- real source and target engines on one mocked WebGL2 canvas;
- success from running and stopped sources;
- preparation/submission failure rollback and exact target cleanup;
- invalid time, alias, shared asset, canvas, running target, destroyed owner, and
  context-loss rejection before mutation;
- pagehide and post-commit context-loss application review;
- full governance, type, standalone, and browser gates.

## Explicit non-claims

AX-APP-062 does not provide low-memory source reconstruction. Canonical rollback
token bytes, schema migration, and application-wide global-flag transactions remain
H28-C candidates and cannot be inferred from this contract.
