# Project-v2 schema-owned closure enumerator audit — 2026-08-25

Status: read-only architecture audit; no approval, publication or production
change.

## Governance warning

The required `npm run catalog:validated:verify` check failed before discovery:

```text
RangeError: AX-AST-135 evidence is stale:
src/assets/asset-package-rights-evidence.ts
```

Accordingly, “approved” below means a checked-in claim in
`Documentation/APPROVED_FUNCTIONS.md`, not a freshly verified approval assertion.
Governance recovery/revalidation is required before production composition or a
new request may rely on catalog status.

## Executive finding

Axiom already has a strong checked-in Project closure compiler and one partial
Scene enumerator. It does **not** have complete schema-owned enumerators for exact
Game, Scene, Asset and Data document owners, and it has no schema-owned blob-use
enumeration. Current APIs cannot construct the complete native Project-v2 typed
closure required by the composition-root contract without caller-authored edges,
legacy payload heuristics, or new code.

The smallest missing capability is a versioned nominal **domain schema
enumerator registry plus exact enumeration owner**. Existing AX-PRJ-140/141 can
remain a downstream compatibility projection/gate, but their edge model is too
narrow to be the final enumeration authority because it lacks reference semantic,
required/optional policy and source-document revision.

## Reusable checked-in APIs

| Contract | Function/file | Reusable authority | Limitation |
| --- | --- | --- | --- |
| AX-PRJ-136/137 | `validateProjectStableId`, `projectStableIdKey`; `src/project/project-domain-identity.ts` | Exact stable typed IDs and deterministic typed keys | Does not enumerate IDs from schemas |
| AX-PRJ-140 | `createProjectReferenceClosure`; `src/project/project-reference-closure.ts` | Owns up to 300,000 typed resources and 1,000,000 explicit edges; rejects duplicate/raw-ID collisions and missing sources; computes missing-target/illegal-direction findings and a revision-fenced digest | Caller supplies resources/edges; no schema provenance, semantic, optionality, source-document revision or blob uses |
| AX-PRJ-141 | `assertProjectReferenceClosure`; same file | Requires no findings and exact four-domain revision fence | Trusts that AX-PRJ-140 input enumeration was complete |
| AX-WLD-001/002/003 | `createComponentSchemaRegistry`, `resolveComponentSchema`, `validateSceneComponentRecord`; `src/world/component-schema-registry.ts` | Bounded contiguous component kind/version registry; known component payload validation; `entity` field type identifies some typed references | Registry has no enumeration callback/descriptor for Project edges or blobs; field types omit Asset/Data/Scene/blob references |
| AX-WLD-062/064 | `validateWorldSceneAuthorityV2`, `decodeWorldSceneAuthorityV2`; `src/world/world-scene-authority-v2.ts` | Exact bounded Scene-v2 document plus complete stable Component identity ledger | Does not alone enumerate payload references or blobs |
| AX-WLD-067 | `createWorldSceneReferenceResources`; same file | Deterministically emits Scene, Entity and Component resources and structural Scene→Entity→Component ownership edges | Omits parent links and all schema-declared component payload references; emits no blob uses |
| AX-ADB-013/014 | `publishAssetCatalogRecord`, `readAssetCatalogSnapshot`; `src/assets/asset-catalog.ts` | Bounded Asset records, stable Asset IDs, source/recipe/artifact hashes and complete acyclic Asset dependency IDs; 4,096 entries, 65,536 configured edges, 256 dependencies/record | No ProjectReferenceResource/Edge adapter; `sourceHash`/`artifactKey` are not contracted as complete Project blob-use enumeration |
| AX-GSC-001–007 | generic schema compile/validate/copy/migrate/encode/decode/destroy; `src/game-data/generic-schema.ts` | Bounded versioned Data schema and canonical typed value validation; `reference` descriptor carries a namespace and nullable policy | No walker emits typed Project targets/field paths; namespace is not mapped to `ProjectStableIdKind`; no owning Data-record revision in output |
| AX-GSP-001/002 | generic schema definition encode/decode; `src/game-data/generic-schema-persistence.ts` | Portable version-1 schema bytes, bounded at 16 MiB | Persists definitions, not record/resource/reference enumeration |
| AX-PRJ-032–036 | Project blob store create/publish/copy/snapshot/destroy; `src/project/project-blob-store.ts` | Content-addressed verified byte owner and sorted metadata snapshot | Owns available blobs, not which document field reaches each blob |
| AX-PRJ-005 | `sha256ProjectBytes`; `src/project/project-digest.ts` | Caller-byte isolation and exact 32-byte adapter output for canonical enumeration digest | Platform composition must still govern that the adapter is SHA-256 |

These should be composed, not replaced, after catalog governance is healthy.

## Domain coverage

### Game — missing

No production Game document schema/version registry was found. Game documents are
still primarily normalized/migrated Project payloads and query adapters. No
approved function accepts an exact Game document owner and emits its Game/Scene/
Asset/Data typed targets, stable field paths, required/optional policy or blob
uses. `project-runtime-input-trace.ts` still reads entry information from generic
payload structure and is not a schema enumerator.

Required adapter families include Game roots/subdocuments, scene flow, objectives,
input/actions, AI/event graphs, HUD/audio/localization and build entry references.

### Scene — partial only

AX-WLD-067 is the only direct producer of `ProjectReferenceResource[]` and
`ProjectReferenceEdge[]`. It correctly covers structural Scene, Entity and
Component ownership. It does not inspect component schemas and therefore misses
entity-reference fields validated by AX-WLD-003, as well as Asset, Data, Scene,
audio/material/animation and blob references.

`world-scene-session.ts` has a private recursive `collectReferences` used by
delete preview. It searches every string for membership in a target set rather
than following declared schema fields. It has no Project contract ID and must not
be promoted into native closure. AX-WLD-054 `resolveWorldPartitionReferences`
classifies loaded/missing partition entities for one feature but does not emit
canonical Project edges.

### Asset — adaptable metadata, missing enumerator/blob authority

The Asset catalog already owns a strong stable dependency graph. An adapter can
map each record to `{kind:"asset", value:assetId}` and each dependency to an
Asset→Asset edge with a canonical `/dependencyIds/<typed-id>` path. No approved
function currently performs that mapping or binds it to an exact Asset document
revision/schema version.

`sourceHash`, `recipeHash` and `artifactKey` are verified/derived within Asset
workflows, but there is no schema contract declaring which are Project bundle
blob uses, their role/MIME, or whether derived artifacts must be included versus
reproducibly rebuilt. The BlobSet cannot infer reachability from these names.

### Data — schema primitive exists, enumeration missing

Generic Schema's `reference` descriptor is the best existing basis for a Data
enumerator. A new walker could traverse the exact schema and validated record in
lockstep, producing a stable JSON-pointer-like path and explicit nullable policy.
Today no approved walker exists, namespaces do not map to exact typed ID kinds,
and native Data schema/record document-owner integration is incomplete.

AX-FLG-008 `findCampaignFlagReferences` scans text with `includes`; it is useful
creator tooling but violates the native rule against string/key heuristics and
cannot establish closure.

## Adjacent reference systems that are not substitutes

- AX-REF-001–005 in `src/game-data/reference-finder.ts` compile/query explicit
  edges over a separate ontology (`world`, `event`, `narrative`, `hud`, etc.).
  They detect unknown catalog targets but do not enforce Project's Game/Scene/
  Asset/Data direction matrix, use `ProjectStableId`, bind domain revisions, or
  prove schema completeness.
- AX-LCT-008 and AX-CAP-007 compose localization/caption edges for diagnostic
  catalogs. Their sources/targets are not native Project document identities.
  They may inform schema-specific adapters but cannot be fed directly to
  AX-PRJ-140 without a governed identity mapping.
- Legacy `project-workspace.ts` checks `payload.blobSha256`, and the private Scene
  delete collector scans arbitrary strings. Both are heuristics, not reusable
  closure authority.

## Existing direction and limits

AX-PRJ-140 currently enforces:

- Game → Game, Scene, Asset or Data;
- Scene → Scene, Asset or Data;
- Asset → Asset only;
- Data → Data only.

It supports the stable kinds Game-document, Scene, Entity, Component, Asset,
Data-schema and Data-record; rejects duplicate typed resources and duplicate raw
values; requires every edge source to exist; reports missing targets and illegal
directions; and binds the exact four domain revisions into its digest.

Current ceilings are 300,000 resources, 1,000,000 edges and 512 characters per
field path. Scene-v2 allows up to 256,000 component identities and 64 MiB canonical
authority bytes. Component registries allow 4,096 schemas, 256 fields/schema and
8 MiB canonical registry bytes. Asset catalogs cap at 4,096 records, configured
maximum 65,536 edges and 256 dependencies/record. Generic schemas cap descriptor
depth at 32, 4,096 descriptor nodes, arrays at 100,000 values and canonical bytes
at 16 MiB.

These limits are individually useful but not an aggregate Project allocation or
worker/cancellation policy.

## Smallest missing capability request

Proposed narrow request: **native Project domain schema enumeration owner**. It
should not replace AX-PRJ-140, domain document owners or BlobSet.

### Registry contract

Create one nominal immutable registry keyed exactly by
`{domain, schemaId, schemaVersion}`. Each registered adapter declares:

- exact supported document ID kinds and root/non-root policy;
- canonical document decoder/validator owner it consumes;
- pure bounded resource, reference and blob-use enumeration functions;
- compatibility/opaque behavior for unknown versions;
- per-document count/depth/byte/time budgets and cancellation checkpoints.

Duplicate, overlapping or non-contiguous registrations fail. Adapters are
approved code, never callbacks loaded from Project bytes.

### Enumeration owner

One cold boundary consumes the exact four nominal DomainSnapshotOwners and the
authentic registry. For every document it emits and privately owns canonical:

```text
resource = { id, owningDocumentId, documentRevision, schemaId, schemaVersion }
reference = {
  source, target, sourceDocumentId, sourceDocumentRevision,
  fieldPath, semantic, policy: required | optional
}
blobUse = {
  sourceDocumentId, sourceDocumentRevision, fieldPath,
  sha256, role, mimeConstraint, policy: required | optional
}
```

It binds Project ID, all four domain revisions/index digests, registry digest and
an enumeration digest. It retains O(1) typed-resource lookup and canonical
per-domain enumeration. Unknown critical schemas, stale owners, missing adapters,
duplicate typed/raw IDs, conflicting blob constraints, excessive output or
adapter disagreement fail before publication. Unknown optional opaque documents
round-trip but make edit/Play/Build closure honestly unavailable.

### Composition with existing closure

The Project composition root then:

1. consumes the enumeration owner and exact BlobSet owner;
2. checks required/optional blob uses against verified blob bytes and metadata;
3. projects resources/references into AX-PRJ-140;
4. calls AX-PRJ-141 with exact Domain revisions;
5. verifies the richer enumeration digest and BlobSet reachability remain bound;
6. retains both owners because AX-PRJ-140's narrower projection cannot recover
   semantic/optionality/source-revision/blob authority.

### Initial adapter order

1. Scene-v2 structural adapter reusing AX-WLD-067, extended through
   AX-WLD-001/002 schemas for declared component fields.
2. Asset catalog adapter reusing AX-ADB-014 and exact Asset document ownership.
3. Data generic-schema adapter reusing AX-GSC-001–006.
4. Game registry/adapters after its native document schemas are contracted.

Each adapter needs independent schema fixtures, hostile inputs, getter-count-zero,
permutation determinism, exact maximum/maximum-plus-one, worker/cancellation,
and comparison to a slow oracle. Cross-domain tests must exercise every allowed
and forbidden direction, optional missing targets, duplicate raw IDs, stale
revisions, BlobSet missing/extra/conflicting blobs and unknown schema versions.

## Disposition

Do not implement a universal JSON walker or let the Project coordinator accept
caller-authored clean-looking edges. Reuse AX-WLD-067, Asset catalog snapshots,
Generic Schema validation, Project stable IDs, Blob store and AX-PRJ-140/141 only
behind governed schema adapters. After catalog recovery, discovery should confirm
that no newer compatible request exists; if none does, create the narrow
enumeration-owner request above. No production imports or approval claims follow
from this audit.
