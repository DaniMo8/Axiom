# Resource ledger and production queue specifications

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## Purpose

Production is a generic reservation-and-completion workflow shared by unit
training, crafting, construction and research. This immutable foundation prevents
genre code from directly mutating resource values or inventing queue semantics.

## Shared records

All identities are lowercase 32-hex strings. Resource ledgers are frozen sorted
unique `{resourceId,amount}` arrays `[1,4,096]`, with safe integer amounts
`[0,2^53-1]`. Production definitions contain a durable ID, output asset ID, duration
`[1,2^32-1]` ticks and sorted unique positive resource costs `[1,256]`.

Queue states contain frozen sorted resource records and jobs `[0,65,535]`. Jobs are
exact `{id,definitionId,producerEntityId,outputAssetId,startTick,completeTick}` and
sort by complete tick then job ID. State revision is a safe non-negative integer.

## AX-ECO-001 — `enqueueProductionJob`

Input: canonical state, definition, producer entity ID, new job ID, start tick and
queue capacity `[1,65,535]`. Output: frozen `{accepted,diagnostic,state}` where
diagnostic is `queue-capacity`, `duplicate-job`, or `insufficient-resource`.
Contained rejection returns an independent state equal to input. Success reserves
all costs atomically, inserts the job canonically and increments revision once.
Completion-tick overflow throws before publication.

## AX-ECO-002 — `advanceProductionQueue`

Input: canonical state, current tick and completion budget `[1,65,535]`. Output:
frozen `{state,completions,deferredCount}`. It removes at most the budgeted jobs with
`completeTick <= tick`, emits frozen `{jobId,producerEntityId,outputAssetId}` receipts
in canonical queue order and increments revision once only when jobs complete.
Resources are not refunded on completion. Cancellation/refund is a separate future
transaction and must not be inferred.

Both functions reject malformed ownership, ordering, duplicates, numeric overflow
and invalid identities before work. Mutation: none. Complexity `O(R+C+Q log Q)` for
enqueue and `O(Q)` for advance. Compatibility: ES2022 only.

Tests cover exact reservation, insufficient atomicity, capacity/duplicates,
multi-resource costs, order ties, tick overflow, bounded completion/defer,
revision policy, maximum safe quantities, malformed/canonical input, determinism,
frozen independent ownership and input non-mutation.

## Verification evidence

`tests/resource-production-queue.test.ts` verifies multi-resource reservation,
canonical tie ordering, insufficient/duplicate/capacity containment, bounded
completion and deferral, quiet revisions, malformed ownership/order, tick overflow,
frozen independent state and input non-mutation.
