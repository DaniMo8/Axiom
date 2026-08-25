# Declared scope authority specifications

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-SCP-001 compiles 1–4,096 unique schema-linked scope declarations. Lifetimes are
local, entity, scene, session, profile, campaign, or application. Each declaration
has an explicit reset boundary, current version, and contiguous portable migration
steps. Reset boundaries cannot outlive their scope.

Migration operations are rename, set-default, and remove over exact record keys.
AX-SCP-002 returns an owned stable declaration snapshot. AX-SCP-003 returns stable
IDs reset by one boundary. AX-SCP-004 migrates an owned record through contiguous
steps without mutating the source. AX-SCP-005/006 canonically encode/decode the
portable declarations. AX-SCP-007 destroys retained policy state.

AX-SCE-001 owns a candidate-first JSON scope editor. AX-SCE-002 replaces from a
validated declaration set; AX-SCE-003 returns an owned set; AX-SCE-004 removes the
exact listener, publisher, and compiled authority. Invalid edits retain prior state.

The Data workbench mounts AX-SCE-001. Save commits through AX-PRJ-075; New/Open
hydrate through AX-PRJ-076 or the documented scene-scoped default. Teardown destroys
the editor, establishing one project/workbench scope-policy path.
