# Structured Event runtime-definition specification

Status: APPROVED — typed row composition verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-021 — `composeAuthoredRuntimeEvent`

Inputs are stable 32-hex event ID, canonical kind, non-negative safe due tick, frozen
typed condition rows and up to 4,096 frozen Data/spawn/scene/UI/event effect rows.
Conditions compile through AX-EVT-014; effect lane/type fields validate before an
independent frozen AX-EVT-017 definition is returned. This is the structured authoring
boundary replacing ambiguous payload text. Payload semantics remain lane-owned.
