# Event debug session specifications

Status: APPROVED — isolated deterministic dry-run verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-035–039 — Event debug session

`createEventDebugSession` accepts `[1,65536]` frozen uniquely identified ordinary
runtime definitions and owns a deterministic due-tick/ID order. Breakpoints toggle
only known event IDs. `seekEventDebugSession` implements “simulate from here” by
moving to a known event. `stepEventDebugSession` accepts frozen Data/Input/Contact
snapshots, evaluates exactly one event, and returns its condition result,
breakpoint flag and would-run effect count. It never invokes effect authorities.
Destroy is exact and idempotent; use after destroy is rejected.
