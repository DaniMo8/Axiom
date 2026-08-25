# Native Project snapshot v2 independent review — 2026-08-25

Scope: read-only lifecycle review of `experiments/native-project-snapshot-v2`
against `R1_PROJECT_V2_COMPLETION_PROGRAMMER_AUDIT_2026-08-24.md`. This review
does not approve the experiment and does not change production, lifecycle, or
TODO authority.

## Conclusion

The experiment is useful schema research, but is **not lifecycle-eligible**.
It owns a canonical metadata snapshot and recomputes four descriptor-index
digests. It does not own or verify document payloads, blobs, reference edges,
capability requirements/evidence, migration evidence, or a complete descriptor
projection. It must remain isolated research and must not be used by Open,
Save, Play, Build, export, or standalone output.

## P1 findings

### 1. Scalar digest claims are not verified against their authorities

`payloadHash`, document byte length, blob hash/length, blob-index digest,
reference-index digest, reference-closure digest, requirement digest, lock
evidence hash, parent checkpoint digest, migration source hash, and migration
receipt digest are only shape-checked. The snapshot contains none of the bytes,
edges, requirement records, evidence records, checkpoint bytes, or migration
receipt bytes needed to recompute them. Therefore `validateNativeProjectSnapshotV2`
cannot establish content integrity or clean closure. Only each domain's
`indexDigest` is recomputed over its root and document descriptor metadata.

Smallest correction: define separate nominal owners for package/document bytes,
blob bytes, reference closure, capability closure/evidence, checkpoint lineage,
and migration receipt; consume those owners once at the native snapshot boundary
and recompute every digest and length. Until then, name and document this value
as an unverified metadata index, not a complete native Project authority.

### 2. PRJDOC composition silently drops non-root descriptors

The snapshot admits Scene `entity`/`component` and Data `data-record`
descriptors, but `createNativeSnapshotDescriptorAuthority` filters every domain
to Manifest roots before calling PRJDOC01 (lines 246–250). The test at lines
68–79 codifies the loss: two Scene descriptors become one. PRJDOC01 is
root-descriptor authority by contract and cannot be broadened to non-root kinds;
the composition therefore proves only root closure, not the experiment's full
document closure.

Smallest correction: retain PRJDOC01 strictly as the root projection and add a
distinct governed native document-descriptor owner covering every permitted
document kind, with exact closure and O(1) typed lookup. Tests must assert that
no descriptor disappears across that boundary.

### 3. Migration provenance is forgeable and migration revision is fabricated

For a v1 source, validation merely requires two syntactically valid hashes
(lines 191–197). It does not verify the v1 bytes, migration plan/receipt bytes,
source/result hashes, preserved IDs, collision repairs, parity, or exact Project
revision. When composing PRJDOC01 it sets `migratedAtRevision` to the snapshot's
current revision (line 242), although no migration revision is stored. Any later
edit therefore rewrites the apparent migration time.

Smallest correction: consume the approved v1 migration plan/receipt owner and
persist its immutable source hash, result/package hash, migration revision,
repair decisions, and receipt digest. Never derive migration revision from the
current Project revision.

### 4. Stable typed identity is incomplete at settings and subresource closure

Non-root Scene and Data IDs are accepted, but equivalent Game/Asset subresource
identity is unresolved. `entryGameId` and `startSceneId` are raw strings and are
resolved by comparing `.value` only (lines 162–170), rather than retaining typed
IDs. This weakens the stable typed-ID boundary and makes the settings link
semantics dependent on the global raw-value collision convention.

Smallest correction: contract the complete native document-kind set and encode
settings links as exact typed IDs (or an approved typed reference value), then
resolve them through the owned descriptor index. Add Project-vs-non-root,
root-vs-non-root, cross-domain, and cross-kind raw-collision cases.

### 5. External digest adapter behavior is trusted beyond its validated shape

The approved `sha256ProjectBytes` isolates caller bytes and enforces exactly 32
output bytes; it cannot prove that an injected adapter implements SHA-256. A
constant 32-byte adapter can make mutually different indexes validate when the
stored digest is generated through the same adapter. Decode also hashes each
domain twice: validation at line 224, then `encodeNativeProjectSnapshotV2`
revalidates at line 225. A stateful adapter can accept the first pass and fail
the second, so decode behavior is adapter-call-history dependent.

Smallest correction: require the governed platform SHA-256 adapter at the
composition root and treat its identity as trusted platform authority; validate
and own once, then canonically encode the owned value without revalidation.
Add hostile adapter tests for throw, wrong-size output, constant output,
different output per call, input mutation, and never-settling/abort behavior.

## P2 findings

### 6. Bounds do not describe a complete allocation or responsiveness budget

Each domain independently permits 65,535 roots and 65,535 documents, blobs
permit 262,144 records, the canonical boundary permits four million nodes and
64 MiB, and byte lengths permit any non-negative safe integer. There is no
aggregate document count/byte budget, per-document payload ceiling, blob-store
ceiling, or package-byte equality because bytes are absent. Validation clones
the full raw graph, canonicalizes it, decodes it, hashes four indexes
sequentially, and decode repeats validation/canonicalization. The benchmark's
10k/100k metadata corpus therefore does not exercise the declared maxima,
payload/blob hashing, memory peak, worker transfer, cancellation, or event-loop
responsiveness.

Smallest correction: specify aggregate package/document/blob limits before
allocation; stream or worker-parse bounded package sections; consume nominal
owners once; report peak memory, fresh-process cold latency, worker/event-loop
responsiveness, cancellation, and exact maximum-boundary rejection.

### 7. The exported index helper is not itself a hostile boundary

`computeNativeDomainIndexDigest` spreads and sorts caller arrays and reads ID
properties directly (lines 88–93). The main validator calls it only after
canonical cloning, but its public export can be called with accessor-bearing,
sparse, mutable, or stateful values. Its safe-use precondition is not expressed
by a nominal type.

Smallest correction: keep the helper private behind the owned snapshot, or make
it consume a nominal descriptor owner. If intentionally public, give it its own
hostile-input contract and getter-count-zero suite.

### 8. Revision/digest relationships are freshness hints, not transaction proof

Domain and subsidiary revisions are only constrained to be no greater than the
Project revision; reference domain revisions must equal domain revisions. No
Project snapshot digest binds every authority, no prior checkpoint/transaction
receipt proves the transition, and no reference-edge owner proves the digest.
These checks must not be interpreted as Save/Build readiness.

## Test and benchmark claim audit

- “round-trips all native authorities” overclaims: it round-trips scalar
  descriptors and digest strings, not the authorities those strings name.
- “composes the nominal PRJDOC descriptor authority” is true only for Manifest
  roots; the adjacent test deliberately demonstrates non-root descriptor loss.
- “bad provenance” covers only missing hash strings after changing the source
  version, not forged or mismatched migration evidence.
- Raw-collision coverage has one cross-domain root case and omits Project,
  non-root, cross-kind, and migrated-collision cases.
- There are no payload/blob/reference/requirement/evidence mismatch tests and no
  hostile digest-adapter lifecycle tests.
- The README correctly labels the benchmark preliminary. Its same-process
  metadata timings (five 10k samples and one 100k sample) are diagnostic only,
  not a performance gate or lifecycle evidence.

## Lifecycle disposition

Keep `experiments/native-project-snapshot-v2` unregistered and isolated. Before
advancement, open/attach a governed capability request and contract the actual
portable package plus nominal owners for complete document/blob/reference/
capability/migration authority. Require independent tests, allocation and worker
budgets, deterministic adapter behavior, complete descriptor preservation, and
fresh-process evidence. PRJDOC01 composition may remain a narrow root projection
but cannot serve as the native document authority.
