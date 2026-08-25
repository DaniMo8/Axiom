# AGGEVID1 contract correction — 2026-08-25

Status: required contract amendment research. This document does not change the
request, candidate, transition, approval, publication, adoption, or catalog.

## Why the current contract cannot advance

`AX-REQ-20260824-AGGEVID1` correctly requires one complete aggregate release
identity and forbids direct evidence-hash authority. Its current signature,
`createAggregateEvidenceReleaseAuthority(digest)`, nevertheless accepts an
arbitrary caller callback. A frozen function is not authenticated platform hash
authority. The initial candidate also accepted structural path/hash references,
returned forgeable structural release values, retained no proof that referenced
bytes had been checked, and used two-space-indented JSON plus a trailing newline
without naming that byte encoding as a versioned contract.

Attempt 0002 corrected nominal return authority and recomputed hashes from owned
bytes, but independent review found five P1 blockers: proportional copying before
aggregate rejection, prohibited retained source bytes, unsafe portable paths,
unreconciled cross-release output collisions, and a new incompatible compact
canonical encoding.

## Corrected boundary

The replacement contract should be conceptually:

```text
createAggregateEvidenceReleaseAuthority(platformHashOwner, publicationByteOwner)
  -> loadAggregateRelease(descriptor)
  -> bindProjectLockHandoff(releaseOwner, projectLockSnapshotOwner)
```

Both dependencies are nominal owners captured by the approved factory. There is
no public callback, file resolver, register/replace hook, path-to-bytes function,
or overload accepting a precomputed aggregate digest. The publication-byte owner
must provide exact bounded read leases for the reviewed `P-final`, `P-template`,
output, and evidence artifacts. A Project-lock handoff must bind an authentic
Project lock snapshot/revision owner rather than caller-supplied Project ID and
revision strings. It still does not mutate the Project.

An isolated Node experiment may use `node:crypto` and direct owned byte inputs to
test semantics. That is an oracle, not the production dependency boundary.

## Byte-exact aggregate format

Until a separately versioned migration is approved, AGGEVID1 must use the byte
encoding already staged by the governed candidate:

- JSON objects are constructed in their contracted property order;
- indentation is exactly two spaces;
- line endings are LF;
- one LF follows the closing JSON token;
- releases and each output inventory are code-unit sorted by their stable keys;
- numbers, if later introduced, require their own canonical numeric contract.

The aggregate format/version must name this encoding. Compact recursively sorted
JSON is not byte-compatible and cannot silently replace it.

## Preflight, ownership, and paths

Before copying, hashing, stringifying, or allocating proportional output, the
loader descriptor-scans exact ordinary records/arrays and proves with safe
integer arithmetic:

- 1–256 release rows;
- no more than 4,096 aggregate output inventory rows under the current request
  budget (not 4,096 per release);
- individual and aggregate artifact-byte ceilings;
- conservative worst-case canonical UTF-8 size ceilings; and
- exact dense-array shape without getters, symbols, adornment, sparse indexes,
  shared/resizable storage, subclasses, or detached input.

After successful verification the owner retains only bounded canonical IDs,
hashes, paths, counts, and inventory rows. Source, evidence, template, publication,
and output bytes are released before issuance and cannot be copied back.

Portable paths are NFC UTF-8 relative paths. Reject empty/dot/dot-dot segments,
absolute and drive/URI forms, backslashes, colon, NUL/C0/C1 controls, bidi
controls, BOM, unpaired surrogates, Unicode noncharacters, Windows reserved
components, and components ending in space or dot. Cross-release reuse of one
output path is allowed only when its exact hash is identical; conflicting hashes
block the complete aggregate. Receipts distinguish total inventory rows from
unique output paths.

## Evidence required before verification

1. Golden byte fixtures pin the exact evidence and aggregate encodings.
2. Exact-limit and maximum-plus-one tests prove rejection before proportional
   allocation and zero retained source bytes after every outcome.
3. Hostile path, getter, prototype, symbol, typed-array, detached/shared/resizable,
   mutation, duplicate, mixed-release, substitution, and collision matrices pass.
4. Independent oracles recompute every artifact, evidence, and aggregate hash.
5. The unchanged cold budget is measured in 30 fresh processes at 256 releases
   and 4,096 total output rows. A failure remains evidence; it does not authorize a
   baseline change.
6. An independently reviewed production attempt replaces direct bytes with the
   authentic platform-hash/publication-byte owners and binds an authentic Project
   lock snapshot owner.
7. Only a complete append-only attempt may enter ordinary gates, independent
   approval, atomic publication, and per-Project adoption. Adoption never retries
   the originating game command.

## Downstream dependency

Only the authentic adopted aggregate-release/Project-lock owner may issue the
proposed `AdoptedProjectSchemaRegistryOwner`. Neither an AGGEVID experiment owner,
a structural lock DTO, nor a digest-shaped wrapper may seed native Project-v2
schema enumeration. The Project provenance-policy owner remains a separate
authority and lifecycle dependency.
