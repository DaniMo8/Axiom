# Project task cancellation coordinator candidate contract

Request: `AX-REQ-20260825-TASKCAN01`

Status: contracted design candidate only. Nothing in this directory is production-importable, verified, approved, published or adopted.

## Responsibility

The coordinator turns a reviewed Project/task observation into at most one cancellation dispatch and an immutable normalized receipt. It does not schedule work, own producer state, infer outcomes from aggregate counts, retry tasks, undo authored changes or render UI. Closing or destroying it releases only coordinator references; it never cancels a task or destroys an adapter owner.

The Project coordinator constructs it from an engine-private, capability-pinned adapter registry. UI, agents, Project documents, commands and serialized input cannot register a function, callback or owner. Public command values contain frozen scalar fields and stable IDs only.

## Stable target tuple

Every target binds:

- Project ID and Project revision;
- stable task ID and task incarnation;
- producer ID, epoch, generation and authority revision;
- adapter capability contract ID and exact adapter version;
- observed task state and publication phase;
- related authoritative receipt ID when one exists.

Display name, row position, DOM identity, worker sequence alone, promise identity and raw owner handles are not target authority.

## Observation

`AXCANCELTARGET1` is a nominal adapter-produced scalar snapshot. State is `queued | running | cancel-requested | committing | succeeded | failed | cancelled | unknown | stale`. Publication is `not-started | pre-publication | publishing | published | not-applicable | unknown`. It carries exact cancellation availability, a safe disabled reason, requested effect, explicit non-effects/limitation codes and optional receipt ID.

Only queued/running work before publication may be cancellable. Cancel-requested has no second dispatch. Publishing/committing and terminal states are not cancellable. Unknown requires reconciliation. A stale observation requires refresh and cannot create a preview.

## Preview

`AXCANCELPREVIEW1` is nominal, bounded and non-mutating. It binds the complete target tuple, coordinator generation, observation digest, adapter capability/version, requested effect (`prevent-future-publication | stop-future-work`) and explicit non-effects such as `does-not-rollback-published-output`. Applicability is `ready | blocked | already-terminal | requires-reconcile`.

A ready preview has a single-use preview ID and exact review copy: cancellation is a request and succeeds only if the adapter still proves it is before its relevant publication boundary. Preview creation allocates no adapter call and does not change the task projection.

At most 1,024 live previews are retained per coordinator. Expiry, explicit discard and consumption leave bounded replay tombstones for the coordinator lifetime. Capacity exhaustion fails before publication.

## Dispatch

Dispatch accepts only a nominal ready preview owned by the same live coordinator. It atomically marks the preview consumed before any adapter call, then re-reads and validates the complete target tuple. A stale tuple returns an effect-free stale receipt. No automatic re-preview or retry occurs.

Exactly one pinned adapter call is permitted. Raw exceptions are mapped to bounded reason codes and never copied into diagnostics. Normalized outcomes are:

- `cancelled`: adapter proof establishes a terminal cancellation tombstone/settlement before prohibited publication;
- `cancel-requested`: adapter accepted a nonterminal asynchronous request;
- `not-cancelled`: adapter proves a distinct current terminal outcome;
- `stale`: the target changed before dispatch;
- `unknown`: false, void, owner closure, adapter exception after possible invocation or ambiguous observation cannot establish a terminal outcome.

`AXCANCELRECEIPT1` binds request/preview IDs and digest, before/after observations, adapter capability/version, normalized outcome, proof kind, safe reason code, limitations, related underlying receipt and whether reconciliation is required. A cancellation receipt is not an Undo receipt and never implies rollback.

## Reconciliation

`AXCANCELRECONCILE1` accepts a stable request ID and exact expected receipt/coordinator generation. It calls the registered adapter's read-only observation/lookup boundary only. It never invokes cancellation and never resurrects a consumed preview.

Reconciliation may resolve unknown/cancel-requested to cancelled, succeeded or failed only with an authoritative terminal proof. Ambiguous, stale, unavailable or contradictory evidence remains unknown/stale. Every reconciliation emits a new immutable receipt linked to the prior receipt; history is append-only.

## Initial adapters

- `AX-WRK-008`: true may normalize to cancelled because its contract installs a terminal publication tombstone. False remains unknown unless a separate exact task ledger proves another terminal state.
- `AX-WRK-015`: true may normalize to cancelled. False remains unknown; reconciliation uses the captured submission/task ledger, where ordered `AbortError` settlement proves cancelled, fulfillment proves succeeded and another rejection proves failed.
- `AX-APP-335`: prohibited. It is logical UI-token invalidation and cannot prove that import-manager commit or activation effects did not occur. Asset import requires a separately approved observation/cancel-receipt adapter.

## Bounds and evidence

The coordinator retains at most 4,096 request/receipt chains and 1,024 live previews; each chain has at most 64 reconciliation receipts. Scalar text, limitations and evidence lists are independently bounded. Generation exhaustion fails before mutation.

Required tests cover hostile/accessor input without getter execution, task-incarnation replay, stale-before-dispatch, duplicate dispatch, true/false/void/throw/owner-close adapters, before/after-publication races, ordered worker settlement, unknown reconciliation, bounded capacity, destruction neutrality, UI/agent parity, deterministic encoding and the explicit Asset-import blocker. Preview and local receipt/reconciliation normalization target 5 ms P95, subject to independent calibration.
