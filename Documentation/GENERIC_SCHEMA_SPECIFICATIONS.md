# Generic schema authority specifications

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-GSC-001 compiles a versioned root descriptor and contiguous migration metadata.
Descriptors support boolean, finite number with range/unit, bounded string, vector2/
3/4, enum, typed reference, record, and bounded homogeneous array. Every descriptor
includes bounded documentation and a valid default. Record fields and enum values
are unique; nesting is at most 32 and total descriptors at most 4,096.

AX-GSC-002 validates and deeply owns a value against the root descriptor. Records
are exact, arrays bounded, references use declared lowercase dotted namespaces, and
all numeric values are finite. AX-GSC-003 returns an independently owned schema
definition. AX-GSC-004 applies exact contiguous version migrations, validating each
output before the next step and the source remains unchanged. AX-GSC-005/006 provide
canonical bounded encode/decode. AX-GSC-007 destroys retained schema ownership.


AX-GSP-001 canonically encodes a portable version-1 schema after compilation; executable migration callbacks reject as non-serializable. AX-GSP-002 decodes, freezes, compiles, and returns an owned definition. AX-GSE-001 owns a candidate-first JSON editor. AX-GSE-002 replaces a definition, AX-GSE-003 reads an owned definition, and AX-GSE-004 tears down exact listener, callback, and graph ownership. Failed edits retain the last valid schema.

The Data workbench mounts AX-GSE-001. Save commits through AX-PRJ-073; New/Open
hydrate through AX-PRJ-074 or the documented empty-record default. Teardown destroys
the editor, establishing one project/workbench schema authority path.
