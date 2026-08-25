# Milestone 16 deterministic simulation and input research

Date: 2026-08-06  
Status: REVIEWED FOR SPECIFICATION

## Evidence and decisions

W3C UI Events defines `KeyboardEvent.code` as the layout-independent physical
key identity suitable for game controls. The W3C Gamepad specification exposes
snapshot-like button/axis arrays and timestamps, but browser polling cadence is
not a simulation clock. Axiom therefore translates host events into bounded
action slots, then samples those slots only at fixed simulation-tick boundaries.

Sources:

- https://www.w3.org/TR/uievents-code/
- https://www.w3.org/TR/uievents/
- https://www.w3.org/TR/gamepad/

Variable frame delta is rejected as authoritative game time: it makes collision,
triggers, AI, and replay depend on rendering cadence. The existing bounded
AX-TIM-001 accumulator becomes production-owned at 60 Hz. Frame gaps are capped
at 250 ms and at eight catch-up steps; excess time is deliberately dropped to
prevent a spiral of death. Rendering remains once per animation frame.

## Outside-the-box improvement

Input history is stored as semantic action bits rather than browser events.
This simultaneously enables keyboard/gamepad remapping, deterministic replay,
rollback diagnostics, and AI possession of the same control surface. The hot
snapshot operation uses caller-owned fixed arrays and computes edges once per
tick, preventing a short key press from being applied differently at different
render rates.
