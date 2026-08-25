# trigger, objective, and causal-debugger specifications

Status: COMPLETE — CORE, PROJECT PERSISTENCE, COORDINATOR AND UI PRODUCTION-INTEGRATED  
Version: 1.3.0  
Updated: 2026-08-07

Research: `../Research/TRIGGER_OBJECTIVE_RESEARCH.md`,
`../Research/TRIGGER_EXPERIMENT_RESULTS.md`, and
`../Research/TRIGGER_BROWSER_RESULTS_2026-08-07.md`.

## Shared limits and representation

Trigger and data-key identities are dense runtime integers compiled from durable
authoring IDs before this layer. A program contains `[1,1,000,000]` triggers,
`[1,65,535]` data keys, at most 32 distinct read keys per trigger, and at most
16,000,000 total read edges. All public authoring records are frozen, dense,
data-only arrays/objects with no symbols, accessors, aliases, holes, or additional
properties. Trigger durable IDs are lowercase 32-hex strings.

The reverse index owns `Uint32` offsets/readers. Candidate collection uses a
preallocated generation-mark array and output buffer; it never allocates on the
warm path. Candidate order is ascending canonical trigger rank regardless of
changed-key order or duplication. A full resync enumerates all ranks directly.

Condition interning is explicitly rejected by H25-D. Compilation owns each
condition record once per trigger; digest equality is never semantic identity.

## AX-TRG-001 — `createTriggerProgram`

Input: frozen dense trigger definitions and data-key count `[1,65535]`. Each exact
definition is `{id,readKeys,instantDependencies}` where `readKeys` is a frozen dense
ascending unique array of integers in `[0,keyCount-1]`, and dependencies is a frozen
dense array of exact `{triggerId,delayed}` records. Output: unique frozen program
owner containing ID-sorted trigger ranks, a reverse read index, canonical
instantaneous topological order, delayed edges retained separately, preallocated
candidate scratch, exact byte ledger, and generation counter. Definitions may be
supplied in any order; dependency order is semantically irrelevant. Duplicate IDs,
duplicate reads/edges, self-instant edges, unknown identities, instantaneous cycles,
malformed Unicode/descriptors, limits, or allocation overflow reject before owner
publication. A cycle error contains the exact canonical durable-ID path.

## AX-TRG-002 — `collectTriggerCandidates`

Input: live program, frozen dense changed-key array or the literal `"resync"`, and
caller-owned `Uint32Array` whose length is at least trigger count. Output: candidate
count. Writes ascending canonical trigger ranks into the prefix; untouched suffix
is unspecified. Duplicate/unsorted changed keys are accepted and deduplicated,
unknown keys reject before output mutation. Generation wrap clears the mark array
before reuse. Warm success performs no object, array, Map, Set, string, or typed-array
allocation. Complexity is `O(changed read edges + candidates log candidates)` for
sparse input and `O(trigger count)` for resync.

## AX-TRG-015 — `collectTriggerCandidatesByKeyBuffer`

Input: live program, caller-owned `Uint16Array`, valid prefix count, and
caller-owned `Uint32Array` output sized to trigger count. Output: candidate count.
Semantics equal AX-TRG-002 for the key-buffer prefix, including duplicate
suppression, prevalidation, canonical rank order, and generation wrap. It creates
no subarray/view or other allocation and exists for cascade-to-cascade handoff.

## AX-TRG-003 — `readTriggerProgramSnapshot`

Input: live program. Output: deeply frozen independent canonical definitions,
instantaneous order, counts, and exact owned byte length. Cold editor/debug path;
no private typed array escapes.

## AX-TRG-004 — `destroyTriggerProgram`

Input: authentic program. Output: void. Idempotently releases definitions, reverse
indices, order, delayed edges, and scratch; foreign owners reject.

## AX-TRG-005 — `createCausalTrace`

Input: record capacity `[1,1,000,000]` and UTF-8 side-arena capacity
`[0,64 MiB]`. Output: frozen trace owner with exactly 12 bookkeeping bytes per
record (`sequence`, signed parent sequence, trigger/flags), bounded payload arena,
whole-tree FIFO metadata, loss/truncation counters, and generation. Allocation
failure publishes nothing.

## AX-TRG-006 — `appendCausalTraceTree`

Input: live trace and frozen dense root-first records `{sequence,parentSequence,
triggerRank,flags,payload}`. Output: frozen append receipt. Sequences are integers
`[0,2^31-1]`; root parent is `-1`, every other parent precedes it in the
same tree, caller flags are uint7 `[0,127]` (bit 7 is reserved for truncation),
and payload is NFC Unicode at most 4096 UTF-8 bytes.
Owns all bytes before publication. Evicts complete oldest trees until the new tree
fits. An oversized tree retains a root-first prefix and marks its final record
truncated. Arena exhaustion follows the same whole-tree policy. Failure preserves
all trace authority.

## AX-TRG-007 — `readCausalTraceSnapshot`

Input: live trace. Output: deeply frozen independent records in causal/FIFO order,
payload strings, loss/truncation counters, generation, and exact byte ledger.
Every missing parent is explained by a root or truncation flag.

## AX-TRG-008 — `destroyCausalTrace`

Input: authentic trace. Output: void. Idempotently releases record, arena, and
tree-span ownership; foreign owners reject.

## Remaining runtime tranche

AX-TRG-001–008 now pass hostile compilation, randomized oracle, trace eviction,
Chromium, and lifecycle gates. The following tranche is therefore specified.

## Runtime condition/effect model

Each trigger owns a frozen topologically ordered condition-node array and a root
index. Nodes are exact closed records: numeric comparison (`eq | ne | lt | le | gt |
ge`), objective-state equality, current/prior-tick trigger outcome, `all`, `any`, or
`not`. Composite inputs reference only earlier nodes; arbitrary callbacks and
recursive evaluation are forbidden. Every numeric/trigger read must exactly equal
the AX-TRG-001 declared read/dependency sets.

Effects are exact closed records: numeric `set | add`, objective transition, typed
numeric event, scene intent, or ending intent. Objective states are `hidden | active
| succeeded | failed`; succeeded/failed are terminal unless an explicit reset effect
is present. Scene/ending intent IDs are durable 128-bit IDs. Effects execute in
canonical trigger-rank/effect-index order.

### AX-TRG-009 — `createTriggerRuntime`

Input: live trigger program; frozen exact rules with IDs matching every program rank;
frozen objective definitions; maximum waves `[1,256]`, evaluations `[1,1,000,000]`,
effects `[1,10,000,000]`, intents `[0,65,535]`, and trace owner. Output: unique
frozen runtime owning preallocated condition, overlay, candidate, objective,
cooldown/rearm, prior/current outcome, intent, and change scratch. It snapshots the
program and does not close it. Cross-read mismatch, malformed DAG, terminal-state
violation, nonfinite values, unknown identities, or capacity rejects before
publication.

### AX-TRG-010 — `executeTriggerCascade`

Input: live runtime, live M24 store, one live owner handle, frozen changed numeric
keys or `"resync"`, and tick `[0,2^53-1]`. Output: frozen cascade receipt containing
wave/evaluation/effect counts, committed M24 generation, objective generation, and
intent count. Evaluates immutable snapshots into a preallocated numeric overlay;
each wave is FIFO and canonical rank order. Numeric effects feed the next sparse
wakeup wave. Delayed trigger reads consume only prior-tick outcomes. All ceilings,
arithmetic, objective transitions, store handles, and intent capacity validate
before one M24 transaction publishes final numeric values, followed only by
nonthrowing typed objective/intent copies. Any failure aborts M24 and preserves all
runtime/store authority. Repeated tick rejects.

### AX-TRG-011 — `readTriggerRuntimeSnapshot`

Input: live runtime. Output: deeply frozen independent objective states, trigger
armed/cooldown/prior outcomes, pending intents, counters, generations, and byte
ledger. Cold debugger/editor path.

### AX-TRG-012 — `drainTriggerIntents`

Input: live runtime. Output: frozen independent canonical scene/ending/event intents
and generation. Clears the bounded pending queue only after the copy succeeds;
failure preserves it. Scene flow chooses among intents later and never runs inside
the cascade transaction.

### AX-TRG-013 — `resetTriggerRuntime`

Input: live runtime and `objectives | triggers | all`. Output: void. Clears selected
typed authority, pending intents, and prior outcomes at an explicit editor/New-game
boundary; rejects while executing and increments generation exactly once.

### AX-TRG-014 — `destroyTriggerRuntime`

Input: authentic runtime. Output: void. Idempotently releases all snapshots and
typed scratch without closing the program, store, schema, or trace; foreign owners
reject.

### AX-TRG-016 — `forkTriggerRuntime`

Input: live idle runtime. Output: independent runtime with identical objectives,
rearm/cooldown/prior outcomes, delayed wakeups, pending intents, tick and generation,
but fresh scratch and no causal-trace alias. Program/rule definitions are rebuilt as
owned immutable data. Used for isolated Play; failure preserves the source.

### AX-TRG-017 — `encodeTriggerRuntimeState`

Input: live idle runtime. Output: canonical UTF-8 AXTRG1 bytes containing objective
states, fired/cooldown/prior/delayed trigger authority, pending intents, last tick,
and generation keyed by durable program/objective IDs. Scratch, trace, and counters
are excluded. Output is bounded to 4 MiB and independently owned.

### AX-TRG-018 — `restoreTriggerRuntimeState`

Input: live pristine runtime and canonical AXTRG1 bytes. Output: frozen restore
report with restored counts, last tick, and generation. Requires exact trigger/objective identity sets and valid state/range/terminal
fields; validates into candidate arrays and publishes once. Failure preserves every
runtime byte. Used only after project Open or coordinator construction.

### AX-PRJ-051 — `commitWorkspaceTriggerState`

Input: live workspace, canonical AXTRG1 bytes `[1,4 MiB]`, stable UUIDv7 gameplay
entry ID, and distinct UUIDv7 command ID. Output: checkpoint receipt or null. Owns
the parsed canonical document directly in the `axiom.trigger-state` gameplay entry,
commits through the bounded journal/checkpoint path, and replaces by stable identity.
Failure preserves project/blob/session authority.

### AX-PRJ-052 — `copyWorkspaceTriggerState`

Input: live workspace. Output: null or frozen `{entryId,bytes}` independent canonical
AXTRG1 copy. Rejects ambiguity, malformed payload, or size excess without mutation.

### AX-APP-085 — `initializeTriggerObjectiveUi`

Input: document, live game-data coordinator runtime adapter, and trigger runtime.
Output: frozen accessible UI owner showing objectives, pending scene/end intents,
and bounded causal explanations. UI actions only drain/reset through approved APIs.

### AX-APP-086 — `destroyTriggerObjectiveUi`

Input: authentic UI owner. Output: void. Idempotently removes listeners and all
runtime/DOM references; foreign owners reject.

### AX-APP-087 — `executeGameDataCoordinatorTriggers`

Input: live game-data coordinator, live trigger runtime compiled for the default
four-stat schema, frozen changed stat-name array, and authoritative tick. Output:
AX-TRG-010 receipt. Maps names to immutable dense keys and executes against the
currently active Edit/Play authority without exposing its store or owner handle.

### AX-APP-088 — `setGameDataUiChangePublisher`

Input: live idle Stats UI and synchronous `(stat,canonicalValue)=>void` publisher or
null. Output: void. Publishes only after a stat transaction succeeds; listener
errors are contained and reported as trigger failures without reverting the already
committed stat. Replacement/removal is atomic and teardown clears the callback.

### AX-APP-089 — `createGameTriggerCoordinator`

Input: live game-data coordinator and live project workspace. Output: frozen owner containing the approved
default objective/trigger program, restored AXTRG1 authoring authority when present,
4,096-record causal trace, bounded intents, and tick counter. Critical Health (`health <= 25`) publishes an
event; Defeated (`health == 0`) fails the Survive objective and publishes an ending
intent. Candidate construction is failure-complete.

### AX-APP-090 — `setGameTriggerCoordinatorMode`

Input: live coordinator and `edit | play | paused`. Output: resulting mode. Entering
Play forks AX-TRG-016; Pause retains it; Edit destroys it. Authoring outcomes and
objectives never receive Play mutations.

### AX-APP-091 — `publishGameTriggerStatChange`

Input: live coordinator and canonical stat name/value. Output: cascade receipt.
Advances one safe tick and delegates through AX-APP-087. Failure preserves trigger
authority while the caller's already committed stat remains authoritative.

### AX-APP-092 — `readGameTriggerCoordinatorSnapshot`

Input: live coordinator. Output: frozen independent active runtime snapshot plus
mode and authoring causal snapshot. Debug/editor path.

### AX-APP-093 — `resetGameTriggerCoordinatorProject`

Input: live coordinator and live replacement workspace. Output: void. Candidate-first replacement of authoring
runtime/trace after New/Open; destroys any Play fork and restores AXTRG1 authority or Edit defaults.

### AX-APP-094 — `destroyGameTriggerCoordinator`

Input: authentic owner. Output: void. Idempotently releases Play, authoring, and
trace ownership without closing the game-data coordinator; foreign owners reject.

### AX-APP-095 — `drainGameTriggerCoordinatorIntents`

Input: live coordinator. Output: AX-TRG-012 result from the active Edit/Play runtime.
No runtime facade escapes.

### AX-APP-096 — `resetGameTriggerCoordinatorActive`

Input: live coordinator and AX-TRG-013 target. Output: void. Resets only the active
Edit/Play authority and leaves the isolated peer unchanged.

### AX-APP-097 — `refreshTriggerObjectiveUi`

Input: live UI owner. Output: void. Copies one independent coordinator snapshot to
the objective, intent, mode, and causal-summary controls after stat/mode/project
changes. No runtime authority escapes.

### AX-APP-098 — `persistGameTriggerCoordinator`

Input: live Edit-mode coordinator and timestamp `[0,2^48-1]`. Output: checkpoint
receipt or null. Encodes only authoring authority with AX-TRG-017, allocates stable
gameplay-entry/command UUIDv7 identities, and commits through AX-PRJ-051. Play and
Paused authority reject and can never leak into project saves.
