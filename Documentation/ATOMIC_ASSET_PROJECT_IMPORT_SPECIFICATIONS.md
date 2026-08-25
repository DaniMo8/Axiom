# Atomic asset/project import specifications

Status: AX-ADB-047–050, AX-ADB-090–095, AX-PRJ-047–048, AX-APP-071–073 APPROVED  
Version: 1.2.0  
Updated: 2026-08-24

Research: `../Research/ATOMIC_ASSET_PROJECT_IMPORT_RESEARCH.md`.

## AX-ADB-047 — `prepareAssetImport`

Signature: `(manager, expectedGeneration, request, sourceBytes, sha256Adapter,
validator) => Promise<PreparedAssetImport>`. Synchronously reserves the exact live
manager generation, independently owns/hashes `1..268435456` source bytes, resolves
all dependencies, derives the artifact key, awaits validation on an independent copy,
and prevalidates the candidate catalog without publication. Output is a frozen opaque
owner exposing proposed record metadata only through AX-ADB-048. Failure releases all
ownership and reservation. Concurrent preparation/import rejects before hashing.

## AX-ADB-048 — `readPreparedAssetImport`

Returns a deeply frozen independent `{record,replaced,baseGeneration}` snapshot.
Foreign, closed, committed, aborted, manager-closed, or invalidated owners reject.

## AX-ADB-049 — `commitPreparedAssetImport`

Synchronously publishes the prevalidated catalog record and candidate source lease,
then releases the prior asset lease and reservation. Returns the exact frozen
AssetImportResult. No callback, hashing, allocation proportional to source bytes, or
await occurs. Any invariant failure publishes nothing. Repetition rejects.

## AX-ADB-050 — `abortPreparedAssetImport`

Idempotently releases the candidate lease and reservation without publication.
Foreign owners reject. If manager close was deferred, completes manager teardown.

## AX-ADB-090–095 — failure-atomic dependency-first batch

`publishAssetCatalogBatch` accepts a frozen dense sequence of 1–256 new records. Every
identity must be unique and absent from the live catalog, and every dependency must
already be live or appear earlier in the batch. It owns and validates every record,
constructs the complete index and topology, then changes catalog metadata once and
advances generation exactly once. No intermediate graph is observable.

`prepareAssetImportBatch(manager, expectedGeneration, entries, digest, validator)`
exclusively reserves the manager, independently copies all source inputs, acquires and
hashes each source, derives artifacts dependency-first, validates independent byte
copies, and preflights the complete catalog. This boundary intentionally accepts only
new assets: package collision/remap policy is resolved before staging. Any malformed,
hash, validation, stale, close, byte/source/entry/edge capacity, missing dependency, or
topology failure releases all acquired leases in reverse order and leaves the exact
prior generation, records, sources, leases, and retained bytes live.

`readPreparedAssetImportBatch` returns independently frozen records, base generation,
and aggregate staged bytes. `commitPreparedAssetImportBatch` is synchronous,
callback-free, and single-use; it publishes one catalog generation and adopts every
candidate lease. `abortPreparedAssetImportBatch` is idempotent and publishes nothing.
`importAssetSourceBatch` composes prepare and commit with automatic abort on a
prepublication failure. Source and record aliases never escape.

The representative corpus is 128 one-byte assets in a dependency chain. Preparation
plus commit has a 1,500 ms reference budget and must expose one generation, compared
with 128 generations for the sequential baseline. Research and the reproducible
benchmark live in `Research/ASSET_IMPORT_BATCH_RESEARCH.md` and
`experiments/asset-import-batch-lab.ts`.

## AX-APP-071 — `coordinateAssetProjectImport`

Signature: `(manager, workspace, expectedGeneration, request, sourceBytes, mime,
projectAssetId, commandId, digest, validator, signal?) => Promise<AssetImportResult>`.
Prepares AX-ADB-047, commits AX-PRJ-043 using AX-ADB-048's exact record, then
synchronously commits AX-ADB-049. Any pre-durable failure aborts. Source input is
copied by both exclusive owners; no alias escapes. Only model/glTF is initially
authorized. The workspace is durable authority and catalog reconstruction on reload
is mandatory before production UI adoption.

## AX-PRJ-047 — `resolveWorkspaceProjectAssetId`

Signature: `(workspace, sourceKey) => string | null`. Resolves one lowercase 32-hex
catalog source identity to its durable UUIDv7 project asset entry. Missing returns
null; ambiguity or malformed/closed/foreign input rejects. Allocation is O(1), scan
O(project assets), and no payload alias escapes.

## AX-APP-072 — `createProjectAssetImportManager`

Signature: `(workspace, maximumEntries, maximumEdges, maximumSources, byteBudget,
digest, validator) => Promise<AssetImportManager>`. Builds a new private manager from
all `model.gltf` project entries and AX-PRJ-044 source copies, validating exact payload
identity/hash/recipe/artifact/dependencies and each decoded asset. Legacy payloads
without `dependencyIds` migrate to an empty list. Derived artifact keys must equal the
stored key. Failure destroys the candidate. Empty projects return an empty manager.

## AX-PRJ-048 — `generateWorkspaceProjectId`

Signature: `(workspace, nowMs) => string`. Uses the workspace's private monotonic UUIDv7
generator and entropy source for a fresh project-scoped command/entity identity.
`nowMs` is a safe nonnegative epoch millisecond; closed/foreign/exhausted/entropy
failure rejects without project mutation.

## Revised AX-APP-048 import boundary

`initializeAssetLibraryUi` accepts an optional `AssetLibraryImportCallback`. When
present, file validation delegates the verified request/source/GLB validator to that
callback and never directly calls AX-ADB-017. Production must supply AX-APP-071;
isolated asset-library callers retain the documented manager-only fallback.

## AX-APP-073 — `replaceAssetLibraryImportManager`

Signature: `(ui, replacement) => AssetImportManager`. Requires live idle UI and live
replacement distinct from current. Atomically clears old thumbnails/residency,
installs replacement, refreshes options/selection, and returns the displaced
caller-owned manager. It never destroys either manager. Busy/closed/foreign/same-owner
input rejects before mutation.

## Verification evidence

Reservation concurrency, add/reimport, abort, validator/workspace failure, dependency
metadata, deferred close, source isolation, exact reconstruction, manager replacement,
batch dependency ordering, all-stage failure rollback, exact prior-state preservation,
capacity rollback, single-generation publication, and all hostile lifecycle tests pass. Chromium imported the real 6,163,092-byte
`animation.glb` through catalog + project + portable ownership in 104.2 ms, emitted
6,164,136 bytes, and rebuilt/rehashed/GLB-validated its catalog in 67.9 ms.
