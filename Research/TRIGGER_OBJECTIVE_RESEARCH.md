# trigger, objective, and causal-debugger research

Status: RESEARCH — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## Dependency and source comparison

This milestone consumes committed M24 game-data change records and never polls
mutable editor objects. Godot signals demonstrate decoupled notification and its
deferred unique group calls demonstrate explicit coalescing; Axiom rejects
arbitrary method dispatch and runtime strings. Unreal StateTree performs selection
on demand from event/tick/completion transitions and exposes transition debugging;
Axiom adopts sparse event wakeups and causal evidence while separating general
game rules from AI execution.

- <https://docs.godotengine.org/en/stable/getting_started/step_by_step/signals.html>
- <https://docs.godotengine.org/en/stable/classes/class_scenetree.html>
- <https://dev.epicgames.com/documentation/en-us/unreal-engine/overview-of-state-tree-in-unreal-engine>
- <https://dev.epicgames.com/documentation/en-us/unreal-engine/statetree-debugger-quick-start-guide>

## Authoring and runtime model

A trigger contains a durable ID, enabled scope, pure condition root, ordered
effects, rearm policy, cooldown ticks, and execution ceiling. Conditions form a
validated typed DAG. Effects are closed data records: stat/flag/inventory changes,
typed events, trigger activation, objective transitions, scene-handoff intent, or
ending intent. Arbitrary JavaScript is forbidden.

Instantaneous trigger dependencies must be acyclic. Delayed edges read the prior
committed tick and may form cycles. Compilation reports an exact cycle path.

Runtime compiles sorted read-sets and reverse dependency spans. A committed M24
change enqueues each dependant once. Evaluation reads a frozen snapshot and stages
effects; it never recursively invokes triggers. A whole wave commits atomically,
then another wave may begin. Explicit wave/evaluation/effect ceilings fail the
entire cascade rather than publishing partial state. Ordering is wave FIFO,
trigger durable ID, then effect index.

Objectives use `hidden`, `active`, `succeeded`, and `failed` states. Ending and
scene-change effects publish intent records; M28 later chooses one deterministically
and commits global state only after target validation and preload.

## Bounded causal trace

Records store tick, wave, trigger ID, condition summary, changed-key/effect spans,
outcome, and parent sequence. A bounded side arena owns payloads. Overflow records
an explicit loss count and never affects authoritative results.

## Novel hypotheses and rejection gates

### H25-A — exact sparse wakeup

Against full polling, reverse-indexed wakeup must make a million-rule/100-change
workload at least 100x faster, have no false negatives, use at most 24 bytes/read
edge, and remain within 1.5x when every key changes.

### H25-B — atomic page-fork cascade

Stage a cascade in an M24 page fork. Adopt only if injected failure at every effect
rolls back exactly, 10,000-effect commit remains under 2 ms on the reference
desktop, and memory is below twice the changed-page bytes.

### H25-C — causal-tree-aware ring eviction

Prefer complete old causal trees. Adopt only below 16 bookkeeping bytes/record and
only if every retained missing parent has an explicit truncation marker.

### H25-D — condition subgraph interning

Intern identical canonical condition bytes only if a duplicate-heavy million-rule
corpus saves at least 30% memory, compile time stays within 1.5x, and byte equality
guards digest collisions.

## Required experiments

1. Sparse/broad/full-change million-rule wakeup against exact polling.
2. Random DAG oracle plus cycles, delayed cycles, depth/fan-out, hostile types, and
   durable-ID reorder metamorphism.
3. Cascade failure injection at every stage and ceiling boundary.
4. Trace wrap, tree eviction, truncation, and byte-ledger verification.
5. Identical full-state hashes across 30/60/144 Hz presentation schedules.

No production API is approved. M24 transaction semantics must be specified first.
