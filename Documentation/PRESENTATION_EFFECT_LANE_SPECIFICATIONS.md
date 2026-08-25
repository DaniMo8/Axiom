# Scene/UI presentation effect lane specifications

Status: APPROVED — generic reversible presentation hook verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-024 — `preparePresentationEffectLane`

Input is `scene|ui`, a frozen synchronous key-value authority, and `[1,4096]` matching
`scene.set|ui.set` commands. Payload contains canonical dotted key plus finite number,
boolean or string. Prepare captures every prior value without mutation. Commit writes
in order; rollback restores committed values reverse and closes idempotently. It owns
no Scene engine or DOM and therefore works with explicit whitelisted concrete adapters.
