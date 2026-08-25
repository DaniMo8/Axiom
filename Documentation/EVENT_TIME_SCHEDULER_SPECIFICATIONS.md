# Event time scheduler specifications

Status: APPROVED — deterministic bounded staging verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-009–013

`createEventTimeScheduler()` owns up to 65,536 pending commands. AX-EVT-010 accepts a
unique stable 32-hex event ID, canonical dotted kind and non-negative safe due tick;
duplicate/full/malformed staging rejects before mutation. AX-EVT-011 cancels by stable
ID and reports whether present. AX-EVT-012 accepts a non-negative safe tick and drain
budget `[1,4096]`, returns due commands ordered by due tick then event ID, and retains
all later or over-budget commands. AX-EVT-013 authentic/idempotently releases storage.

The scheduler is generic staging authority: time, input, contact, Data, spawn, scene
and UI sources use kinds, while condition/effect executors consume drained commands.
It does not run effects or read wall-clock time.
