# Project-v2 schema adapter registry and enumeration owner contract — 2026-08-25

Status: incident-era research contract only. This document is not a capability
request, candidate implementation, approval, publication, adoption, or authority
for a production import.

## Governance fence

`npm run catalog:validated:verify` currently reports stale AX-AST-135 evidence.
Consequently this design may preserve research, but must not assign a request ID,
infer catalog completeness, implement production code, or enter lifecycle gates.
After governance recovery, repeat discovery for compatible approved and open,
rejected, replaced, and retired requests before creating any durable request.

## Decision

The smallest missing boundary is two cooperating nominal owners:

1. a versioned `ProjectSchemaAdapterRegistryOwner`, issued only from adopted
   adapter releases by a trusted host resolver; and
2. a one-shot `ProjectSchemaEnumerationOwner`, produced from the exact Game,
   Scene, Asset, and Data snapshot owners plus that registry.

The registry proves which code may interpret each schema. The enumeration owner
proves what the exact revision-fenced documents declared. Neither replaces the
domain owners, BlobSet owner, AX-PRJ-140/141, or the composition root.

There is deliberately no public `register(callback)` escape. Project bytes,
plugins, UI callers, agents, and games cannot install enumeration code.

## Nominal authority and issuance

All owner authenticity is module-private (for example, a private `WeakMap` of
instances to state). Frozen shape, symbol, constructor name, and user-supplied
digest are not proof of ownership.

Conceptual trusted bootstrap only:

```ts
issueProjectSchemaAdapterRegistryOwner(
  adoptedAdapterReleaseSetOwner,
  trustedArtifactResolver,
  platformSha256Owner
): Promise<ProjectSchemaAdapterRegistryOwner>
```

- `adoptedAdapterReleaseSetOwner` is an authentic Project lock/release owner,
  not an array of descriptors.
- The resolver accepts exact adopted artifact and evidence hashes and returns
  host-owned code. It never accepts a caller callback, module path, URL, Project
  payload, or mutable registry object.
- Each binding is exactly `{domain, schemaId, schemaVersion,
  adapterContractVersion, adapterArtifactHash, capabilityEvidenceHash}`.
- Duplicate or overlapping keys fail. Sparse schema versions are allowed only
  when every supported version has an explicit binding; no nearest-version or
  latest-version fallback exists.
- Registry digest is over a canonical sorted binding table and its own contract
  version. Public inspection exposes copied scalar metadata, never adapters.
- No public registration, replacement, unregister, or test hook exists. Tests
  receive a separate fixture issuer that cannot be imported by production.

## Adapter contract

An adapter is pure, bounded, deterministic host code. It receives one document
at a time inside the enumeration worker.

### Exact input

```ts
type AdapterInput = {
  projectId: ProjectId;
  domain: "game" | "scene" | "asset" | "data";
  domainRevision: Revision;
  domainIndexDigest: Sha256;
  documentId: ProjectStableId;
  documentRevision: Revision;
  documentGeneration: number;
  schemaId: string;
  schemaVersion: number;
  canonicalPayloadDigest: Sha256;
  canonicalPayloadByteLength: number;
  canonicalPayloadLease: WorkerOwnedByteLease;
  cancellation: HostCancellationCheckpoint;
};
```

The input is constructed from an authentic DomainSnapshotOwner. The payload
lease is an isolated worker-owned copy/transfer, never a view into retained
owner bytes. Scalars are revalidated before dispatch. An adapter cannot change
the document ID, schema tuple, revision, generation, digest, or length.

### Exact output

```ts
type AdapterOutput = {
  resources: readonly {
    id: ProjectStableId;
    owningDocumentId: ProjectStableId;
    fieldPath: CanonicalFieldPath;
    resourceRole: string;
  }[];
  references: readonly {
    source: ProjectStableId;
    target: ProjectStableId;
    fieldPath: CanonicalFieldPath;
    semantic: string;
    policy: "required" | "optional";
  }[];
  blobUses: readonly {
    source: ProjectStableId;
    sha256: Sha256;
    fieldPath: CanonicalFieldPath;
    role: string;
    mimeConstraint: CanonicalMimeConstraint;
    policy: "required" | "optional";
    provenancePolicy: CanonicalProvenancePolicy;
  }[];
};
```

The host copies and validates output before the adapter returns control. Index
accessors are rejected without invocation; proxies are rejected where the
platform can identify them and otherwise isolated behind structured-clone/worker
boundaries. No output object or byte view is retained. The host adds the exact
source document ID/revision/schema tuple to every record, canonical-sorts it,
and computes per-document digests. An adapter cannot supply those digests.

Every resource/reference/blob source must be the document itself or a resource
declared by that same document. Duplicate output records, conflicting resource
owners, non-canonical paths, undeclared sources, and output beyond the declared
adapter budget fail the whole attempt.

## Unknown schema and version policy

Criticality is immutable schema-family policy from the adopted release/domain
contract. It is never chosen by the document or invocation caller.

- **Unknown critical schema/version:** retain the source owner unchanged and
  publish only a blocked enumeration result with an exact finding. Edit, Play,
  Build, export, and composition are unavailable. Never try a nearby version.
- **Unknown optional schema/version:** retain and round-trip exact opaque bytes,
  emit an `opaque-optional-schema` finding, and mark reference/blob completeness
  unavailable. It must not be represented as zero outgoing uses. A reachable
  opaque document blocks Play/Build/export. An explicitly excluded, unreachable
  optional extension may remain preservable only under a separately adopted
  target policy.
- **Known adapter rejection:** invalid canonical document, adapter disagreement,
  timeout, crash, or budget breach blocks enumeration; it does not degrade to
  opaque or invoke another version.

The blocked result is nominal and diagnostic-only; it cannot be passed to the
clean composition gate.

## Enumeration-owner input fences

```ts
enumerateProjectSchemaClosure(
  gameOwner,
  sceneOwner,
  assetOwner,
  dataOwner,
  registryOwner,
  limitsOwner,
  cancellationOwner
): Promise<ProjectSchemaEnumerationOwner | BlockedEnumerationOwner>
```

Before any adapter runs, require exactly one authentic owner for each domain,
the same Project ID, exact current domain revision and index digest, and no owner
already reserved, consumed, destroyed, or detached. Recheck all fences before
publication. A concurrent revision change invalidates the attempt; it never
publishes a stale owner or retries automatically.

Enumeration is failure-atomic: reserve all inputs in stable domain order, release
all reservations on failure/cancel, and consume nothing until every validation
and digest succeeds. The clean owner privately retains or jointly consumes the
exact source owners according to the later composition transaction contract.

## Global validation

After per-document validation, merge canonical records and enforce globally:

- typed resource IDs are unique;
- every raw `id.value` is unique across all kinds and all four domains;
- every reference source exists and belongs to its declared source document;
- a missing required target blocks; a missing optional target is a stable
  diagnostic and readiness policy input, never silently removed;
- legal directions are Game to Game/Scene/Asset/Data, Scene to
  Scene/Asset/Data, Asset to Asset, and Data to Data;
- every blob use has a valid SHA-256, canonical role/MIME constraint, and
  provenance policy; conflicting constraints for one digest block;
- only schema-emitted blob uses can establish reachability. Field names,
  arbitrary strings, legacy `blobSha256` keys, or available BlobSet entries do
  not create uses.

The owner binds Project ID; four domain revisions and index digests; registry
contract/digest; canonical resource, reference, blob-use and finding digests;
and the aggregate enumeration digest. Inspection returns defensive copies and
O(1) lookup results. It never returns callbacks or mutable retained records.

Provenance is an obligation, not caller text. A blob use specifies an adopted
policy (for example exact imported-source lineage or reproducible derived-product
recipe). The later composition root must verify it against the authentic BlobSet
and provenance owners. This boundary does not manufacture provenance.

## Bounds, worker, cancellation, and memory

Initial research ceilings, to be validated rather than promoted as baselines:

| Item | Ceiling |
| --- | ---: |
| Registry bindings | 4,096 |
| Documents | 262,144 |
| Resources | 300,000 |
| References | 1,000,000 |
| Blob uses | 1,000,000 |
| Unique reachable blob digests | 262,144 |
| Canonical field path | 512 UTF-8 bytes |
| One canonical document | 16 MiB (stricter domain cap wins) |
| Enumeration index memory | 64 MiB target; fail before unsafe allocation |

Adapters additionally declare per-document resource/reference/blob-use, depth,
decoded-byte, and checkpoint ceilings. The host checks counts before allocation
and uses checked integer arithmetic. Exact-maximum and maximum-plus-one fixtures
are mandatory.

Enumeration runs off the UI thread in a governed worker. Byte leases are copied
or transferred so adapter code never observes retained-owner storage. Check
cancellation before and after each document and at least every 4,096 emitted
records or 4 MiB processed, whichever occurs first. Cancel/worker crash/timeout
releases reservations, destroys partial state, publishes no owner, ignores late
messages, and never automatically retries.

Research targets: cancellation acknowledgement P95 <= 50 ms and maximum
100 ms; UI main-thread stall P95 <= 16.67 ms and maximum 50 ms. Required scale
evidence covers 1k, 10k, 100k, and 1M references, with peak/RSS, retained heap,
worker transfer/copy cost, cancellation latency, and deterministic digest. A
slow independent oracle must match sampled and hostile fixtures.

## Required hostile evidence

- forged frozen owner/registry/output shapes and arbitrary valid-looking hashes;
- getter-count-zero arrays for domain documents and all adapter output arrays;
- post-call mutation, detached/shared buffers, proxy/thenable behavior;
- duplicate typed ID, cross-kind raw-ID collision, missing source/target, and
  every allowed and forbidden domain direction;
- stale Project/domain/document revision, generation, or index digest;
- unknown critical and optional schema/version, version substitution attempts,
  adapter crash/hang/cancel and late result;
- missing/extra/conflicting blob use, MIME, role, and provenance obligations;
- permutations, locale/time-zone changes, repeated runs and worker counts;
- 1k/10k/100k/1M scale, exact limits, maximum-plus-one, and allocation failure.

## Non-goals and next governed step

This boundary does not decode schemas generically, scan JSON, resolve BlobSet
equality, compile AX-PRJ-140, approve adapters, publish a request, or authorize
production use. It intentionally leaves domain-specific adapter implementations
and transactional composition to separate governed work.

After catalog recovery: repeat discovery; reconcile overlap; create a narrow
request only if still missing; contract domain adapters in Scene, Asset, Data,
then Game order; implement an isolated experiment; and independently verify the
hostile, determinism, worker, cancellation, memory, and performance evidence.
