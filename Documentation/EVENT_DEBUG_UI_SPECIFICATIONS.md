# Event debug UI specifications

Status: APPROVED — visible isolated authoring workflow verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-APP-255 — `initializeEventDebugUi`

Input is the live engine document containing authentic subgraph template,
namespace, parameter, debugger buttons and plain status output. Output is a frozen
UI owner. Build expands an AX-EVT-034 instance into ordinary runtime events and
creates an isolated AX-EVT-035 session. Breakpoint, simulate-from-here and Step
operate only on the generated stable event ID. Errors are contained as plain text;
no effect authority is accessible from this panel.

## AX-APP-256 — `destroyEventDebugUi`

Input is a live UI owner. Output is `void`. All four listeners and the current
debug session are released exactly once; foreign owners are rejected and repeated
destroy is harmless.
