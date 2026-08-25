# Typed action production support specifications

Status: APPROVED — honest capability exposure verified  
Version: 1.0.0  
Updated: 2026-08-14

## AX-APP-273 — `setEventAuthoringUnsupportedEffects`

Input is a live Event UI and a frozen bounded `[0,256]` list of frozen catalog type
IDs plus plain reasons `[1,256]`. Output is `void`. Matching live selector options
are disabled and expose the reason as native title guidance; a selected unsupported
node announces the reason. Unknown types and malformed/mutable findings reject.

Production currently marks VFX, AI command, objective mutation, checkpoint capture,
and cinematic playback unavailable. Existing owners do not expose the exact
candidate/rollback hooks AX-EVT-045 requires: metrics, transitions, durable commits,
or reset-only APIs are not substitutes for reversible ownership. The types remain
discoverable for authoring/schema work, but Axiom does not claim they execute until
real domain wrappers are approved and these findings are removed.
