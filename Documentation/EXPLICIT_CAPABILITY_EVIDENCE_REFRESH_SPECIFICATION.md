# Explicit capability evidence refresh

Status: active recovery specification  
Date: 2026-08-24

## Purpose

Approved source and test bytes are immutable evidence. A formatter, comment edit, generated rewrite, or other semantics-preserving transformation still creates different artifacts and must never be accepted by editing hashes in place. Exact historical bytes should be restored first. If they are unavailable, Axiom requires an independently reviewed explicit-evidence refresh.

This lifecycle is distinct from legacy migration and new-capability approval. It preserves the capability's contract ID, export, workflow, capability, boundary, documented signature, dependencies, compatibility, errors, performance classification, deprecation, facade route, and import-map route. When exact prior bytes or independently reviewable semantic equivalence are unavailable, it must not silently retarget the same immutable release identity: it publishes a semantic patch release and retains the prior raw manifest/evidence bytes plus recovery authority in an `evidence-unverifiable`, non-importable historical record. Current conformance and backward compatibility are proved against the manifest signature, consumer corpus, facade/export set, and current complete API model; exact prior API equality is never claimed without a prior snapshot. Project-lock adoption is a later Project-owned transaction.

## Recovery incident

The 2026-08-24 canonical formatter was invoked across the complete source authority while repairing AX-WLD-069 candidate line lengths. It rewrote pre-existing explicit capability artifacts. Functional and type checks established broad semantic compatibility, but immutable evidence verification found 42 mismatched evidence references across 15 unique artifacts and six shared capability groups. No hash was silently updated and no standalone artifact was rebuilt from those unapproved bytes.

One exact AX-WLD-068 implementation was recovered from the archived first publication attempt. No exact local bytes exist for the remaining 14 unique artifacts. Recovery therefore proceeds through this lifecycle before AX-WLD-069 or later Audio/VFX work can enter production.

## Required lifecycle

1. **Prepare:** select every explicit consumer of one changed shared module (at most 12); bind catalog, registry, facade, import map, allowlist, manifests/evidence, recovery/search authority, prior/current hashes, explicit scoped assertion map, dependency release graph, and a read-only affected-Project inventory.
2. **Compare:** prove current conformance and backward compatibility against frozen manifest semantics, normalized signature, approved annotations, complete current API model, facade/export set, import graph, and consumer corpus. This makes a semantic patch eligible for review; it is not proof of exact prior API equality and is not approval.
3. **Gate:** execute nine fresh gates bound to the refresh candidate, dependency lock, exact after bytes, and focused inputs. Prior approval receipts cannot be reused.
4. **Review:** require two distinct authenticated one-use receipts—normal capability review and compatibility review—bound to the exact aggregate release set, gates, compatibility evidence, history outputs, deterministic construction DAG, dependency graph, fallback, and affected-Project inventory.
5. **Publish:** atomically publish one aggregate six-batch release set: patch manifests/evidence, raw history blobs, hash-named historical records, incident ledger, and selected catalog/import-map version projections. Registry, facade, source/test bytes, allowlist, routes, annotations and API inputs are read-only preconditions. Project locks are excluded.
6. **Recover:** roll back every recognized partial replacement or finish a fully receipted publication. Unknown bytes retain the lock for investigation.

## Project adoption

Engine evidence may be refreshed without changing a game, but any game with a pinned affected capability remains intentionally stale. Updating a game is a separate Project-owned transaction requiring its exact Project ID, expected lock revision, selected contract IDs, reviewed new release/evidence/publication hashes, one revision advance, and an immutable adoption receipt. Unrelated lock entries remain byte-equivalent.

## Acceptance

- Exact recovery is attempted and recorded before refresh.
- Recovery is backed by a canonical search inventory and runner receipt; row schemas, disjoint coverage, recovered bytes, search scope, exclusions, tool identity, and actor authority are independently verified.
- A shared changed artifact is revalidated for every explicit capability that consumes it; partial consumer batches reject.
- Semantic comparison rejects any public or manifest contract change.
- Compatibility evidence retains full current exported type/interface/member shapes and binds prior manifest signature/publication authority, consumer corpus, registry row, allowlist, annotations, facade/import-map routes, dependencies, and export set without claiming an unavailable prior API snapshot.
- All focused behavior, failure, determinism, isolation, compatibility, security/license, accessibility applicability, and standalone gates are fresh and pass.
- Independent review binds every before/after artifact and publication target.
- Publication recovery classifies every target as prior, next, or foreign; foreign bytes retain the lock and stop mutation, while rollback failure preserves the journal and backups.
- The engine transaction cannot publish a partial release set. Each later Project-owned adoption independently cannot partially update that Project's lock.
- Complete evidence verification, core checks, and reproducible standalone verification pass after publication.

## Recovery audit schema

`AXCAPEVIDRECOVERY1` is canonical JSON with exactly `format`, `incidentId`, `timestamp`, `cause`, `searchedFileCount`, `gitAvailable`, `searchManifest`, `runnerReceipt`, `assertionMap`, `recovered`, `irrecoverable`, `audits`, and `decision`. Search authority binds canonical input, invocation, operation/session identity and honest assurance, environment, measured times, single-read inventory, structured exclusions with reasons and inventories, stdout/stderr, tool bytes, and Git attempts. Every irrecoverable row has path, kind, prior evidence hash, incident-formatted hash, final current hash, and sorted consumers. Recovered rows additionally bind contained recovered bytes equal to the prior hash and an exact final current hash. Bare local-development audit actors are attestations requiring later independent verification, not authenticated approval.

`AXCAPASSERTMAP1` is canonical and distinguishes function, module, global, and waiver scopes. Function/module entries bind assertion ID, exact declaration/name hash, test path/hash, presentation locator, and applicable gates. Headless accessibility is `not-applicable` only through a separately signed waiver; isolation or determinism never masquerades as accessibility evidence.

`AXCAPREVALIDATECAND1` freezes the complete current API/conformance inputs, exact patch arithmetic, history authority, scoped assertions, dependency releases and affected-Project inventory. Because prior bytes are unavailable, it records `semanticEquality: not-established`, `availability: evidence-unverifiable`, prior/next patch versions, and `requiredDecision: semantic-patch-release`. Publication updates no registry version projection because the registry has no version field. Project adoption remains separate.
