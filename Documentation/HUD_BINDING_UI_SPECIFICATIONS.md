# HUD binding editor specifications

Status: APPROVED — compiler-backed draft lifecycle verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-APP-243 — `initializeHudBindingUi`

Input is a document containing native binding/owner/definition/widget 32-hex IDs,
presentation (`text|number|progress|visible`), numeric range, Apply and live status.
Each Apply compiles a complete candidate through AX-UI-001 before replacing the prior
owned draft. Only progress uses finite minimum/maximum with minimum below maximum;
other modes publish null range. Failed candidates preserve the prior binding.

## AX-APP-244 — `destroyHudBindingUi`

Authentic/idempotent teardown removes the exact listener and destroys the current
compiled binding owner. It owns no Data store or rendered HUD widget.
