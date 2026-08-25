# Objective Event effect authority specifications

Status: APPROVED — reversible production objective mutation verified  
Version: 1.0.0  
Updated: 2026-08-14

AX-TRG-019 reads one known stable objective state. AX-TRG-020 sets one known state
(`hidden`, `active`, `succeeded`, `failed`) only while the trigger runtime is idle,
updates working/published columns together, and advances generation.

AX-APP-290/291 expose those operations through the active authoring/Play trigger
coordinator. AX-APP-292 creates a frozen AX-EVT-045 authority: prepare validates an
`objective.set` payload `{objectiveId,state}` and captures prior state; commit sets
next; rollback restores prior. Unknown objectives and invalid states reject before
publication.
