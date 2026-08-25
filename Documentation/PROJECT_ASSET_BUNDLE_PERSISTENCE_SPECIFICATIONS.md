# Project asset bundle persistence specifications

Status: AX-PRJ-032–046 APPROVED — CATALOG COORDINATOR PENDING  
Version: 1.4.0  
Updated: 2026-08-07

Research: `../Research/PROJECT_ASSET_BUNDLE_PERSISTENCE_RESEARCH.md`.

## AX-PRJ-032 — `createProjectBlobStore`

Signature: `(maximumBlobs: number, byteBudget: number) => ProjectBlobStore`.
Owns `1..262144` capacity and `0..1073741824` bytes, content-addressed by lowercase
SHA-256. Empty frozen owner; exact byte/generation/closed facade.

## AX-PRJ-033 — `publishProjectBlob`

Signature: `(store, expectedGeneration, bytes, mime, sha256Adapter) => Promise<string>`.
Copies `0..268435456` bytes, verifies SHA-256, deduplicates identical digest+bytes,
publishes atomically at generation+1, and rejects stale/mutated/collision/overflow.

## AX-PRJ-034 — `copyProjectBlob`

Signature: `(store, sha256) => Uint8Array`. Returns an independent exact copy;
missing/foreign/closed reject.

## AX-PRJ-035 — `readProjectBlobStoreSnapshot`

Returns a deeply frozen digest-ordered `{generation, byteLength, blobs}` snapshot with
digest, byte length and MIME only. Bytes remain private.

## AX-PRJ-036 — `destroyProjectBlobStore`

Idempotently releases all byte owners. Foreign owners reject.

## AX-PRJ-037 — `encodeProjectBundle`

Signature: `(envelope, store, expectedGeneration) => Uint8Array`. Requires exact
descriptor/store equality, digest order, byte lengths and MIME. Emits deterministic
AXIOMPKG v1 with zero padding and total `<=1073741824`; stale generation rejects before
and after allocation. Output is independent.

## AX-PRJ-038 — `decodeProjectBundle`

Signature: `(bytes, sha256Adapter, signal?) => Promise<{ envelope, blobs }>` where
`blobs` is a fresh ProjectBlobStore. Accepts AXIOMPKG v1 and legacy canonical JSON.
Validates all structure, limits, canonical bytes, zero padding and each digest before
publication. Abort/error destroys candidates and publishes nothing.

## AX-PRJ-039 — `createProjectAssetImportEdit`

Signature: `(project, catalogRecord, blobRecord, projectAssetId, commandId,
sha256Adapter) => Promise<ProjectAssetImportEdit>`.

Creates one exact journal-ready revision+1 edit from a verified frozen catalog record
and matching blob descriptor. Adds or replaces the UUIDv7 project asset entry, inserts
the blob descriptor in digest order, and removes a replaced blob descriptor only when
no remaining asset references it. Payload is exact `{sourceKey,sourceHash,recipeHash,
artifactKey,blobSha256,mime,dependencyIds}`. It owns canonical before/after hashes, exact sorted
read/write sets and inverse. Ambiguous source keys, digest mismatch, stale revision,
reimport identity drift, mutation during digest and 64 MiB overflow reject.

## AX-PRJ-040 — `applyProjectAssetImportEdit`

Signature: `(edit, "forward" | "inverse") => ProjectEnvelopeV1`. Returns a fresh
validated canonical envelope; wrong direction and foreign/closed owners reject.

## AX-PRJ-041 — `readProjectAssetImportCommand`

Returns a deeply frozen independent exact `ProjectCommandRecord` for workspace/journal
commit. Output survives edit destruction.

## AX-PRJ-042 — `destroyProjectAssetImportEdit`

Idempotently releases private before/after/command graphs. Foreign owners reject.

## Acceptance

All research gates are mandatory, followed by catalog/workspace/UI integration,
portable New/Open/Save/reload, browser quota/failure injection, full suite, governance,
documentation, and deterministic standalone verification.

## Verification evidence

- Deterministic empty/duplicate/two-blob/legacy round trips and hostile stale,
  header/version/total/truncation/padding/digest/missing-byte/abort cases pass.
- All TypeScript targets and 694/694 automated tests pass.
- Chromium publishes, encodes and fully verifies an 8 MiB asset in 31.6, 6.6 and
  34.8 ms respectively; output adds only 528 format/manifest/padding bytes.

AX-PRJ-039–042 additionally pass exact add, reimport, orphan cleanup, inverse, journal,
identity-drift, digest mismatch, accessor, foreign and post-destruction tests. All 696
automated tests pass. AX-PRJ-032–042 are approved as tested non-production
foundations. Workspace/catalog transactions, New/Open/Save adoption and browser
failure recovery remain unauthorized until separately implemented and verified.

## AX-PRJ-043 — `commitWorkspaceProjectAssetImport`

Signature: `(workspace, catalogRecord, sourceBytes, mime, projectAssetId, commandId,
signal?) => Promise<ProjectCheckpointReceipt | null>`.

Candidate-first transaction for one catalog import or reimport. It copies and hashes
the source, builds AX-PRJ-039's exact envelope edit, constructs an exact replacement
blob owner containing only the resulting envelope's descriptors, commits the journal
command/checkpoint, and only then swaps ownership. Any hash, validation, allocation,
fence, checkpoint, abort, or concurrent-close failure destroys the candidate and
leaves the published project and blob owner unchanged. Inputs: source `0..268435456`
bytes; MIME per AX-PRJ-033; UUIDv7 project asset and command IDs. Output is the
checkpoint receipt, or null when browser persistence is unavailable. O(n+b) time and
O(b) temporary bytes for n descriptors and b live source bytes.

## AX-PRJ-044 — `copyWorkspaceProjectBlob`

Signature: `(workspace, sha256) => Uint8Array`. Returns an independent exact copy of
one project-owned source blob. Lowercase SHA-256 only; missing, closed, or foreign
workspace rejects. O(blob bytes) time and output memory.

## Revised production contracts AX-PRJ-026–030

The workspace exclusively owns a ProjectBlobStore. New creates an empty owner; Open
decodes canonical JSON only when it declares no blobs, otherwise AXIOMPKG v1; Save
always emits deterministic AXIOMPKG when blobs exist; replacement and Close destroy
the displaced owner. Failed New/Open never disturb current ownership. IndexedDB
checkpoint restoration of blob-bearing projects remains gated on the immutable
sidecar functions below.

## AX-PRJ-045 — `stageProjectSessionBlob`

Signature: `(session, descriptor, bytes, signal?) => Promise<void>`. Requires a live
writable session, exact `{sha256,byteLength,mime}`, `0..268435456` independently copied
bytes, matching length and SHA-256, and an un-aborted signal. It idempotently writes
the immutable project-scoped record under the current writer fence before manifest
checkpointing. Existing exact bytes succeed without rewrite; any metadata/content
conflict, stale fence, digest failure, abort, or closed/read-only owner rejects. The
record is unreachable until a later head publication and therefore safe after partial
failure. O(bytes) hash/readback time and one persistent byte copy.

## AX-PRJ-046 — `restoreProjectBlobStore`

Signature: `(store, envelope, sha256Adapter, signal?) => Promise<ProjectBlobStore>`.
Reads exactly the envelope's strict digest-ordered descriptors from its project scope,
bounded to each declared length, republishes through AX-PRJ-033 to reverify digest and
ownership, and returns an exact fresh owner. Empty manifests allocate no blob bytes.
Missing, altered, additional-field, length/MIME/digest, abort, store-close, or project
identity failures destroy the candidate and publish nothing. O(total live bytes).

`readIndexedDbProjectBlob` remains a private bounded platform operation used only by
AX-PRJ-046. `cleanupIndexedDbProjectBlobs` remains a later advisory reachability pass,
never on the commit critical path.

The sidecar uses one content-addressed object store. Blob publication precedes the
existing fenced head CAS: interruption may create an unreachable blob but cannot
publish an envelope whose content is absent. This preserves recovery while avoiding
whole-bundle rewrites for ordinary scene edits.

AX-PRJ-045/046 pass exact copy, duplicate, digest mismatch, read-only, closed,
missing, tampered, portable reload, and full-suite tests. Chromium persisted and
writer-fenced an 8 MiB source in 131.7 ms, restored and rehashed it in 66.3 ms,
emitted an 8,389,624-byte portable bundle, and reported strict durability support.
