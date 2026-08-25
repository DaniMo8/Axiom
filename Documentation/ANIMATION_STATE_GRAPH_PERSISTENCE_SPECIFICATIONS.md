# Animation state-graph persistence

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-AGR-008 encodes a frozen version-1 graph definition to canonical UTF-8 JSON,
sorting parameter keys, states by ID, and transitions by ID, with a 4 MiB limit.
AX-AGR-009 decodes UTF-8, rejects malformed/noncanonical/excess input, reconstructs
deeply frozen data, and compiles it through AX-AGR-001 before returning it.

