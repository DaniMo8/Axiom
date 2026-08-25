# Project Readiness authority map

Status: COMPLETE — machine-readable sources and authoritative validators composed

| Readiness family | Authority |
| --- | --- |
| Missing input/action | AX-RDY-001 canonical manifest requirements |
| Unsupported component | AX-TPL-002 component materialization against registered factories |
| Broken stable reference | Manifest/world document validators and typed reference finder |
| Trigger/flow cycle | AX-RDY-001 reachable-cycle witness and authored Event compiler |
| Navigation | AX-RDY-003 live versioned capability resolution |
| Start, success, failure | AX-RDY-001 entry uniqueness and reachable outcome analysis |
| Budgets | Project structural limits plus Data Safety, renderer and subsystem budget authorities |
| Platform incompatibility | AX-RDY-003 authority API-version and capability-range resolution |

Every structural finding contains frozen `domain`, `objectId`, `property`,
`focusActionId` and `fixActionId` fields. Capability findings retain provider and
authority IDs. Project Template UI composes both reports and enables Play only when
both are ready. Invalid content is rejected by its owning validator before this
surface can report readiness.
