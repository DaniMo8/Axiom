# Authored state effect lane specifications

Status: APPROVED — reversible typed state transaction verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-041 — `prepareAuthoredStateEffectLane`

Inputs are a frozen read/write authority and `[1,4096]` frozen Scene-lane commands
whose type is exactly `transform.set`, `animation.play`, or `audio.play`. Payloads
contain a stable 32-hex target, canonical dotted key, and finite number, boolean or
string up to 512 code units. Prepare captures prior values without mutation.
Commit writes in order; rollback restores in reverse order, including deletion via
`null`, and closes exactly once. Unknown types and malformed/mutable payloads are
rejected before authority mutation.
