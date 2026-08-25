# Scene route effect authority specifications

Status: APPROVED — explicit production ownership boundary verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-APP-254 — `createSceneRouteEffectAuthority`

Inputs are frozen `read` and `apply` hooks owned by the active project/scene
composition root. Output is a frozen `SceneRouteAuthority` with no hidden state.
The owner decides how a committed route starts an approved scene handoff and how a
rollback restores its prior route. Invalid mutable hooks throw `TypeError`.
