# Event-chain effect lane specifications

Status: APPROVED — reversible child scheduling verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-025 — `prepareEventChainEffectLane`

Input is a live AX-EVT-009 scheduler and `[1,4096]` frozen `event.schedule` commands
containing stable child event ID, canonical kind and non-negative safe due tick.
Prepare validates without scheduling. Commit schedules in command order. Rollback
cancels committed children in reverse and closes idempotently. Scheduler uniqueness
and capacity remain authoritative. This is the generic target for chained events,
retry rescheduling and dead-letter routing.
