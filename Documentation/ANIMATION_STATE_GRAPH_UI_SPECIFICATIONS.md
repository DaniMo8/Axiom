# Animation state-graph list authoring UI

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-AGU-001 initializes a bounded textarea-based list editor from canonical graph
bytes, with Validate and Save buttons plus a live status region. Validate decodes
and compiles the draft without publication. Save validates, canonicalizes, and
invokes the asynchronous publisher; rejection retains the last valid project
authority. AX-AGU-002 replaces the draft from canonical bytes. AX-AGU-003 removes
listeners and references idempotently. No project-store policy is embedded.

