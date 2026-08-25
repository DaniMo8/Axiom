# Data safety and hostile-input policy specifications

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-DSF-001 compiles 1–4,096 unique schema-linked policies. Privacy is public,
personal, or secret; export is include, redact, or omit. Secret data cannot use
include. Each policy declares maximum serialized bytes, nodes, string code units,
array length, record keys, and estimated resident bytes.

AX-DSF-002 audits an untrusted JSON-shaped value iteratively without evaluating
accessors. It rejects cycles, symbols, functions, sparse arrays, non-finite numbers,
non-own/enumerable data, depth above 128, and every declared budget excess. It
returns immutable metrics and diagnostics without secret values. AX-DSF-003 creates
an export projection: include returns an owned graph, redact returns a marker, omit
returns null with `included=false`. AX-DSF-004 returns owned policy metadata.
AX-DSF-005 destroys ownership exactly.

AX-DPS-001 owns a diagnostics panel borrowing a policy catalog and value snapshot
callback. AX-DPS-002 refreshes current audit summaries. AX-DPS-003 releases borrowed
references. The panel installs no timers/listeners and never renders values.

The Data workbench mounts AX-DPS-001 against the active custom-schema snapshot and
refreshes after New/Open. Teardown destroys diagnostics before policy. Raw project
export remains explicitly unsanitized until every persisted entry has a policy;
AX-DSF-003 is mandatory for future safe-export packaging.
