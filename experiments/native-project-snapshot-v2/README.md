# Native ProjectSnapshot-v2 research lab

Status: unregistered isolated experiment; no capability lifecycle or production authority.

Independent review disposition: **rejected as a complete native authority**. The
current value is a canonical metadata-index experiment only. Passing tests do
not authorize Open, Save, checkpoint, Play, Build, export, or standalone use.
See `Research/NATIVE_PROJECT_SNAPSHOT_V2_INDEPENDENT_REVIEW_2026-08-25.md`.

This lab addresses the R1 native-authority gap without changing PRJDOC01's
descriptor-authority contract. `AXPROJECTSNAPSHOT2` owns native v2 metadata;
PRJDOC01 is composed only as the downstream nominal descriptor index proof.
The bridge `ProjectPackageV2.migrationPlan` remains untouched and readable, but
this candidate never accepts or emits `migrationPlan` as writable authority.

This vertical slice deliberately excludes document payload bytes, blob payload
verification, reference-edge recomputation, transaction publication, sessions,
checkpoint/recovery, Play, Build, v1 migration execution, and approval.

Consequently, payload/blob/reference/requirement/evidence/checkpoint/migration
digests are syntactically fenced references, not verified subordinate
authorities. PRJDOC01 consumes roots only and must not be described as retaining
the experiment's non-root Scene/Data descriptors. A future governed composition
must consume nominal owners for all subordinate authorities and preserve every
descriptor through a separate native document owner.

Domain index digests are recomputed over canonical ordered roots and complete
ordered descriptor metadata through an injected SHA-256 adapter. Roots must
resolve to descriptors, but additional same-domain Entity/component/Data-record
documents remain descriptors rather than being promoted to roots. The current
stable-ID grammar has no distinct nested Game-document or Asset-subresource
document kinds; schema-owned nesting for those domains remains unresolved.

## Preliminary benchmark

The same-process 50/50 document/blob lab excludes I/O, payload hashing,
reference extraction, transactions, publication, fresh processes, low-tier
devices, retained-memory measurement, and worker responsiveness. Results are
diagnostic only:

| Records | Samples | Validate | Encode | Decode + canonical reverify | Validate + PRJDOC root authority |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1,000 | 10 | 40.943 ms P95 | 56.633 ms P95 | 105.674 ms P95 | 71.198 ms P95 |
| 10,000 | 5 | 367.204 ms P95 | 482.903 ms P95 | 1118.510 ms P95 | 500.970 ms P95 |
| 100,000 | 1 | 3848.683 ms | 4897.930 ms | 10017.496 ms | 5322.193 ms |

The 100k row is one observation, not a percentile. No performance contract or
approval may be inferred from this table.
