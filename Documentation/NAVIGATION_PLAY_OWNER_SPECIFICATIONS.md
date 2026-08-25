# Navigation Play owner specifications

Status: APPROVED FOUNDATION — live mesh/query ownership verified  
Version: 1.0.0  
Updated: 2026-08-14

AX-PLY-007 accepts a frozen `navigation.surface` record and `ai.navigation-agent` record. The surface carries bounded JSON topology:
2–4096 `[durableId,x,y,z]` nodes and 1–16384 `[sourceIndex,targetIndex]` edges. It validates, compiles the existing AX-NAV mesh/query,
and proves a complete patrol route before publishing `navigation.patrol` and `navigation.terrain`. AX-PLY-008 releases query then mesh exactly once.
