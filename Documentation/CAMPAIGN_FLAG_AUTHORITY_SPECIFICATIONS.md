# Campaign/global flag authority specifications

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-FLG-001 compiles 1–4,096 immutable unique typed flag definitions. Each declares
boolean/number/string type, global or campaign lifetime, initial value, and manual,
scene, or campaign reset boundary. AX-FLG-002 performs an optimistic-generation
checked atomic write with bounded tick/source provenance. AX-FLG-003 returns a
deeply immutable current snapshot. AX-FLG-004 returns bounded newest matching
history. AX-FLG-005 resets every matching declared boundary atomically and records
provenance. AX-FLG-006 destroys retained values/history exactly.

AX-FUI-001 owns a generic flag table, editing controls and boundary reset buttons
under a caller-owned root. AX-FUI-002 explicitly refreshes current authority state.
AX-FUI-003 removes exact listeners and borrowed authority references. The UI uses
textContent and authority validation; it does not infer game meaning from flag IDs.

AX-FLG-007 projects every flag as a stable-ID-sorted lifetime/value branch with
bounded change count and unique sorted provenance sources. AX-FLG-008 scans at most
4,096 bounded, stable-ID project text records and returns exact matching source IDs
per declared flag. AX-FLG-009 validates generation, complete exact keys, types, tick
and source before applying a restored snapshot with ordinary provenance records;
any invalid value retains the entire prior state. AX-FUI-001 also renders the branch
projection without interpreting authored identities.
