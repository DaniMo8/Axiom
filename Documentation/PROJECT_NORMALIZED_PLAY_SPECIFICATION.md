# Normalized project Play specification

Status: APPROVED PROJECT-LEVEL PLAY BOUNDARY

AX-PRJ-155 creates an isolated project-level Play fork only after AX-PRJ-153 resolves a valid entry Game and start Scene from a normalized project. The fork retains the immutable runtime-input trace, not the editor workspace, project store, DOM, or runtime renderer owners.

AX-PRJ-156 services the entry exactly once and returns a deterministic receipt binding project/revision, runtime-input hash, typed entry identities, zero authored mutations, and the requirement to discard or explicitly review any later runtime changes. AX-PRJ-157 closes the fork idempotently and prevents later service. This boundary proves schema-independent launch and isolation; genre-specific behavior remains owned by existing validated Game Play authorities.
