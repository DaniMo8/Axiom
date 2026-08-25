# Authored Event runtime specifications

Status: APPROVED — scheduler/gate/effect/trace composition verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-017 — `createAuthoredEventRuntime`

Input is `[1,65536]` frozen unique event definitions containing stable ID, canonical
kind, due tick, AX-EVT-014 conditions and at most 4,096 typed lane effects, plus trace
capacity `[1,65536]`. Output owns AX-EVT-009 scheduling, immutable definitions and a
bounded causal receipt ring. Candidate failure destroys scheduler ownership.

## AX-EVT-018 — `serviceAuthoredEventRuntime`

Input is live runtime, non-negative tick, drain budget `[1,4096]`, frozen Data values,
active input/contact sets and frozen Data/spawn/scene/UI/event preparers. Due events
drain deterministically, conditions gate in order, and passed non-empty effects use
AX-EVT-016 two-phase execution. Output is frozen receipts `{eventId,tick,passed,
failedCondition,effectCount}`. An execution failure propagates after lane rollback.

## AX-EVT-019/020 — causal trace and teardown

Trace read returns an independent frozen oldest-to-newest bounded snapshot. Teardown
destroys scheduling and releases definitions/trace authenticly and idempotently.

## AX-APP-247 — `publishEventRuntimeTrace`

Input is a live Event editor and frozen receipt snapshot up to 4,096 rows. It projects
passed, gated and committed-effect totals into the existing live status using plain
text, plus keyboard buttons for each causal row. Selecting a row selects its stable
Event node and publishes a Game deep-link. It borrows receipts, executes nothing and
rejects mutable/oversized input.
