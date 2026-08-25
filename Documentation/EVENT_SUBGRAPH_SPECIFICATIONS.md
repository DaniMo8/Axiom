# Event subgraph specifications

Status: APPROVED — deterministic reusable expansion verified  
Version: 1.1.0  
Updated: 2026-08-14

## AX-EVT-034 — `instantiateEventSubgraph`

Input is one frozen subgraph (`[1,4096]` nodes and `[0,256]` sorted unique
parameter schemas) and one frozen instance with a stable 32-hex namespace, safe
non-negative start tick, and an exact parameter map. Legacy scalar names remain
accepted. Typed schemas support finite numbers, booleans, strings, sorted enum
choices, and exact frozen records with at most 64 scalar fields. Output is a frozen
array of ordinary `AuthoredRuntimeEventDefinition` records. IDs derive
deterministically from namespace plus local ID; due ticks are offset from the
instance start; exact `$parameter.name` values are substituted recursively.
Structured records are immutably copied and cannot add undeclared fields.
Invalid, missing, extra, mutable, non-finite, duplicate or out-of-range input is
rejected before output. Expansion performs no runtime mutation.
