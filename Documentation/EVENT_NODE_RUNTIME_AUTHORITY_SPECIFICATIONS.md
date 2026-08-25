# Event node runtime authority specifications

Status: APPROVED — canonical keyed authority and lowering verified  
Updated: 2026-08-14

## AX-EVT-047 — `compileEventNodeRuntimeAuthority`

Accepts a frozen, strictly node-ID-sorted array of zero to 4096 records. Each
record owns a safe non-negative due tick, compiled conditions and at most 4096
immutable typed effects. Returns an immutable canonical authority candidate.

## AX-EVT-048 — `lowerEventNodeRuntimeAuthority`

Accepts frozen authored nodes and a canonical authority that exactly covers each
stable node ID. Returns frozen ordinary runtime definitions. Missing, extra or
duplicate authority is rejected before Play ownership changes.

## AX-PRJ-097/098 — canonical project codec

The keyed authority is encoded in the bounded `AXEVENTRUNTIME1` envelope. Decode
deep-freezes untrusted values and recompiles every record before publication.

## AX-PRJ-099/100 — Project workspace authority

The workspace journals runtime-authority replacement with stable entry identity,
hash-linked forward/inverse commands and checkpoint-first publication. Copies and
reopened projects independently decode and recompile the canonical authority.

## AX-EVT-049–053 — Authored Event Play owner

Play lowers the exact authored-node/runtime-record pair into an isolated runtime,
owns the event-chain lane, and accepts generation-fenced snapshots from truthful
Data, semantic-input and physics-contact publishers. Each service call uses only
the last complete snapshot and the ordinary reversible typed effect preparers.
Teardown releases the scheduler and every retained condition/preparer reference.

## Selected-node authoring workflow

Selecting an Event node binds its stable ID to the Structured runtime rows panel.
Authors choose a condition source, key/operator/value, due tick, effect lane/type
and typed target/key/value, then choose **Validate runtime rows**. Validation lowers
area, asset and time conveniences to primitive conditions before replacing the
candidate. Save journals the complete keyed authority; Open/New atomically rebind
the rows to the current authored nodes. Play requires exact node coverage, publishes
the current condition snapshot, services due events and exposes the resulting trace
through the ordinary Event status surface.

## Live sources and action adapters

While Play is active, the application republishes a complete condition snapshot at
a bounded cadence. The snapshot is built from the current equipment inventory,
animation availability, AI coordinator state, Scene Flow identity, physics contact
count and scene/game/real clocks. Publication is generation-fenced; a stale writer
cannot replace a newer snapshot. Due events are serviced after each successful
publication and non-empty receipts update the visible Event trace.

VFX, AI-command, checkpoint and cinematic effects commit to an owned reversible
intent authority. “Checkpoint” here deliberately means a rollback-safe request;
durable project checkpoint I/O remains outside the synchronous effect transaction.
The routed action boundary preserves the Objective authority while dispatching the
other action types to that intent owner. Spawn-lane despawn captures the exact
selected subtree before commit and recreates it on rollback. Play teardown clears
the publisher timer, scheduler, action intents and all retained source snapshots.
