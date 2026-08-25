# AI graph authoring UI specifications

Status: APPROVED — compiler-backed graph draft verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-APP-245/246 — AI graph UI lifecycle

Initialization borrows native root/action/transition stable-ID fields, canonical
blackboard and perception keys, optional navigation target ID, comma-separated patrol
waypoint IDs, Compile and status. Compile creates both a candidate hierarchical
AX-AI-001 program and AX-AI-010 binding plan before replacing the prior pair. Failure
in either half destroys candidates and preserves both prior owners. Teardown removes
the exact listener and destroys both owners idempotently. References remain authored
metadata until blackboard/perception/navigation runtime ports consume them.
