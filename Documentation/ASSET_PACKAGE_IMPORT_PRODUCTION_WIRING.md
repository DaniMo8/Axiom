# Asset package import production wiring

Status: Production-wired for model, texture, rig-profile animation, and physics-document scene Assets  
Version: 1.1.0

## Current production owners

`src/app/main.ts` already has the correct long-lived composition owners:

- `assetImportManager` is the live Asset catalog and in-memory exact-source owner. Project replacement rebuilds it with `createProjectAssetImportManager`, swaps it into `assetLibraryUi` through `replaceAssetLibraryImportManager`, then destroys the prior manager.
- `projectUi.workspace` is durable authored truth. It owns the project envelope, content-addressed blobs, journal, optional persistence session, and checkpoint publication.
- `assetDigest` is the shared SHA-256 adapter.
- `assetLibraryUi` owns creator presentation metadata and must be refreshed only after a successful publication.
- `assetPackageImportUi` owns untrusted file bytes and the exact reviewed identity plan only until apply or cancel.

The production call to `initializeAssetPackageImportUi` supplies the governed `AX-APP-508` adapter callback. Apply becomes available only after package, rights, identity, dependency, destination-generation, kind/MIME, derived-artifact, and complete transaction preparation succeed.

## Required adapters

The existing `AX-APP-501`–`AX-APP-503` package transaction is the only composition boundary. Main must not loop over single-asset imports: `coordinateAssetProjectImport` commits one project revision at a time and cannot provide all-or-none package rollback.

### Live manager participant (transaction project lane)

`AX-ADB-090–095` provide the AssetImportManager batch candidate boundary. It accepts the expected catalog generation, dependency-ordered records, and exact verified source bytes; validates and derives the complete candidate without changing the manager; publishes one generation; and destroys all staged leases on failure or abort. Because this live participant commits second, a failed commit is mutation-free and causes the already-committed durable workspace participant to publish its inverse.

An alternative implementation may build a complete candidate manager, then swap `assetImportManager` and `assetLibraryUi` as one failure-atomic catalog participant. The prior manager cannot be destroyed until the project participant commits and the transaction can no longer roll back.

### Durable workspace participant (transaction catalog lane)

Add one ProjectWorkspace batch edit that stages all new asset entries and content-addressed blobs against one base project revision. It must allocate or preserve each project-entry UUID deterministically within the prepared edit, validate the final dependency snapshot, publish one journal command and one project revision, and support exact reverse rollback plus idempotent abort. It may not call `commitWorkspaceProjectAssetImport` repeatedly. This durable participant uses the transaction's `catalog` lane so it commits first and can publish its inverse if the live manager publication fails; the failure-atomic live manager candidate uses the `project` lane and commits second.

`AX-PRJ-135` now supplies this candidate-first durable workspace participant. Prepare owns and hashes every new source, copies the prior blob corpus, validates all stable identities and dependencies, appends the verified receipt to the bounded canonical receipt collection, and reserves the exact base revision without publishing. Commit checkpoints one journal command and swaps one blob owner. Abort releases the reservation without mutation. A matching token may publish one inverse revision that restores the exact prior Asset and blob contents if the second participant fails.

The project entry mapping remains:

| Catalog kind | Durable project kind | MIME authority |
|---|---|---|
| model | `model.gltf` | `model/gltf-binary` |
| image | `texture.axiom` | `application/vnd.axiom.texture` |
| animation | `animation.axiom` | `application/vnd.axiom.rig+json` |
| material | `material.axiom` | approved material MIME required |
| audio | `audio.axiom` | approved audio MIME required |
| scene | `scene.axiom` | `application/vnd.axiom.physics+json` only for the current physics document; a generic scene package needs its own contract |

Unsupported or ambiguous kind/MIME combinations block prepare. They are not relabelled as GLB.

## Durable receipt location

Import receipts must not be added to `AXASSETOPS1`; that document is editor presentation state for aliases, folders, and source-control badges. Add a dedicated bounded project Asset document:

```text
kind: axiom.asset-package-import-receipts
payload: canonical AXASSETPACKAGEIMPORTRECEIPTS1 collection
```

The collection stores canonical `AXASSETPACKAGEIMPORTRECEIPT1` records keyed by `receiptId`, sorted deterministically, with a retention bound and an explicit archival policy. It is editor audit evidence, excluded from Play and standalone runtime reachability.

Receipt persistence must be part of the same prepared ProjectWorkspace batch publication as the assets and blobs. Consequently both participant commit-token identities must be fixed during prepare; generating tokens only after commit would force an unsafe second receipt transaction. The receipt binds the exact package hash, rights-evidence hash, reviewed plan, before/after catalog generations, stable-ID mappings, and those prepared commit tokens.

## Main composition

Production now performs this composition:

1. Construct one frozen `AssetPackageImportDestination` over the current `assetImportManager` and `projectUi.workspace`.
2. Pass a commit callback to `initializeAssetPackageImportUi`.
3. In that callback, call `prepareAssetPackageImport(packageBytes, rightsBytes, plan, destination, assetDigest)`.
4. Commit with `commitAssetPackageImport`; on pre-commit cancellation call `abortAssetPackageImport`.
5. Persist the already-prepared canonical receipt in the Project participant, not in a follow-up write.
6. After success, publish the candidate manager to `assetLibraryUi`, refresh project-dependent views and Problems, then destroy the prior manager.
7. If UI refresh fails after durable commit, rebuild UI projection from the committed workspace; never roll back authored truth because a presentation refresh failed.

The UI callback must continue receiving owned copies of package and rights bytes plus the exact reviewed plan. `AX-APP-501` independently re-verifies them, so main does not parse manifests, infer dependencies, or trust DOM state.

## Acceptance evidence

Production wiring is complete only when failure injection proves no partial state for every prepare, commit, rollback, session-checkpoint, receipt-persistence, and UI-refresh boundary. Tests must also prove destination-generation drift rejection, exact rights/package binding, stable-ID remap round-trip after reopen, dependency-first reconstruction, reused-asset non-duplication, receipt verification after reopen, project-session persistence, and manager/workspace parity after both success and rollback.
