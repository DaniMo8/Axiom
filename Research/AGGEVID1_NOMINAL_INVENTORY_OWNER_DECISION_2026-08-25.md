# AGGEVID1 nominal publication-inventory owner decision — 2026-08-25

Status: research decision only. No implementation, request publication, approval, adoption, lifecycle transition, or performance claim is made.

## Evidence and decision

Attempt 0016 measured the uninstrumented 256-release/4,096-row operation at 45.2612 ms P95. Instrumented time is diagnostic only. Its largest attributed phase was descriptor/path preflight at 19.3289 ms P95, followed by span hashing (6.4451 ms), evidence copy/compare (6.4089 ms), expected-evidence emit/encode (6.3094 ms), and aggregate emit (4.5230 ms). The result binds Node 22.21.0, Windows 10.0.19045, an Intel i5-8600K, and source/harness hashes in `attempts/0016/profile-run-2026-08-25T0555Z.json`.

Choose a new nominal **CompletePublicationInventoryOwner** boundary. AGGEVID1 should consume that owner plus a nominal Project-lock owner, never a caller-shaped release graph. This can remove repeated reflection and portable-path parsing from the aggregate operation because those obligations have already been proved by the owner issuer and remain bound to immutable bytes. It must not relabel omitted prerequisite work as an optimization: cold owner construction is a separately measured prerequisite and remains part of any end-to-end operation that constructs and consumes the owner once.

## Current approved boundaries

`AX-TOOL-CAP-015 loadValidatedCapabilityEvidence` reads each explicit evidence file, manifest, implementation/test artifact, gate receipt, benchmark and independent review authority; it hashes referenced bytes and returns frozen structural records. It proves current evidence, but its returned objects are structurally reproducible by a caller and it neither owns a complete publication set nor leases the verified bytes.

`loadValidatedCapabilityManifests` independently reads catalog-selected manifests, validates their exact schema, dependencies and current evidence hashes, and returns another structural projection. Publication and migration tools invoke AX-TOOL-CAP-015 again before mutation, while catalog generation also reloads it.

Publication receipts are the closest complete inventory source: they bind target paths and hashes for a release. `adoptPublishedCapabilityV2` rereads every receipt target before constructing an `AXCAPLOCK2` entry. `AX-TOOL-CAP-016 validateCapabilityProjectLockV2` and the portable Project-v2 manifest validate/canonicalize lock values, but both return structural frozen data, not nominal authority. `AX-TOOL-CAP-020 resolveApprovedProjectCapabilityLock` resolves portable `{contractId,version,evidenceHash}` pins through current explicit catalog/evidence, but likewise exposes a structural result.

Therefore approved composition can verify the facts but cannot produce the required unforgeable membership/byte-lease owner. A wrapper that accepts AX-TOOL-CAP-015 output from its caller remains forgeable. A new capability request is required. It should depend on and invoke the approved loaders internally; it must not copy their validation logic into AGGEVID1.

## Proposed nominal contracts

### `issueCompletePublicationInventoryOwner(workspace, selection, expectedAuthority)`

Workflow: Game/tooling-internal; not an authoring-domain store. The issuer performs one approved, bounded acquisition operation:

1. Resolve the requested complete release set from an immutable publication receipt or aggregate release-set receipt, never a caller-provided subset of rows.
2. Call the approved manifest and AX-TOOL-CAP-015 loaders internally for the exact set. Bind catalog/import-map route, contract/version, manifest/evidence/review, dependency closure and publication receipt identity.
3. Enumerate the receipt's canonical sorted target inventory. Prove no missing, duplicated, extra, escaping, reparse-substituted or semantically colliding target; require every selected release and every receipt target exactly once. Shared target deduplication is permitted only for identical hashes and a contract-declared shared-output class.
4. Acquire every byte through an injected editor or standalone immutable-byte source. Verify length and SHA-256 once, then retain a private immutable lease or private owned copy. A filesystem lease binds opened-handle identity, volume/file ID, size, hash and workspace-root authority; pathname-only freshness is insufficient. A package lease binds package generation, entry offset/length, package digest and verified immutable package owner. Mutable `Uint8Array`, `Buffer`, `SharedArrayBuffer`, resizable buffer, callback reader or caller hash adapter is never retained.
5. Construct canonical per-release metadata, expected evidence bytes/digest, complete-membership digest, aggregate copied-byte ceiling and dependency/publication digest. Register all private state in a module-private `WeakMap` before returning an opaque frozen token.

The public token exposes only `{format, inventoryId, releaseCount, outputRowCount, uniqueOutputCount, totalBytes, membershipSha256, generationSha256}`. It exposes no paths array, byte view, map, lease handle, iterator, callback or construction nonce. All queries are approved functions that first perform a `WeakMap` lookup; the aggregate verifier performs no `Object.keys`, descriptors, prototype checks, getters, iteration or path normalization on the token.

Failure is atomic and returns no token. The source publication/project authority remains unchanged. The owner is revision/generation fenced, explicitly closed, and one complete aggregate consume is terminal. No automatic retry occurs.

### `issueResolvedProjectCapabilityLockOwner(projectAuthority, inventoryOwner, expectedRevision)`

This issuer internally calls AX-TOOL-CAP-020 (and AX-TOOL-CAP-016 where the editor lock v2 is present), binds Project ID, Project revision, portable lock digest and exact contract/version/evidence tuples to the inventory membership digest, and registers a second opaque `WeakMap` token. Structural `.axiom2` lock values remain portable truth; the nominal owner is a reconstructible session authority, never serialized.

AGGEVID1 accepts only both nominal tokens. It verifies issuer/version, active generation, exact membership/Project binding and one-use state by private lookup, then operates on issuer-owned arrays/leases. Caller Proxies and reflective graphs are outside its input type rather than heuristically rejected.

## Completeness and byte immutability invariants

- The publication receipt or aggregate journal is the membership root; catalog search results are not membership authority.
- `releaseCount`, row count, unique outputs, total bytes and all aggregate arithmetic are issuer-derived and hash-bound.
- Each release binds contract/version, publication hash, manifest hash, evidence hash, evidence-loader result digest, dependency closure and sorted target inventory.
- Each target binds normalized portable path, byte length, SHA-256, storage generation and immutable lease identity.
- The membership digest covers schema/version, issuer policy, root authority, all release records and all target records with explicit domain separators.
- Closing, generation change, file/package identity change, Project revision change, or consumption makes subsequent access fail closed. There is no pathname reopen hidden behind a nominal token.
- The aggregate public projection retains scalar metadata/digests only and reports zero retained source/evidence bytes after terminal construction.

## Avoiding duplicated approved validation

The new issuer composes approved functions by calling them itself and retaining their results only inside the same acquisition operation. It does not ask AGGEVID1 to revalidate manifest/evidence schemas, gate receipts, reviews, Project lock grammar or portable paths. It adds only facts absent from current contracts: complete publication membership, nominal provenance, immutable byte lease, generation fencing and terminal consumption.

Longer term, AX-TOOL-CAP-015 could gain a separately versioned nominal evidence-result owner, but AGGEVID1 must not silently change AX-TOOL-CAP-015. The minimal request is the complete-inventory issuer plus nominal Project-lock issuer. Existing AX-TOOL-CAP-015/016/020 remain approved dependencies and retain their public structural APIs.

## Editor and standalone portability

The nominal tokens are process-local and never stored in `.axiom2` or standalone output. Portable authority remains the canonical Project-v2 lock and content-hashed package inventory.

- Editor adapter: root-contained opened-file/package handles with identity and generation fences; filesystem changes invalidate the owner.
- Standalone adapter: the build integrity manifest and immutable packaged bytes mint the same nominal contract from package offsets/lengths and package generation. No editor path, catalog file or editor-only receipt is read at runtime.
- Both adapters emit the same canonical membership digest for identical logical releases. Adapter-specific lease identities are separately bound and intentionally need not be portable.

If an environment cannot supply an immutable lease, it may make a bounded private copy during owner construction. It must report that allocation and include it in cold timing/memory evidence; it may not hand caller bytes to AGGEVID1.

## Performance hypothesis and required evidence

The aggregate hot path can plausibly replace the 19.3289 ms descriptor/path phase with two nominal lookups, scalar/generation checks and direct traversal of private prevalidated arrays. Expected-evidence bytes may also be cached by the owner, reducing the 6.3094 ms emit/encode phase. This is a movement of verified work to a reusable authority boundary, not deletion of verification.

Required measurements:

1. owner construction alone, including AX-TOOL-CAP-015/manifest/receipt validation, byte acquisition, copying where applicable and hashing;
2. aggregate consume from an already-live owner;
3. full cold construct-plus-consume in at least 30 fresh processes;
4. realistic reuse count and invalidation cost for editor and standalone adapters;
5. peak RSS/heap/array-buffer/private-copy bytes, not endpoint deltas alone;
6. A/B against uninstrumented attempt 0015 and the governed 16.6257 ms result.

The unchanged 25 ms contract may be claimed only if its defined full operation passes. A warm reused-owner tier must be named separately and cannot replace the cold gate.

## Hostile and lifecycle tests

Require forged/frozen/Proxy tokens, token replay, cross-workspace token, incomplete/extra receipt rows, shared-path conflict, dependency omission, stale manifest/evidence, file swap after hashing, handle/package generation change, close during consume, Project revision drift, mixed editor/standalone leases, byte-copy failpoints, registration failpoints and terminal activation failpoints. Prove no callback/getter/iterator/species invocation on aggregate input, no inactive owner escape, no partial consume, explicit retry only after failure, deterministic membership/aggregate digests, and exact standalone/editor parity.

## Request classification

Create a new capability request, provisionally `platform.complete-publication-inventory-owner`, merge-linked to AGGEVID1 and explicitly distinguished from AX-TOOL-CAP-015, AX-TOOL-CAP-016 and AX-TOOL-CAP-020. The request owns nominal complete membership and immutable leases; it does not reapprove evidence, publish releases, adopt a Project, or execute AGGEVID1. If catalog discovery later finds an approved nominal immutable-byte lease and complete-publication owner with these exact semantics, compose those instead and close the request as already satisfied.
