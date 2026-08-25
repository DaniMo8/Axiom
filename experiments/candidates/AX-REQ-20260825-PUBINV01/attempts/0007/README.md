# PUBINV01 attempt 0007

Append-only experimental correction of attempt 0006's two P1 findings.

Receipt owners receive a private inactive latest cell before activation. The terminal tail changes only
prepared scalar fields. Reader lookup uses 64 preallocated active cells and a 32-cell FIFO ring; settlement
selects its target and crosses all failpoints before a scalar-only commit.

Run:

`node --experimental-strip-types --test experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0007/tests/complete-publication-inventory-owner.test.ts`

This remains research-only. Payload ceilings, authentic adapters, benchmarking, process-death recovery,
approval, publication, adoption, and command resume are deferred.

