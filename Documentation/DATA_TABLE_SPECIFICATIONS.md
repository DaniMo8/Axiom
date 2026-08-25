# Generic data-table specifications

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-TBL-001 compiles 1–256 unique typed columns and owns at most 100,000 stable-ID
rows. AX-TBL-002 atomically inserts or replaces one frozen exact row with optimistic
generation checking. AX-TBL-003 removes one row. AX-TBL-004 returns an immutable
stable-ID-sorted window for virtualized presentation. AX-TBL-005 canonically exports
schema and rows. AX-TBL-006 candidate-decodes and validates an entire replacement
before publication. AX-TBL-007 destroys retained rows and schema. AX-TBL-008
constructs a new table only after canonical schema and every row validate.

Column types are boolean, finite number, and bounded string. Row IDs are lowercase
dotted identifiers. Imports are canonical UTF-8 JSON, 1 byte–32 MiB, allowing exact
roundtrips without CSV ambiguity, formula execution, or type inference.

AX-TBE-001 owns a bounded-window table editor with offset paging and canonical
Import/Export text. AX-TBE-002 explicitly refreshes. AX-TBE-003 removes exact
listeners and borrowed authority references. The editor never renders more than
the requested window.

AX-TBE-004/005 expose the visible stable-row upsert/delete operations as callable
frozen generation receipts. AX-TBE-006 exposes the same portable diff used by the
Preview diff control without DOM parsing. The editor presents row ID and typed JSON
cells, paging, canonical bulk Import/Export, and a non-mutating diff summary.

The Data workbench owns one AX-TBL table and one borrowing AX-TBE editor. Save uses
AX-PRJ-071. New/Open build AX-PRJ-072 or the default schema before atomically swapping
the UI/table pair. Teardown destroys UI before table.

AX-TBL-009 validates one to 10,000 rows against the live schema and capacity before
publishing the complete bulk upsert at one generation. Any invalid row retains the
entire prior table. AX-TBL-010 candidate-restores portable bytes, requires the exact
column schema, and returns frozen sorted added, removed and value-changed stable IDs
without mutation. String columns may declare `localized:true` so persistence retains
localization intent without interpreting message keys.
