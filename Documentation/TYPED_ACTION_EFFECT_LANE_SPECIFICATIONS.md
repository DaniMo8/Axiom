# Typed action effect lane specifications

Status: APPROVED — candidate-first domain action coordination verified  
Version: 1.0.0  
Updated: 2026-08-14

## AX-EVT-045 — `prepareTypedActionEffectLane`

Inputs are a frozen prepare/commit/rollback authority and `[1,4096]` frozen Event
or Scene commands whose exact type is `vfx.emit`, `ai.command`, `objective.set`,
`checkpoint.capture`, or `cinematic.play`. All commands are prepared before output.
Commit publishes tokens in order; rollback restores committed tokens in reverse and
closes exactly once. Domain owners define token contents and actual behavior. This
adapter contains no genre, renderer, AI, save, or sequencer branch.
