# Native Project-v2 DomainSnapshotOwner research lab

Status: isolated, unregistered experiment. It is not production, approved,
published, adopted, or a change to PRJDOC01/AXPROJECTSNAPSHOT2 lifecycle status.

The lab owns exact canonical authored document bytes for one domain, verifies
payload hashes and lengths rather than trusting descriptors, retains both roots
and schema-declared non-root documents, and issues an opaque one-use owner.
Inspection borrows without consumption. A private batch reservation validates
every owner and inspection before reserving any, supports release without
consumption, and constructs every consumed result before changing all reserved
owners to consumed. There is no public single-owner irreversible consume path.

The slice does not yet enumerate schema-owned blob/reference indexes, compose
four domains, own blob bytes, build typed closure, publish a generation, stream
large documents, or provide cancellation/progress/failpoint coverage.
Portable JavaScript also has no standard side-effect-free transparent-Proxy
detection. Ordinary objects, arrays and byte arrays receive descriptor-safe
zero-getter scans, but adversarial Proxy trap resistance remains an explicit
platform-authority blocker rather than a claimed property.

## Preliminary benchmark

The same-process benchmark uses identical 37-byte canonical payloads, excludes
source construction, and reports no fresh-process, worker, cancellation,
event-loop, peak-memory, heterogeneous-size, or cross-platform evidence.

| Documents | Samples | Create/hash P95 | Reserve + consume/copy P95 | Warm lookup P95 |
| ---: | ---: | ---: | ---: | ---: |
| 1,000 | 10 | 136.443 ms | 1.248 ms | 0.005165 ms/op |
| 10,000 | 3 | 795.450 ms | 8.677 ms | 0.003386 ms/op |

Both creation tiers exceed the provisional 60/450 ms metadata ceilings, but
this byte-hashing workload is not directly comparable to metadata-only gates.
It is negative calibration evidence, not permission to alter a budget. The
100k, streaming, heterogeneous-payload and 30-fresh-process matrices remain
missing.
