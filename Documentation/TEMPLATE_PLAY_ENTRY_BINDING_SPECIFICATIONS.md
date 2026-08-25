# Template Play entry binding specifications

Status: APPROVED — exact authored entry selection verified  
Version: 1.0.0  
Updated: 2026-08-14

## AX-APP-293 — `selectEventAuthoringNode`

Inputs are a live Event authoring UI and stable 32-hex node ID already owned by its
active program. Output is `void`. The exact node becomes selected and the visible
status identifies it as the Play entry. Unknown IDs reject without changing
selection. Template Play validates materialization, calls this function with its
approved `startFlowNodeId`, and only then activates the ordinary Play button.
