# atomic scene-flow state specifications

Status: APPROVED AND PRODUCTION-INTEGRATED  
Version: 1.0.0  
Updated: 2026-08-07

Dependencies: AX-FLW-001–003 and AX-APP-062.

## AX-FLW-004 — `createSceneFlowState`

Signature: `(sceneId: string, generation: number,
flags: readonly SceneRollbackFlag[]) => SceneFlowState`.

Creates an opaque frozen owner around an independently owned canonical rollback token.
Inputs and ranges equal AX-FLW-001. Output identity is unique and live. Complexity is
`O(flags log flags)`; this is cold lifecycle work.

## AX-FLW-005 — `readSceneFlowState`

Signature: `(state: SceneFlowState) => SceneRollbackTokenV2`.

Returns the current deeply frozen token by identity. The token is immutable and may be
encoded before an asynchronous preload. Rejects foreign or closed owners. `O(1)`, no
allocation.

## AX-FLW-006 — `destroySceneFlowState`

Signature: `(state: SceneFlowState) => void`.

Closes a live owner, drops its token reference, and is idempotent. Foreign facades are
rejected. Closed reads/commits fail. `O(1)`, no host resources.

## AX-APP-063 — `commitSceneFlowEngineReplacement`

Signature: `(state: SceneFlowState, expectedGeneration: number,
targetSceneId: string, targetFlags: readonly SceneRollbackFlag[], source: SceneEngine,
target: SceneEngine, time: number) => SceneFlowCommit`.

`SceneFlowCommit` is frozen and contains `engine`, `rollbackToken`, and
`currentToken`. The rollback token is the exact pre-commit token by identity;
`currentToken.generation` is exactly `expectedGeneration + 1`.

The operation validates the live state, generation fence, non-exhaustion, target token,
and all AX-APP-062 preconditions before mutation. It then performs the target's first
prepare/submit and engine ownership transfer. Only after AX-APP-062 succeeds does one
non-throwing reference assignment publish scene/global state. Any target failure leaves
the state token byte-for-byte/identity unchanged and AX-APP-062 restores the source.

Errors: `TypeError` for malformed inputs/foreign state; `RangeError` for generation or
token ranges; `Error` for closed/stale/exhausted state or engine handoff failure.
Complexity is AX-FLW-001 plus AX-APP-062. No cryptographic work occurs in the publication
window: callers encode `readSceneFlowState(state)` before asynchronous target preload.

## Required evidence

- real running/stopped engine success with exact prior/current tokens;
- first-frame failure leaves token identity, flags, generation, and source scheduling;
- stale and exhausted generations fail before engine mutation;
- malformed flags/scene IDs and foreign/closed states;
- two competing commits: exactly one matching generation can publish;
- pagehide closes both current engine and flow owner;
- context loss before commit rejects; loss after commit uses existing recovery;
- application asset replacement, full core, standalone, and Chromium gates.
