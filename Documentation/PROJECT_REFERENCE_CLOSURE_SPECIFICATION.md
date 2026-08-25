# Project reference closure specification

Status: APPROVED

AX-PRJ-140 creates one immutable, revision-fenced snapshot of authored cross-domain references. Resources and endpoints use AX-PRJ-136 typed identity. Inputs are bounded, exact, frozen records; identities and edges are unique; sources must exist. Output ordering and SHA-256 evidence are deterministic and independent of input order.

Dependency policy is enforced over creator domains: Asset may reference Asset; Data may reference Data; Scene resources—including contained Entity and component instances—may reference Scene-local resources, Asset, and Data; Game may reference Game, Scene, Asset, and Data. Asset/Data cannot point upward into Scene or Game, and Scene cannot point into Game. Missing targets and illegal directions are explicit findings, never silently discarded.

AX-PRJ-141 is the prepare/commit/build gate. It rejects any finding and any mismatch between the closure's Game, Scene, Asset, and Data revisions and the expected revisions. Runtime handles, editor selection, caches, and receipt IDs cannot enter the resource graph. Repair planning will fence this exact closure digest before proposing replace, trash, delete, or migrate operations.

Evidence is in `tests/project-reference-closure.test.ts`: every allowed domain relationship used by the contract, forbidden reverse direction, missing targets/sources, duplicates, deterministic shuffled inputs, ownership, and stale revision rejection.
