# Animation state-graph foundation

AX-AGR-007 bridges evaluated changes to a caller-owned clip-player transition port through a frozen durable-ID-to-index catalog. Missing references fail before player mutation.

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-AGR-001 compiles a version-1 frozen graph with 1–256 states, durable clip IDs,
an initial state, and 0–4096 priority-ordered transitions. Conditions compare a
named boolean/number parameter using equals, greater, or less. AX-AGR-002 creates
a runtime with copied defaults. AX-AGR-003 sets one declared parameter. AX-AGR-004
evaluates exactly one highest-priority transition from the current state and
returns source, target, clip, and blend duration. AX-AGR-005 snapshots state and
parameters. AX-AGR-006 destroys the runtime. Graphs are deterministic and generic.

