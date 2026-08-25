# Event effect capability query specifications

Status: APPROVED — bounded machine discovery verified  
Version: 1.0.0  
Updated: 2026-08-14

## AX-EVT-042 — `queryEventEffectCapabilities`

Input is a live AX-EVT-005 catalog and an exact frozen query containing a lowercase
prefix of `[0,96]` code units, nullable approved payload kind, and maximum result
count `[1,256]`. Output is a frozen canonical-order array of independently frozen
capabilities containing `typeId`, `payloadKind`, derived execution lane, and whether
an entity target is required. Querying is read-only and bounded; mutable, uppercase,
unknown-kind, excessive, closed, or foreign input is rejected. This is the stable
machine-readable discovery boundary for UI, automation, and authoring agents.
