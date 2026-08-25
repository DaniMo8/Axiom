# Project asset bundle persistence research

Status: COMPLETE — FORMAT SELECTED, IMPLEMENTATION NOT STARTED  
Updated: 2026-08-07

## Problem

Axiom's asset catalog retains imported GLB bytes in memory, while `.axiom` currently
serializes only the canonical project envelope. `ProjectEnvelope.blobs` contains
descriptors but no bytes. Consequently an imported prefab cannot survive New/Open,
reload, or transfer to another machine. Production prefab integration is blocked until
asset bytes and project metadata share one verified persistence boundary.

## Primary sources

- W3C File API: <https://www.w3.org/TR/FileAPI/>. `Blob` is immutable ranged binary
  data; `slice`, `stream`, and `arrayBuffer` provide bounded access without base64.
- IndexedDB 3.0: <https://www.w3.org/TR/IndexedDB/>. Read/write transactions are
  atomic over fixed store scopes, accept Blob/binary structured-clone values, and
  expose durability hints. Strict durability remains appropriate for user saves;
  relaxed durability is suitable only for reconstructible caches.
- WHATWG File System: <https://fs.spec.whatwg.org/>. Writable file streams support a
  close/commit boundary, but availability and permission are browser-dependent, so
  download fallback remains mandatory.

## Alternatives

1. Base64 inside canonical JSON. Rejected: ~33% size inflation, large transient UTF-16
   strings, poor range access, and the existing 64 MiB manifest ceiling.
2. Separate loose asset files. Rejected as the primary format: paths and permissions
   are not portable, direct-file mode cannot silently regain access, and scene/project
   atomicity is lost.
3. ZIP. Deferred: implementing compression, CRC, ZIP64, hostile central-directory
   validation, and streaming correctly adds unrelated complexity; stored ZIP entries
   offer little over a purpose-built container.
4. Deterministic chunked `.axiom` bundle. Selected. Canonical JSON remains the schema
   authority; verified raw blobs follow it without text expansion.

## Selected AXIOMPKG v1 format

All integers are unsigned little-endian. The 32-byte header contains eight ASCII bytes
`AXIOMPKG`, version `1` u32, manifest byte length u32, blob count u32, flags u32
(zero), and total byte length u64. Canonical UTF-8 manifest bytes follow immediately,
then zero padding to eight-byte alignment. Blobs follow in the exact lexicographic
SHA-256 order already required by a normalized envelope, each followed by zero padding.
Offsets are derived from manifest byte length and descriptor byte lengths; no second
directory can disagree with the manifest.

The manifest stays within 64 MiB. Blob count is `0..262144`; each is `0..256 MiB`;
bundle total is initially capped at 1 GiB and JavaScript safe-integer bounds. Decoder
verifies magic/version/flags/total, canonical manifest re-encoding, descriptor order,
padding zeros, exact end, and SHA-256 of every blob before publication.

Legacy canonical-JSON `.axiom` files remain readable as envelope-only projects. New
Save emits AXIOMPKG even with zero blobs. A bundle is deterministic: equal envelope and
blob bytes produce byte-identical output.

## Ownership and atomicity

An immutable project blob store owns one byte copy per digest, deduplicated across
assets. A project asset entry references `{ sourceKey, sourceHash, recipeHash,
artifactKey, blobSha256, mime }`; its durable section ID remains UUIDv7. Import commits
catalog record, blob store, and project command only after all hashes validate. Until a
single cross-owner transaction exists, the UI must roll back candidates explicitly and
must not expose Save success.

New/Open builds candidate envelope and blob store off-authority. Only after complete
verification may the workspace, catalog, generator source provider, and renderer switch
as one scene-flow transaction. Save snapshots the matching envelope/blob generations;
any concurrent reimport makes the encode stale and rejects.

## Novel improvements

- Content-addressed order makes deterministic output and deduplication the same rule.
- Derived offsets remove an attackable redundant directory.
- A manifest-first stream permits early schema/limit rejection before allocating
  hundreds of MiB of blob storage.
- A two-generation blob-store checkpoint can reuse the existing project checkpoint
  fencing so autosave never points at uncommitted bytes.
- Future range-backed lazy assets can retain Blob slices instead of copying full files;
  the v1 logical format does not depend on that optimization.

## Required gates

- Empty, one, duplicate-content and maximum-boundary bundles; byte determinism.
- Truncated/extended/header/version/flags/length/order/padding/digest/canonical attacks.
- SHA adapter rejection and mutation; cancellation at every blob; no partial owner.
- Legacy JSON compatibility; direct-file and HTTP; Chromium memory/performance.
- Import/reimport rollback, deduplication, New/Open/Save/reload, quota/private mode,
  crash/checkpoint recovery, standalone build, and hostile native file input.
# 2026-08-07 persistence-boundary review

The production checkpoint currently owns canonical envelope bytes only (64 MiB),
while imported GLB bytes live only in the AssetImportManager. Therefore Save/reload
cannot yet preserve imported assets. IndexedDB 3 transactions are atomic across a
fixed set of object stores, but transaction lifetime is event-loop sensitive and
durability is a user-agent hint. A large blob must not be repeatedly cloned into every
scene checkpoint.

Decision: use immutable SHA-256-addressed blob records plus the existing two-generation
manifest/head recovery. Stage and verify missing blobs before the fenced head CAS.
A crash before the CAS leaves harmless unreachable content; a successful head can
only reference already verified content. Deduplication makes reimport and repeated
checkpoints proportional to changed bytes. Save/Open continue to use deterministic
AXIOMPKG v1 for portable single-file exchange.

Rejected: embedding every blob in every autosave generation (write amplification and
peak-memory spikes); base64 JSON (33% expansion); publishing the envelope before blob
storage (recoverable head could reference absent content); mutable per-asset keys
(reimport races and destroys deduplication).

Novel extension: treat unreachable records as a bounded grace cache rather than
eagerly deleting them. Undo/reimport can resurrect identical content without I/O,
while advisory mark-and-sweep uses both retained checkpoint manifests as roots.

Primary evidence: W3C IndexedDB 3 defines transactions as atomic operations over a
fixed object-store scope and exposes strict/relaxed durability hints; MDN documents
structured-clone Blob/typed-data storage, same-origin persistence, transaction
lifetime, and the possibility of relaxed completion before physical flush.

Measured Chromium evidence: 8 MiB immutable source stage + fenced manifest commit
131.7 ms; cold store reopen + full SHA-256 restore 66.3 ms; exact bytes; strict
durability available. The sidecar avoids the 8 MiB payload in later scene-only
checkpoint generations while AXIOMPKG retains single-file portability.
