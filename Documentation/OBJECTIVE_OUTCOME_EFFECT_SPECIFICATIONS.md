# Objective outcome effect specifications

Status: APPROVED — generic authority-lane composition verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-032 — `composeObjectiveOutcomeEffects`

Input is a frozen stable objective ID, canonical authored outcome label, stable Data
owner/definition IDs, message `[1,512]`, and optional scene UUID. Output always contains
`data.set` outcome persistence and `ui.set event.status`; optional continuation adds
`scene.route`. Win, lose, completion and other outcomes are authored labels, never
engine branches. Output is immutable and consumable by AX-EVT-016 lane transactions.
