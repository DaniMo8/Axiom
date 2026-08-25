# Event authoring discovery specifications

Status: APPROVED — structured validation and condition discovery verified  
Version: 1.0.0  
Updated: 2026-08-14

## AX-EVT-043 — `validateAndStageEventEffect`

Inputs mirror AX-EVT-006. Output never exposes an expected authoring exception: it
is a frozen receipt with accepted flag, stable code, exact offending field,
plain-language remediation, and a staged command only on success. Codes are
`accepted`, `unknown-type`, `invalid-source`, `invalid-target`, `invalid-time`, and
`invalid-payload`. Foreign/closed authority failures remain contained as unavailable
types. This is the preferred automation/UI boundary; low-level execution may use
the throwing AX-EVT-006 contract directly.

## AX-EVT-044 — `queryEventConditionCapabilities`

No input. Output is a deeply frozen canonical array describing Area, Asset,
Contact, Data, Input and Time authoring kinds, their key role, permitted operators,
and optional value role. It is stable machine-readable metadata for form generation,
agent planning and documentation; it owns no runtime authority.
