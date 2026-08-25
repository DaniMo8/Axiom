# PRJDOC01 experiment results

Status: V3 behavior and warm access verified; retained cold gate failed; not
eligible for adoption

The focused suite passes 8/8 after bounded optimizations. Stable IDs are now
validated once at the hostile ownership boundary and their keys are reused;
exact shape scans avoid sorted/intermediate key products; document and blob
ordering uses deterministic ordinal comparison. The original order independence,
foreign/accessor/symbol rejection, exact closure, immutable ownership, failure
atomicity, and explicit/idempotent destruction semantics remain covered.

The V3 benchmark performs one measured creation in each of 30 fresh Node
processes over 4,096 documents and 4,096 blobs. Process/module/corpus setup is
excluded, but no authority is created as warm-up. It measured:

- complete cold creation: 168.683 ms P95 versus the unchanged 25 ms budget —
  failed;
- complete Manifest validation, canonicalization and clone: 101.689 ms P95;
- exact top-level array descriptor scanning: 3.726 ms P95;
- Manifest root index construction: 2.022 ms P95;
- document validation, ownership, indexing and root-closure checks: 42.367 ms
  P95;
- document canonical sorting: 2.548 ms P95;
- blob validation, ownership, indexing and byte-closure accumulation: 18.870 ms
  P95;
- blob canonical sorting: 0.714 ms P95;
- final closure check and owner publication: 0.697 ms P95; and
- warm owned lookup/projection: 0.001491 ms/op P95 versus 0.05 ms/op — passed.

Phase P95 values come from their individual 30-sample distributions and must
not be added to reconstruct total P95. The profile proves the 25 ms contract is
not achievable by bounded descriptor-loop or sorting work: Manifest validation
alone is more than four times the complete budget in the required cold process.
Replacing it with a trust marker or caller assertion would violate validate-once
authority and was rejected. The prior same-process V2 result of 148.547 ms and
V1 result of 145.680 ms remain historical evidence, not comparable fresh-process
baselines.

The benchmark deliberately reports evidence and exits unsuccessfully. No
production, catalog, lifecycle, approval, publication, or Project-lock artifact
was changed.
