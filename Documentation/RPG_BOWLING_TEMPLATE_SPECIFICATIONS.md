# RPG and bowling ordinary-content templates

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-DMO-001 `composeRpgProjectTemplate` returns an immutable template containing the
ordinary RPG readiness manifest, requirements, readiness report, and a generic
dialogue→choice→objective→outcome narrative node asset accepted by AX-NAR-001.

AX-DMO-002 `composeBowlingProjectTemplate` returns the ordinary bowling readiness
manifest, requirements, readiness report, standard authored scoring rule asset,
and physics authority IDs used by its rack fixture. Both functions are pure
composition; no template creates engine owners or adds a genre runtime branch.
