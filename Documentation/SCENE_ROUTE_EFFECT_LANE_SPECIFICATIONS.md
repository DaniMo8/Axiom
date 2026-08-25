# Scene route effect lane specifications

Status: APPROVED — reversible route-token authority verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-033 — `prepareSceneRouteEffectLane`

Input is a frozen route authority with current-token read/apply hooks and `[1,4096]`
frozen `scene.route` commands containing scene UUID, canonical authored outcome and
stable objective ID. Prepare validates and captures the prior token without mutation.
Commit applies routes in order; rollback restores the exact prior token once and
closes idempotently. Concrete scene loading/handoff remains the injected authority's
transaction contract; the adapter never performs navigation by itself.
