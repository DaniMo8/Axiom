# Immutable capability evidence patch releases

Status: design for independent review  
Date: 2026-08-24

## Decision

Changed immutable implementation or test bytes require a new semantic patch release, for example `1.0.0` to `1.0.1`. The contract ID, export name, signature, workflow, capability, boundary, facade, source route and public API remain fixed. No ad-hoc evidence revision is introduced.

The prior raw manifest and evidence bytes are retained in a content-addressed blob store and hash-verified from the historical record. The record states `priorApprovalStatus: APPROVED`, `availability: evidence-unverifiable`, `productionImportable: false`, the incident authority, and `supersededBy`; it is historical authority, not a current approval. Old Project-lock resolution returns `historical-release-unavailable` with this record instead of a generic missing or stale result. The new patch release receives fresh manifests, evidence, gates and independent approval.

## Reviewed publication outputs

Generated catalog and stable import-map versions change from the prior semantic version to the reviewed patch version and are atomic publication outputs. Registry rows contain no version and remain verification-only. Contract identity, export, workflow, capability, route and dependencies remain identical. Facade, source route, allowlist, annotations and complete current public API are verification-only. Prior API equality is unavailable and is never inferred.

A canonical content-addressed historical record binds the retained prior manifest/evidence blobs, every unavailable artifact hash, recovery incident, search manifest and search runner receipt. Its canonical incident ledger is a reviewed and journaled output. Existing equal hash-named records are idempotent only when every byte matches; any contract/version/hash collision rejects. The new manifest/evidence and historical record are staged before review.

Patch arithmetic is exactly `major.minor.(patch + 1)` and rejects prerelease/build metadata, overflow, an existing active contract/version, or a historical collision. Every explicit capability consuming a changed shared artifact advances in the same aggregate release set. Gates and reviews bind the intended dependency graph as exact `{contractId, version, evidenceHash}` records so dependent releases cannot validate against a mixed old/new graph.

## Project locks

Portable Project pins already carry semantic version and evidence hash; external locks carry the fuller publication graph. Existing locks remain pinned to the prior patch and are never silently advanced. Adoption of the new patch is a separate Project transaction using existing Project ID and expected-revision fences. Engine publication never edits Project locks.

## Publication and recovery

One aggregate release-set plan covers all six affected batches because catalog/import-map output is shared and AX-AST-143 feeds AX-WLD-068. Catalog and import-map generation changes only selected version/evidence projections and preserves unrelated semantic records. The reviewed journal covers new patch manifests/evidence, historical records/blobs, the incident ledger, catalog and import-map outputs; registry and Project locks are excluded. Source, tests, API, facade, allowlist and other read-only preconditions are rehashed under the publication lock immediately before and after commit. A Project inventory is read-only and adoption remains separate.

The journal is durable before mutation and binds operation ID, phase and commit marker, every temp/backup path, every mutable prior/next hash, every read-only precondition, and the final receipt hash. All-prior aborts; a recognized partial set follows the declared commit policy; all-next finalizes; any foreign byte retains the lock. Rollback failure preserves journal/backups and surfaces an aggregate failure.

## Evidence construction DAG

`T` is a canonical evidence template with exactly two typed placeholders: `review.bundleHash` and `review.receipt`. `B` binds the candidate set, next manifests, `T` hash, fresh gates, dependency graph, history records, affected-Project inventory, and deterministic output-plan template. `A` binds `B` with one-use authenticated normal and compatibility authorization. `R` binds `B` and `A`. `E` is the deterministic materialization of `T` with `hash(B)` and the path/hash of `R`. `P` deterministically contains `hash(E)` and every final output. Publisher authorization binds `P`. The publisher independently reconstructs `E` and `P`; no other excluded or placeholder field is permitted.

## Resolved policy decisions

- Under `Documentation/CapabilityReleaseHistory`, historical records use the hierarchy **records → contract ID → prior version → record SHA-256 JSON**; raw bytes use **blobs → sha256 → blob SHA-256 binary**; incident ledgers use **incidents → incident ID JSON**. Records use canonical JSON and refer to opaque raw blobs by relative path, SHA-256, media type, and byte length—never lossy JSON re-encoding. The resolver verifies blob bytes, returns `historical-release-unavailable`, and never offers these paths to production imports.
- `hot-frame`, `hot-tick`, and `hot-entity` require fresh A/B and absolute-budget evidence; `editor-interactive` and `cold-worker` require fresh absolute-budget evidence unless their manifest explicitly classifies them non-sensitive. If the prior executable baseline is unavailable, A/B is recorded unavailable and a distinct performance reviewer authorizes a new baseline after the absolute budget passes. The approved budget cannot change in this recovery policy.
- `semanticEquality: not-established` requires two separately stored, independently authenticated, one-use authorization receipts: one normal capability review and one compatibility review. Both actors are distinct from one another and from the formatter operator, implementation/test authors, packet preparer, every human gate-decision actor, publisher, and performance-baseline reviewer. Strict actor/session/roles/assurance/policy objects and operation IDs bind the exact candidate, API model, gates, dependency graph, history, output-template hash, fallback, and read-only affected-Project inventory.
