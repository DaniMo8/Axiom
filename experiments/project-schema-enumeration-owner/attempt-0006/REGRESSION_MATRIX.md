# Attempt 0006 regression matrix

Status: isolated research checklist; no approval or lifecycle authority.

| Row | Required invariant | Regression evidence |
| --- | --- | --- |
| M01 | Document ID kind belongs to its domain | reject misplaced document root ID |
| M02 | Every known document declares its exact root | reject missing root resource |
| M03 | Document IDs are unique | reject duplicate document IDs |
| M04 | Index/project projection binds schema ID/version | digest differs by exact schema tuple |
| M05 | Registry lookup is nominal and owns family criticality | forged registry fails; unknown critical/optional differ |
| M06 | Revision, generation and schema version are nonnegative safe integers | reject each invalid fence |
| M07 | Canonical output uses code-unit order | permutation produces identical ordered projection/digest |
| M08 | Typed and raw resource identities are globally unique | reject typed and cross-kind raw collisions |
| M09 | Reference/blob source belongs to the same document | reject foreign local source |
| M10 | Required/optional missing targets remain distinct | required blocks; optional finding does not |
| M11 | Direction follows owning domain and target kind | reject illegal Asset to Data target |
| M12 | Semantic reference duplicates ignore ancillary differences | reject same source/target/path |
| M13 | Semantic blob duplicates ignore ancillary differences | reject same source/digest/path |
| M14 | One digest has compatible role/MIME constraints | reject conflicts |
| M15 | Blob source and digest are valid | reject missing source and malformed digest |
| M16 | Inspection is recursively copied/frozen; lookup is descriptor-safe | mutation and forged/accessor lookup fail |
| M17 | Byte/depth/per-document and checked Project totals gate retention | maximum-plus-one rejects before owner publication |

Attempt 0006 must also retain attempt 0005's single parse, Project-ID digest
binding, caller-byte isolation, private counts/lookup, generations and per-document
digests. JSON parsing remains bounded temporary allocation, not streaming.
