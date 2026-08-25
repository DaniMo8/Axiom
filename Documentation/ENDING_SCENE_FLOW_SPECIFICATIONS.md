# ending and scene-flow function specifications

Status: specified, not approved  
Date: 2026-08-08

No function below may enter production until its isolated evidence is recorded as
APPROVED in `APPROVED_FUNCTIONS.md`.

## Types and invariants

`GameFlowIntent` is a frozen data record with kind `event | scene | ending`, a
lowercase 32-hex ID, and signed safe-integer value. `GameFlowDecision` is a frozen
record containing action `dismiss | continue | scene`, expected non-negative safe
generation, optional canonical UUID target, and `[0,1024]` distinct frozen boolean
flag deltas. Text labels contain `[1,256]` Unicode scalar values and no control characters.

The owner has immutable capacity `[1,4096]`, bounded queue columns, one active ending,
a monotonically increasing safe generation, an exact owned-byte ledger, and authentic
idempotent teardown. Snapshot objects are independent and deeply frozen.

## Closed API

- AX-FLW-007 `createGameFlowInbox(capacity)`
  - Input: integer capacity `[1,4096]`.
  - Output: unique frozen inbox owner with zero queued/active records.
  - Complexity/allocation: O(capacity) construction; no callback ownership.

- AX-FLW-008 `stageGameFlowIntents(owner, intents)`
  - Input: live inbox and dense frozen intent array length `[0,remaining]`.
  - Output: new queued count `[0,capacity]`.
  - Mutation: validates and copies the complete batch before publishing; duplicate
    IDs against queued/active/batch records reject atomically.
  - Complexity: O(queue + batch); cold intent boundary may allocate owned strings.

- AX-FLW-009 `activateNextGameFlowIntent(owner)`
  - Input: live inbox with no active blocking intent.
  - Output: frozen active intent or null. Event intents are returned and consumed;
    scene/ending intents become active and block further activation.
  - Complexity: O(queue) bounded shift, no caller alias retained.

- AX-FLW-010 `decideGameFlowIntent(owner, decision)`
  - Input: live owner with active scene/ending and a fully valid frozen decision.
    `dismiss` is allowed only for endings; `continue` has no target; `scene` requires
    a canonical UUID. Expected generation must equal owner generation.
  - Output: frozen independent receipt containing active intent, action, expected
    generation, target scene, and lexicographically sorted independent flag delta.
  - Mutation: active intent is consumed only after the receipt is complete.

- AX-FLW-011 `readGameFlowInboxSnapshot(owner)`
  - Output: deeply frozen active/queued records, generation, capacity, count and
    explicit owned bytes. Does not mutate authority.

- AX-FLW-012 `resetGameFlowInbox(owner)`
  - Output: void. Clears queued/active records and increments generation once;
    exhausted generation rejects unchanged.

- AX-FLW-013 `destroyGameFlowInbox(owner)`
  - Output: void. Authentic idempotent release; foreign owners reject.

## Required tests

Canonical event/ending/scene order; duplicate and capacity atomicity; decision matrix;
stale/repeated decision; sorted flag deltas; control-character/UUID/numeric limits;
snapshot independence; reset/exhaustion; close/foreign behavior; randomized oracle;
maximum queue memory/time; and browser UI focus/inert/Escape/continue behavior.

## Accessible production adapter

- AX-APP-115 `initializeGameFlowUi(root, inbox, routes, publishDecision)`
  - Inputs: `Document`, live inbox, live immutable route catalog, and an async receipt
    publisher called only after a valid user decision. Required native elements are one labelled `dialog`, title,
    message, Continue and Dismiss buttons, and polite atomic status output.
  - Output: frozen UI owner. Listeners publish last; missing elements reject without
    listeners. The adapter retains no scene engine or global flag authority.
- AX-APP-116 `refreshGameFlowUi(ui)`
  - Activates ordered events until one scene/ending blocks or the queue empties.
    Resolved endings and scenes open the native modal dialog; an unknown route remains
    visibly blocked and never guesses a target. Repeated refresh is idempotent.
- AX-APP-117 `destroyGameFlowUi(ui)`
  - Removes listeners, invalidates pending async completions, closes an open dialog,
    releases DOM/inbox/callback references, and is idempotent. Foreign owners reject.

Continue consumes an ending using `continue`; Dismiss uses `dismiss`. Controls disable
while the publisher is pending. Publisher rejection leaves a useful status and does
not resurrect the already consumed decision; the receipt is suitable for a caller-
owned transactional scene-flow commit or retry journal. Browser approval requires
focus inside the native modal, inert background, Escape/Dismiss, Continue, 320 px
layout, zero console errors, and complete teardown.

## Authored route catalog

`GameFlowRouteDefinition` is a deeply frozen record containing unique 32-hex
`intentId`, kind `scene | ending`, title `[1,128]`, message `[1,1024]`, optional UUIDv7
target scene, `[0,1024]` distinct boolean flag deltas, and `allowDismiss`. Control
characters reject. Scene routes require a target and cannot dismiss; ending routes
may target a next scene or continue in place.

- AX-FLW-014 `createGameFlowRouteCatalog(definitions)` validates/copies a dense
  frozen array `[1,4096]`, sorts exact identity indexes, and owns an exact modeled
  byte ledger. No project or DOM alias is retained.
- AX-FLW-015 `resolveGameFlowRoute(catalog, intent)` returns a deeply frozen
  independent authored route or null. An ID with the wrong intent kind rejects.
- AX-FLW-016 `readGameFlowRouteCatalogSnapshot(catalog)` returns all definitions in
  durable-ID order with count, bytes, and generation zero.
- AX-FLW-017 `destroyGameFlowRouteCatalog(catalog)` authentically and idempotently
  releases all strings/records/indexes; foreign catalogs reject.

Required evidence: duplicate/malformed/control/UUID/frozen/flag limits, wrong-kind
rejection, unknown null, input mutation isolation, order invariance, maximum catalog,
snapshot independence, exact close, browser timing, and UI adoption.

## Same-scene global flag commit

- AX-FLW-018 `commitSceneFlowFlags(state, expectedGeneration, flags)`
  - Inputs: live SceneFlowState, non-negative safe expected generation exactly equal
    to the current token, and frozen rollback flags under AX-FLW-001 limits.
  - Output: frozen `{rollbackToken,currentToken}`. `currentToken` retains the current
    scene ID, increments generation exactly once, and owns canonical copied flags.
  - Mutation: candidate-first single publication; stale, exhausted, malformed, or
    duplicate flags preserve the prior token exactly.
  - Complexity: O(flags log flags) cold decision boundary; no SceneEngine mutation,
    callbacks, loading, or GPU ownership.

Required tests: empty/reordered flags, prior-token independence, stale/exhaustion,
malformed/duplicate input, close/foreign behavior through the parent owner, and
production ending receipt integration.
