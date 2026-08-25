# Project schema enumeration owner — independent review (2026-08-25)

Status: independent research review only. This is not approval, publication,
adoption, production authority, or permission to import the experiment.

Reviewed against:

- `PROJECT_V2_SCHEMA_ADAPTER_REGISTRY_AND_ENUMERATION_OWNER_CONTRACT_2026-08-25.md`;
- `TYPED_PROJECT_V2_CLOSURE_OWNER_CONTRACT_2026-08-25.md`.

Pinned artifacts:

- implementation SHA-256
  `c93f5491557cea2ddf434f5078b5b7eab7ca085031db262e7f414eaa37940b88`;
- test SHA-256
  `5ba719d44c0996e0657e9c4a7315ec4932907e01fe8ffd35936278ce98ebafcf`;
- README SHA-256
  `6fda72e0ec48de3e08c0349e7bda00524e21e4916729872e2c8028b033afbd40`;
- classification SHA-256
  `41749195ec4a3be15177fc565cc7ba0db561303f5d0a2892314cc2a16ebbfcf9`.

## Reproduced evidence

The focused suite passed 5/5 tests, 0 failed, in 321.5574 ms. It proves the
tested fixture's nominal-owner rejection, one deterministic repeat, raw-ID
collision rejection, selected missing/direction findings, two unknown-schema
labels, and getter-zero rejection for one accessor array index.

`npm run experiments:verify` passed with the experiment classified as isolated
evidence. `npm run catalog:validated:verify` failed on the already documented
stale AX-AST-135 evidence (`src/assets/asset-package-rights-evidence.ts`). No
catalog completeness or lifecycle inference is therefore available.

## P1 authority gaps

1. **Criticality is caller controlled.** `RawDocument.critical` is accepted by
   `issueFixtureDomainOwner` and selects `unknown-critical-schema` versus
   `opaque-optional-schema`. Criticality must come from immutable adopted
   schema-family/domain policy. Both current findings happen to block, but their
   authority-bearing classification is forgeable.

2. **The issuer does not establish canonical document authority.** It accepts
   caller records, reads their fields directly, and labels arbitrary copied bytes
   `canonicalBytes`. It does not validate Project ID, document revision,
   schema/version, exact document shape, canonical JSON encoding, duplicate JSON
   keys, document generation, payload length, or a caller-provided digest against
   a governed SHA-256 owner. Semantically equivalent noncanonical encodings can
   yield different domain/enumeration digests; malformed scalar metadata can be
   incorporated. This is a fixture constructor, not a DomainSnapshot adapter.

3. **Registry issuance has no release or artifact evidence.** The public fixture
   issuer creates four hard-coded binding keys. Its digest omits registry contract
   version, adapter contract version, artifact hash and capability-evidence hash;
   no authentic adopted-release owner, trusted artifact resolver, or platform
   digest authority is consumed. Although there is no callback registration, the
   API cannot represent the contract's governed registry authority and must stay
   impossible to production-import.

4. **Root and document ownership completeness are absent.** Empty resource lists
   are accepted for every domain document, including all four fixture roots.
   There is no exactly-once root check, no complete document inventory check, no
   document-ID uniqueness check independent of emitted resources, and no proof
   that a resource kind/ID is legal for or owned by its declaring document.
   `owningDocumentId` is attached by the host but never used to validate sources.

5. **Direction authority is derived from the emitted source kind, not its owning
   domain/schema.** An Asset document can emit a `game` resource and thereby gain
   Game direction privileges. The matrix also permits Game targets of Entity and
   Component and Scene/Entity/Component targets of Entity and Component, contrary
   to the contracted Game -> Game/Scene/Asset/Data and
   Scene/Entity/Component -> Scene/Asset/Data matrix. Schema-declared target kind
   is not carried or checked.

6. **Duplicate declarations and blob constraints are incomplete.** Duplicate
   references and duplicate blob-use records are accepted. Blob uses are not
   canonically deduplicated by digest/use site, and MIME, role, policy or
   provenance conflicts are not detected. `provenancePolicy` is absent. Only
   lowercase digest syntax is checked; no authentic BlobSet equality, byte hash,
   byte length, metadata or provenance owner is verified. The result is an
   enumeration fixture, not clean typed closure or blob reachability authority.

7. **There is no source-owner transaction.** Inputs are not reserved, generation-
   fenced, rechecked, consumed/released, cancellation-fenced, or retained by a
   composition broker. Fixture owners can be enumerated repeatedly. No worker,
   timeout, crash, late-message or failure-atomic owner lifecycle is modeled.

## P2 hostile, determinism, and allocation gaps

- `denseFrozenArray` descriptor-copies indices, but accepts Proxy traps, foreign
  prototypes, excess string/symbol keys and noncanonical length descriptors.
  Nested document and ID fields are read through ordinary property access, so
  accessors execute. `new Uint8Array(document.canonicalBytes)` accepts more than
  exact `Uint8Array`, can cross typed-array subclass/Proxy/shared-memory
  boundaries, and has no detached/shared/concurrent-mutation tests. The one outer
  index getter test cannot support a general getter-zero claim.
- JSON-decoded adapter data is host-created, which usefully avoids caller object
  accessors after decode, but the decoder is not a canonical schema validator.
  Fields use coercive `String(...)`; records/arrays do not require exact shapes,
  canonical paths, valid roles/MIME/semantics, bounded strings, or absence of
  excess fields. Policy values other than `optional` silently become `required`.
- Both document ordering and enumeration ordering use `localeCompare`. Ordering
  can depend on ICU/locale/version and is not the required bytewise/code-unit
  canonical comparator. Tests cover only same-process repeats, not permutations,
  fresh processes, locales, time zones, worker counts, or golden canonical bytes.
- There are no document/byte/resource/reference/blob-use/path/depth/string limits,
  checked aggregate arithmetic, preallocation checks, cancellation checkpoints,
  or memory budgets. Array copies, maps, spreads, canonical string construction
  and sorting are unbounded. No maximum/maximum-plus-one or allocation-failure
  evidence exists.
- `createHash` directly supplies digest computation rather than consuming the
  governed platform digest owner. The enumeration digest does bind the fixture
  registry scalar, four public fences and retained records, but it does not bind
  adapter artifact/evidence, generations, per-document enumeration digests,
  canonical criticality, BlobSet/provenance, limits, or contract version.
- Inspection defensively copies arrays and top-level records and authenticates
  the owner. Nested stable IDs are frozen in this fixture. However the public
  fixture issuers remain authority-creation APIs if imported; classification and
  README warnings are governance evidence, not a runtime import barrier.

## Smallest correction boundary

Do not incrementally harden this fixture into Project authority. Preserve it as
an oracle and replace its public input edge with the contracted nominal owners:
an authentic adopted-artifact registry, exact reserved DomainSnapshotOwners, a
limits owner, governed digest owner, worker byte leases and cancellation owner.
Adapters must emit bounded exact records; the host must enforce roots, declaring-
document ownership, exact direction/target kinds, duplicate records and blob
constraint conflicts before atomically publishing a blocked or clean nominal
enumeration. BlobSet and provenance equality remain a later composition-root
gate, not something a caller-provided digest can establish.

## Disposition

The experiment is an honestly labelled, useful small fixture for selected merge
rules. It does not satisfy either closure contract and is **not lifecycle-
eligible**. The caller-criticality, root/ownership/direction, registry-evidence,
duplicate/blob, source-transaction and digest-authority gaps are P1 for any
authority claim. No approval claim is made.

## Attempt 0002 independent addendum

Reviewed exact artifacts under
`experiments/project-schema-enumeration-owner/attempt-0002`:

- implementation `74b13d418161122bc57c454db7ca2d6cc51e7542b857886beecd5ab26c1ce4c4`;
- test `176fdbe21b6c6a473ca0e4c2aab6dd2fc0a11383e423de0b80d6ea1b92dee5e0`;
- README `48d2e57a0a81197f73d12fcec7aa5601f014cc1e23a333c15cf4f92913a9fa95`;
- evidence `b7fd9178c44cf8edf6acb5987cdc19150a35bf6d4e97df4f14b2aff2e765d4d9`.

The focused suite passed 6/6 tests, 0 failed, in 247.5847 ms.
`npm run experiments:verify` passed. The evidence and README explicitly deny
approval, publication, lifecycle eligibility and production importability.

### Prior findings corrected at fixture scope

- Criticality is removed from `RawDocument` and retained in fixed registry
  bindings. The registry digest covers canonical binding records including the
  fixture artifact/evidence hashes and criticality.
- Copied document bytes must decode as UTF-8 JSON and equal the experiment's
  canonical re-encoding. Document and nested ID fields use own data descriptors,
  with exact ordinary prototypes at those levels. Tested getters are not invoked.
- Each known document emits its matching domain-kind root. Reference and blob-use
  sources must be resources emitted by that document. Direction now derives from
  owning domain, preventing a forged resource kind from escalating Asset/Data
  direction privileges.
- Typed/raw uniqueness, exact duplicate reference/blob records, and differing
  role/MIME constraints for one digest are rejected. Sorting uses explicit UTF-16
  code-unit comparison instead of `localeCompare`.
- A 4,096-document per-owner ceiling and aggregate resource/reference/blob-use
  count checks exist; the 4,097-document case passes.

### Remaining P1 authority and algorithm gaps

1. **Registry evidence is self-authored fixture data.** Artifact/evidence hashes
   are hashes of predictable labels, not verified adopted releases. The issuer
   consumes no release-set owner, trusted resolver, contract versions or platform
   digest owner. A single family entry supplies unknown-version criticality;
   unknown families default critical. This is policy simulation, not authority.

2. **The public fixture issuer still manufactures domain/canonical authority.**
   There is no authentic DomainSnapshotOwner, generation, current-fence recheck,
   reservation or consumption. Project ID is unvalidated; schema ID may be empty
   and schema version negative. Exact document shape/excess keys/symbols are not
   rejected. Re-encode equality proves local JSON spelling, not schema validity,
   canonical domain framing or governed payload-digest verification.

3. **Root completeness remains local.** Known documents emit a matching root,
   but there is no authentic complete inventory or separately identified exactly-
   once Game/start-Scene/Asset/Data domain root. Unknown documents skip root
   checks. Schemas do not constrain other resource kinds or roles.

4. **Direction remains broader than both contracts.** Game currently targets
   Entity/Component and Scene targets Entity/Component. The contracted matrix is
   Game -> Game/Scene/Asset/Data and Scene/Entity/Component ->
   Scene/Asset/Data. Schema-declared target kind is not carried or checked, and
   every allowed/forbidden pair is not tested.

5. **Duplicate identity is only exact-record identity.** References sharing
   source/target/path but changing semantic or policy are accepted. Blob use-site
   identity and per-document resource-path uniqueness are absent. Duplicate
   unknown document IDs can escape because they emit no resources.

6. **Blob constraints remain incomplete.** Conflict comparison covers only
   unvalidated role/MIME strings; policy is omitted and provenance policy absent.
   There is no canonical digest/use-site merge, unique-digest limit, authentic
   BlobSet equality, byte hash/length verification, extra-blob detection or
   provenance owner.

7. **No source transaction exists.** Owners are reusable; there is no stable
   reservation, failure release, pre-publication recheck, worker/cancellation,
   timeout/crash/late-result handling or composition-root ownership.

### Remaining P2 hostile, limit, determinism and performance gaps

- Arrays require exact Array prototype and descriptor-copy indices but permit
  excess keys/symbols; Proxy internal methods can execute. Nested adapter records
  are not exact shape. Invalid policies silently become `required`; paths,
  semantics, roles and MIME values are coercively stringified and unbounded.
- Exact-prototype `Uint8Array` still permits SharedArrayBuffer backing and
  concurrent mutation. Proxy/detached/shared/subclass/species cases are untested.
  There is no document or aggregate byte limit before copying/decoding.
- Aggregate counts are checked only after decode, mapping and spread allocation.
  They therefore do not prevent unsafe allocation; large spreads can fail first.
  No checked memory arithmetic, per-document output/path/depth limits, allocation
  failpoints, cancellation chunks or peak-memory evidence exists. The 4,097 test
  proves the count branch, not allocation safety.
- Code-unit ordering removes locale dependence, but no permutation, fresh-
  process/platform, golden-byte or slow-oracle evidence exists. Recursive full-
  string canonicalization and repeated serialization during sort are allocation-
  heavy. There is no scale/RSS/event-loop evidence or exposed O(1) lookup API.
- Inspection omits explicit fences, registry metadata, per-class/document
  digests, counts and readiness from retained inspectable state. They influence
  the aggregate digest but do not form the complete contracted owner projection.

### Attempt 0002 disposition

Attempt 0002 is a meaningful corrected research oracle and its append-only
evidence is honest. It resolves several attempt-0001 defects but satisfies
neither closure contract. Registry/domain/digest/BlobSet/provenance/transaction
authority and bounded worker execution remain P1; direction, duplicate identity
and blob semantics remain incomplete. It is **not lifecycle-eligible** and no
approval claim is made.

## Attempt 0014 independent addendum

Pinned artifacts were independently reproduced:

- implementation `b2d1522bdce2c7b0f493f7d4d7bfe5bb4636d7fbfb2496b2f66e2f8a6081ea00`;
- test `f083f3ed294f61f3ad5f5d823060f21955d31321199fcc53dbce083d6f97f0bf`;
- README `6078c5d1d3b929a9a171ebc30c27c41fd7569a562ea6cf38ca8648f2124d9b3f`;
- evidence `5d1284928765ae67bb882859399132a788923630c380afb0b1e6f88cac5f82ef`.

The suite passed 50/50 tests, 0 failed, in 333.1436 ms.
`npm run experiments:verify` passed.

### Corrections established

- Resource use sites are unique by declaring document + canonical path;
  Reference and BlobUse sites are unique by declaring document + source + path.
  The older semantic duplicate and typed/raw collision checks remain. Competing
  IDs, targets or blob digests at one tested field path now reject before owner
  publication.
- Private Maps retain canonical Resource-by-ID, Reference-by-use-site and
  BlobUse-by-use-site indexes. Query functions authenticate the Enumeration owner,
  descriptor-copy typed IDs, validate bounded paths, perform average-O(1) Map
  lookup and return recursively frozen defensive copies. Forged owners and the
  tested accessor ID reject with getter count zero.
- Readiness reports clean, complete/opaque/blocked, three record counts and finding
  count. Findings inspection returns a defensive frozen copy. The tested complete,
  optional-missing and opaque cases distinguish the expected projections.
- Digest projection returns a frozen `{purpose, digest}` record for semantic graph
  or exact closure. This makes purpose explicit at the call site, while README
  correctly denies nominal platform hash authority.
- Pointer policy now rejects all Unicode noncharacters. NFC confusables are an
  explicit allowed exact-identity policy rather than an accidental omission; the
  tested Cyrillic lookalike passes and U+FDD0 rejects. Prior C0/C1/bidi/surrogate/
  NFC/UTF-8/RFC6901 rules remain.
- Attempt 0013's semantic-finding normalization, exact/semantic digest split,
  registry-designated roots, source fences, unified identity, opaque ownership,
  checked accounting and defensive projections remain intact.

No ambiguity bypass was found for the stated single-valued fixture field policy,
and no retained mutable-state escape was found through the new record queries.

### Remaining candidate-internal correctness defects

1. **P1 digest-purpose input is not runtime-exact.**
   `projectSchemaDigestV14` checks only `purpose === "semantic-graph"`; every other
   runtime value returns `owner.exactClosureDigest` while echoing that unvalidated
   value as `purpose`. A JavaScript caller can receive
   `{purpose: "semantic-graph ", digest: exactDigest}` or another invalid shape.
   TypeScript annotations do not validate hostile runtime input. Require exactly
   one of both literals and reject everything else before projection.

2. **Digest purpose is labelled, not nominally fenced.** The owner still publicly
   exposes two plain strings plus generic `digest`, and `DigestProjection` is one
   record with a union-valued purpose rather than nominal digest owner types. A
   consumer can ignore the label or pass a direct scalar. The README is honest,
   but the test name “cannot be silently mixed” overclaims what frozen labels
   prove. Production boundaries need distinct nominal types/owners and exact
   purpose-consuming APIs.

3. **Readiness and findings are not O(1).** Record lookups are average-O(1), but
   `projectSchemaReadinessV14` scans all documents and findings on every call;
   `projectSchemaFindingsV14` necessarily deep-copies all findings. README wording
   can be read correctly as only the three record queries being O(1), but readiness
   should retain precomputed opaque/blocking/finding counts if constant-time status
   is a claim. It also omits document/opaque counts and prioritizes `opaque` over
   simultaneous blocking findings, so callers must inspect `clean` separately.

4. **Use-site multiplicity is hard-coded rather than schema-declared.** Rejecting
   a second Resource at owner+path and second edge/use at owner+source+path is sound
   for scalar fields. A schema may deliberately enumerate multiple targets or blob
   uses from one collection field unless canonical paths include element indices.
   The registry does not declare scalar/collection multiplicity. The current rule
   is safe fail-closed but may reject valid adapter output; production policy must
   be part of the exact schema binding.

5. **Query surface remains partial.** There is no O(1) Document/opaque descriptor,
   Finding, target-edge, unique blob-digest or all-use-sites query. Resource lookup
   returns a record, but no direct document-fence query exists. Public readiness
   counts omit documents and opaque records.

6. **Unicode display policy is externalized but not represented.** Allowing NFC
   confusables as exact identity is coherent, yet no diagnostic accompanies them.
   If UI warning is required, a canonical nonblocking finding/policy owner must be
   separately specified so platforms do not produce divergent warnings. The
   enumerator must continue not to rewrite paths.

7. **Allocation and limit evidence is unchanged.** Full copies/JSON/canonical
   strings/maps and sorted projections are allocated before later gates; the new
   three Maps add retained memory. No actual maximum/plus-one limits, allocation
   failpoints, peak-memory multiplier, cancellation evidence or cached canonical
   keys exist. Average Map complexity is not benchmark evidence.

8. **Coverage remains partial.** Tests omit invalid runtime digest purposes,
   simultaneous opaque+blocking readiness, document/opaque counts, collection
   multiplicity policy, query misses and hostile paths for both use queries, query
   copy mutation, every noncharacter plane and true allocation boundaries.

### Explicit external gaps

Adopted adapter release/artifact/evidence resolution, governed hashing, authentic
DomainSnapshot/BlobSet/provenance verification, reservation and atomic composition,
worker/cancellation/crash/timeout fencing, production adapters and cross-platform
performance/memory evidence remain explicitly deferred. They are separate from
the candidate-internal gaps above.

### Attempt 0014 disposition

Attempt 0014 materially improves ambiguous use-site rejection, defensive indexed
queries, readiness/count projections, digest-purpose labelling and explicit
Unicode identity policy. Invalid runtime digest purpose remains a P1 API defect;
nominal purpose fencing, readiness complexity/completeness, schema multiplicity,
queries and limit evidence remain incomplete. It is **not lifecycle-eligible** and
no approval claim is made.

## Attempt 0013 independent addendum

Pinned artifacts were independently reproduced:

- implementation `a37d9c4137559c068138a14e5ec1505d3210bd879efb7c3f7f15b85a48dfa1db`;
- test `ab83048425aaf356d6f65b401c81d2365aa23ce270deb831da1fae68f23c2a37`;
- README `8a7fa32d9f46b570576a6d18db9dc1aad6917a555c59127e73e44adb7f284f15`;
- evidence `24d019dfdd21b798a948e1a4ecee7db271f4f9007371dc65a0c0470fd35bcad8`.

The suite passed 45/45 tests, 0 failed, in 306.0352 ms.
`npm run experiments:verify` passed.

### Corrections established

- Every finding carries exact `detail` plus a separate `semanticDetail`.
  Semantic normalization removes exact payload/revision/generation fields and
  replaces exact detail with structural semantic detail. Exact projection and
  `exactClosureDigest` retain both forms and all source fences.
- Unknown critical, opaque optional and missing required/optional target findings
  all construct semantic detail without exact revision/generation/payload data.
  Opaque semantic detail binds typed document ID plus schema family/version;
  missing-target detail binds typed target ID. Delimiters cannot collide with the
  fixture's ID/schema scalar grammar.
- The focused opaque variants prove revision, generation and payload-byte changes
  preserve `semanticGraphDigest` while changing `exactClosureDigest`. Schema
  version changes alter semantic graph identity, as intended because adapter/
  compatibility policy meaning changed.
- Pointer policy now rejects C0, DEL, C1, the enumerated bidi directional/control
  characters, FEFF, unpaired surrogates and non-NFC strings. It measures UTF-8
  bytes, retains valid `~0`/`~1` multi-segment and empty-pointer syntax, and rejects
  rather than silently normalizing. The C1, bidi, decomposed/composed tests pass.
- Attempt 0012's digest-purpose separation, registry-designated roots, additional
  same-kind non-root documents, complete record/finding fences, unified identity,
  opaque byte ownership and exact Project digest invariants remain intact.

No targeted P1 regression was found in semantic-detail separation or the pointer
change under the fixture's stated synchronous ordinary-input model.

### Remaining candidate-internal correctness gaps

1. **Duplicate path/use-site policy remains incomplete.** Typed/raw Resource IDs
   and exact semantic edge/blob keys are unique, but two different Resource IDs can
   claim the same owning-document path. References with the same source/path but
   different targets, and BlobUses at the same source/path with different digests,
   also pass. The contracts require duplicate/escaping adapter paths to fail or be
   governed by an explicit schema multiplicity rule. Canonical field path is the
   use-site identity; changing the pointed ID/digest should not automatically make
   the same field declaration distinct.

2. **Pointer confusable/noncharacter policy remains unstated.** NFC and explicit
   controls are strong deterministic fences, but lookalike/confusable characters,
   zero-width format characters outside the enumerated bidi set (for example
   U+200B/U+2060), Unicode noncharacters and line/paragraph separators can still
   appear. The hostile contract calls for confusable/control evidence. Either
   define these as legal exact schema field names or add an adopted warning/reject
   policy; do not infer safety from NFC alone.

3. **Registry root and schema policy are still fixed fixture data.** The nominal
   owner prevents caller substitution and its digest binds roots/families, but
   policy is not adapter-contract/version/target-profile scoped. Root migration,
   replacement, optional exclusion and versioned role semantics remain absent.
   This is internal generalization work plus the explicitly external adopted-
   artifact authority gap.

4. **Digest purpose relies on scalar naming.** `semanticGraphDigest` and
   `exactClosureDigest` are separate fields but both plain strings. Nominal digest
   types or purpose-specific APIs are still needed to prevent a caller from
   supplying the content hash where exact Project authority is required. No such
   internal consumer exists here, so no present escape was found.

5. **Query/readiness surface remains narrow.** Only Resource presence is O(1).
   Canonical Resource/document fence, References, BlobUses, findings, opaque
   descriptors, unique blob digest/use sites and readiness classes lack indexed
   queries. Public counts omit findings/opaque documents.

6. **Allocation and limit evidence is unchanged.** Full byte copy, JSON graph,
   canonical strings, mapped records and semantic/exact projections precede later
   aggregate checks. Sort comparators repeatedly canonicalize. The 256 MiB ceiling
   has no measured multiplier, and no actual byte/depth/path/record/Domain/Project
   maximum-plus-one, allocation-failure or cancellation tests exist.

7. **Coverage remains partial.** Tests do not cover every finding code with every
   exact fence permutation, duplicate path/use-site cases, remaining format/
   confusable characters, registry root version migration, unknown-critical,
   required-missing, every direction pair or real allocation boundaries.

No nominal mutable-state or retained-byte escape was found. Inspection remains a
deep frozen copy, lookup inputs are descriptor-copied and opaque bytes are returned
as fresh copies.

### Explicit external gaps

Adopted adapter release/artifact/evidence resolution, governed hashing, authentic
DomainSnapshot/BlobSet/provenance verification, reservation and atomic composition,
worker/cancellation/crash/timeout fencing, production adapters and cross-platform
performance/memory evidence remain explicitly deferred. They are separate from
the candidate-internal gaps above.

### Attempt 0013 disposition

Attempt 0013 corrects the remaining opaque-detail semantic leak and materially
strengthens deterministic Unicode pointer policy while retaining prior authority
fences. Duplicate use-site semantics, policy generalization, nominal digest-purpose
typing, queries and limit evidence remain incomplete. It is **not lifecycle-
eligible** and no approval claim is made.

## Attempt 0012 independent addendum

Pinned artifacts were independently reproduced:

- implementation `520526545a4dc3fb2cb28cd84f8c6cdab7e8aac5cf0e208c7aa7dca4816e0375`;
- test `d6774117642ae031b9cb81ba40501f799f67ab36471b96d6d92c3d9aa736b263`;
- README `5e81f3030331d7ac2a450dcb8c44e0234198388e0cb8f63d772560c827930ca0`;
- evidence `448f593dfc066e010258cc10c865b98c1f0133ca1eff7b5c87f31bfdb448c975`.

The suite passed 42/42 tests, 0 failed, in 320.239 ms.
`npm run experiments:verify` passed.

### Corrections established

- The public digests now have distinct names and contracts.
  `semanticGraphDigest` covers normalized Resource/Reference/BlobUse records and
  findings without payload, revision or generation fields. `exactClosureDigest`
  binds Project ID, registry digest, the four Domain revision/index fences and the
  complete exact projection. `digest === exactClosureDigest`, so the generic
  authority field no longer aliases the Project-independent semantic graph hash.
- Findings-bearing Reference permutations now produce equal semantic graph hashes
  while exact closure/index hashes differ. Present-target Ref/Blob and Resource
  permutation evidence remains. Exact records and diagnostic inspection still
  retain every source fence.
- Registry state now owns a designated exact root ID for each Domain and binds the
  root table in its digest. The Domain issuer requires that exact descriptor once,
  while additional same-kind Asset/Data documents may use matching identity
  resources with non-root role. The focused Asset test proves this distinction.
- Pointer policy accepts the RFC6901 empty pointer and repeated slash segments,
  validates only `~0`/`~1`, measures a 512-byte UTF-8 ceiling, rejects C0/DEL
  controls and explicitly rejects unpaired UTF-16 surrogates. The new empty,
  overflow, control and surrogate tests pass.
- Attempt 0011's complete record fences, opaque preservation, unified identity,
  checked totals, exact dense arrays, byte hostility, deep inspection and nominal
  queries remain intact.

`exactClosureDigest` is the only candidate field that approaches the contracted
Project authority digest. `semanticGraphDigest` is correctly Project-independent
content evidence and must not be used as Project identity, adoption, freshness or
composition authority.

### Remaining candidate-internal correctness defects

1. **P1 opaque finding normalization still leaks revision.** Opaque finding
   `detail` is constructed as ``typed-id@revision``. `semanticFinding` removes the
   explicit `revision`, `generation` and `payloadDigest` properties but retains
   `detail`. Changing only an opaque document revision therefore changes
   `semanticGraphDigest`, contrary to its stated fence-free semantics. The new
   findings permutation test uses missing-target findings whose detail contains no
   fence, so it misses this path. Make detail semantic (`typed-id`) and retain exact
   revision only in its dedicated exact field, or normalize code-specifically.

2. **Root policy is registry-owned but still fixture-scalar rather than adapter-
   version scoped.** One root ID per Domain is an improvement and permits extra
   same-kind documents, but the root table is independent of schema/version and
   target profile. An opaque descriptor with the designated ID satisfies root
   inventory without schema-owned proof (the result is blocked, so no clean escape),
   and root replacement/version migration semantics are not represented. Within
   this fixed fixture no clean-root loophole was found; general schema policy still
   needs an exact adopted binding.

3. **Pointer “controls” policy omits C1 and format controls.** The implementation
   rejects U+0000–001F and U+007F, but accepts U+0080–009F and bidi/format controls
   such as U+202E. The README's unqualified “reject controls” overstates the rule,
   and the hostile contract calls for controls/confusables evidence. Either define
   an explicit C0/DEL-only policy or reject the intended Unicode categories and
   canonicalize/flag confusable forms. Normalization policy is also unstated.

4. **Semantic graph intentionally omits Project/document inventory authority.**
   Its clear new name resolves the V11 authority ambiguity, but consumers need a
   hard type/API fence preventing it from being supplied where
   `exactClosureDigest` is required. Both are plain strings on one owner today;
   nominal digest types or purpose-specific query methods would prevent accidental
   substitution. No internal consumer exists in the fixture, so this is an API
   safety gap rather than a demonstrated mutation escape.

5. **Query/readiness surface remains incomplete.** Presence lookup does not return
   canonical Resource/document fences, and there are no O(1) Reference/BlobUse/
   document/use-site queries, unique blob digest index, or explicit
   complete/opaque/blocked readiness enum. Counts omit findings and opaque docs.

6. **Allocation and limits remain evidence gaps.** Full byte copies, decoded JSON,
   canonical strings and mapped records precede aggregate checks; semantic and
   exact hashes add more whole-string/object projections. There are no true
   maximum/plus-one byte, UTF-8 path, depth, record, Domain or Project tests,
   allocation failpoints, memory multiplier or cached canonical sort keys.

7. **Coverage remains partial.** Tests omit opaque revision semantic invariance,
   C1/bidi/confusable paths, registry root version/profile changes, additional
   same-kind Scene/Game policy, unknown-critical, required-missing, every direction
   pair and actual allocation boundaries.

No new nominal mutable-state or retained-byte escape was found. Exact closure
projection is deeply defensively copied, lookup inputs are descriptor-copied and
opaque bytes return copies.

### Explicit external gaps

Adopted adapter release/artifact/evidence registry issuance, governed hashing,
authentic DomainSnapshot/BlobSet/provenance verification, reservation and atomic
composition, worker/cancellation/crash/timeout fencing, production adapters and
cross-platform performance/memory evidence remain explicitly deferred. They are
separate from the candidate-internal findings above.

### Attempt 0012 disposition

Attempt 0012 correctly separates Project-authority and content-semantic digests,
normalizes ordinary findings, introduces registry-designated roots and materially
strengthens pointer policy. Opaque-detail normalization remains a P1 semantic
correctness defect; pointer controls, nominal digest-purpose fencing, queries and
limit evidence remain incomplete. It is **not lifecycle-eligible** and no approval
claim is made.

## Attempt 0011 independent addendum

Pinned artifacts were independently reproduced:

- implementation `8123cd80465c140a3d1d8d681a59b4a751b86bcb20d7fce1fb1b4b68949b80db`;
- test `5cd29490fac1fcec7462d741a9b09adeead3a4010d117592f5623acbeed725da`;
- README `58a613ee9f89545f240653d8132242691a0af6fb8a2fed7714ada551228c49bc`;
- evidence `76579dc0c94a155fbfa2302cbb835d35270e83d85c44b9dea72c1a6f2d9196a8`.

The suite passed 39/39 tests, 0 failed, in 268.817 ms.
`npm run experiments:verify` passed.

### Corrections established

- Every Resource, Reference and BlobUse now carries revision, generation, schema
  ID/version and exact payload digest for its declaring document. Exact projection
  and Project digest retain all fields.
- Per-document `enumerationDigest` strips only `sourcePayloadDigest` from each
  canonical sorted record. The Project-level `semanticDigest` does the same for
  Resource/Reference/BlobUse indexes, while exact `digest` separately binds Project
  ID, registry, four Domain index fences, complete projection and payload hashes.
  The new present-target Reference/BlobUse permutation test proves equal semantic
  digest and unequal exact index/Project digest.
- Each Domain issuer requires exactly one document of the Domain's primary typed
  kind with an exact same-ID `/` + `root` resource, or exactly one opaque primary-
  kind descriptor. Entity/Component Scene documents cannot substitute for that
  Scene entry, and a second primary root rejects. Other correctly placed non-root
  document kinds remain possible where the fixture matrix allows them.
- Paths now accept repeated RFC6901-style slash segments with only `~0` and `~1`
  escapes. The multi-segment and malformed-escape tests pass.
- V10's nonempty inventory, attached-empty/detached byte distinction, finding
  fences, unified identity, checked totals, frozen/copy boundaries and prior
  hostile checks remain present.

### Remaining candidate-internal correctness defects

1. **P1 semantic digest still leaks exact payload identity through findings.**
   `semanticDigest` strips `sourcePayloadDigest` from the three record indexes but
   hashes `projection.findings` unchanged. Missing-target and opaque findings carry
   `payloadDigest`. Reordering references that include a missing target changes
   exact source bytes, changes the finding payload digest and therefore changes
   `semanticDigest`, even though the semantic edge/finding set is unchanged. The
   new permutation test uses present targets and produces no findings, so it does
   not cover this path. Semantic finding projection must omit exact payload digest
   consistently while exact Project digest retains it.

2. **P1 `semanticDigest` is not a Project closure digest.** It currently hashes
   only semantic records plus findings; it omits Project ID, registry digest,
   Domain revisions/index semantic fences and document identities when a document
   emits no records/findings. Two Projects with identical records but different
   identities can share it, and a known empty-nonroot document can be invisible.
   Content-addressed semantic indexes may intentionally be Project-independent,
   but the public field is described as semantic closure digest and cannot satisfy
   the contracts' Project/four-fence/registry binding without a distinct name and
   a separate authoritative closure digest.

3. **Exactly-one root policy is hard-coded kind inference, not adopted schema
   authority.** The fixture now correctly enforces its stated primary-kind rule,
   but it assumes one Asset and one Data primary document as well as one Game and
   Scene. Real Asset/Data domains can contain multiple Asset/Data documents; the
   registry must declare which descriptor is the Domain root versus ordinary
   same-kind documents. Treating every primary-kind known document's same-ID root
   as a competing Domain root may reject valid inventories. This remains an
   internal generalization gap even before external artifact verification.

4. **RFC6901 syntax is incomplete at the hostile boundary.** The regex supports
   multi-segment escaped pointers under Axiom's `/` root convention, but permits
   control characters and unpaired/confusable Unicode and caps UTF-16 code units,
   not canonical UTF-8 bytes. It also rejects the RFC6901 empty-string whole-
   document pointer; that is acceptable only if the Axiom contract explicitly
   standardizes `/` as its sole root path. No normalization/control corpus exists.

5. **Source fences are present but queryability remains narrow.** Resource records
   are now complete, yet O(1) API exposes presence only, not the canonical Resource
   or declaring document fence. Reference/blob/finding/document lookup, unique
   blob digest/use sites and explicit readiness states remain unavailable.

6. **Allocation/limit behavior is unchanged.** Whole document copies, decoded
   JSON, canonical strings and mapped arrays precede aggregate checks; semantic
   projection adds further object copies/string hashing. No actual maximum-plus-
   one byte/depth/record/Domain/Project tests, memory multiplier, allocation
   failpoints or complexity evidence exists. Repeated canonical serialization in
   sort comparators remains expensive at accepted maxima.

7. **Coverage remains incomplete.** Tests omit findings-bearing semantic
   permutations, Project/registry semantic binding, empty non-root known documents,
   schema-declared same-kind non-root policy, path controls/UTF-8 ceilings,
   unknown-critical, required-missing and true allocation boundaries.

No new nominal mutable state or retained-byte escape was found. Owners remain
WeakMap-authenticated; inspection recursively copies/freezes; lookup descriptor-
copies; opaque bytes are defensively copied.

### Explicit external gaps

Adopted adapter release/artifact/evidence registry issuance, governed hashing,
authentic DomainSnapshot/BlobSet/provenance verification, reservation and atomic
composition, worker/cancellation/crash/timeout fencing, production adapters and
cross-platform performance/memory evidence remain explicitly deferred. They are
separate from the candidate-internal findings above.

### Attempt 0011 disposition

Attempt 0011 materially improves record fences, present-record semantic/exact
digest separation, primary-root enforcement and multi-segment paths. Finding-
bearing semantic determinism and authoritative Project semantic binding remain P1
internal gaps; root policy generalization, path hostility and limits remain
incomplete. It is **not lifecycle-eligible** and no approval claim is made.

## Attempt 0010 independent addendum

Pinned artifacts were independently reproduced:

- implementation `d52473083aa3b921550a8fef15ee546ac375c8896aba81b188fb61e5bf2fb153`;
- test `d4ce021696a9c4c4c801e78bd5db61f94f229aaea0c0374be1cb9cc89c991708`;
- README `adffc28c3cc59d910eb69ac1a484fd02b11b515c8e249683993d5ab057f1ef6e`;
- evidence `b02ebe72b1d73ca550c591c58e4d318b87316362b4ebbddf6f046d983c1592c9`.

The suite passed 35/35 tests, 0 failed, in 262.587 ms.
`npm run experiments:verify` passed.

### Targeted V10 corrections established

- `issueFixtureDomainOwnerV10` descriptor-copies the exact document array and
  rejects a zero-length inventory before creating a nominal owner. Four empty
  Domain owners can no longer enumerate a clean zero-resource Project.
- The byte copier uses an intrinsic `ArrayBuffer.prototype.slice.call` probe to
  distinguish attached zero-length storage from detached storage. An ordinary
  attached zero-length opaque payload is copied, retained, projected and returned;
  the transferred/detached test rejects. Exact-prototype, SAB, subclass and
  detected-resizable rejection remain.
- Every Finding now binds document ID, revision, generation, schema ID/version,
  payload digest and path. Missing-target findings copy those fields from the
  authenticated Reference source fence; opaque findings copy them from retained
  opaque metadata. The generation-change test proves the finding and Project
  digest change.
- V9's Project ID, exact dense-array, opaque placement, unified document/resource
  collision, source-record fence, payload/index digest, checked aggregate,
  provenance-obligation, frozen inspection, nominal lookup and opaque byte-copy
  behavior remain intact in source and focused regressions.

### Remaining candidate-internal correctness defects

1. **P1 semantic permutation determinism fails for References and BlobUses.**
   Every Ref/Blob embeds `sourcePayloadDigest`. Reordering otherwise identical
   references or blob uses changes canonical source bytes and therefore that
   payload digest; after record sorting, all records still carry the changed
   scalar, so `enumerationDigest` changes. The Domain index and Project digest may
   bind exact payload order separately, but the contracted canonical enumeration
   digest must be invariant to adapter output permutation. The only permutation
   test uses Resources, which do not carry `sourcePayloadDigest`, so it misses this
   inconsistency. Bind exact payload identity at the document/fence owner while
   keeping the semantic per-record source revision/schema fence canonical, or
   explicitly separate exact-source and semantic digests.

2. **P1 nonempty is not exact Domain-root completeness.** Scene accepts a nonempty
   inventory containing only Entity/Component-kind documents, each with an exact
   matching resource, and can publish clean without any Scene-kind root. Multiple
   Game-kind documents can each claim `/` + `root`; no schema-owned designation
   proves the one Game root or selected/start Scene. Nonempty documents plus exact
   per-document roots are necessary but not the contract's exactly-once Domain
   root inventory.

3. **Resource records still omit source-document fences.** Reference and BlobUse
   records carry revision, generation, schema tuple and payload digest; Resource
   retains only owner ID/domain/path/role. The document projection makes its fence
   recoverable, but the contracted canonical Resource record calls for owning
   document revision/schema context. This also makes record classes internally
   inconsistent.

4. **Canonical field paths reject valid multi-segment JSON Pointers.** The pattern
   `^/(?:[^/~]|~[01])*$` allows `/field` and `/`, but rejects
   `/components/0` because a slash is forbidden after the first character. A
   canonical path grammar should allow repeated slash-delimited escaped segments.
   This is an interoperability defect for real schema adapters, not an external
   authority omission.

5. **Attached-empty detection is improved but platform scope remains narrow.**
   Cross-realm typed arrays are rejected by exact prototype, transparent Proxies
   can execute traps, and resizable detection depends on host support. The suite
   does not test opaque caller mutation after issue, byte-copy allocation failure,
   cross-realm inputs or every grow/resize race. No retained-byte escape was found
   for accepted ordinary inputs.

6. **Allocation and limit evidence remains incomplete.** Whole byte/string/JSON/
   canonical graphs and mapped arrays precede aggregate checks; three 100,000-entry
   arrays can exist before combined rejection. Exact dense validation constructs a
   second key array. The 256 MiB ceiling has no measured multiplier. No true
   maximum/plus-one tests cover bytes, depth, per-document records, Domain totals,
   Project totals or cancellation/allocation failpoints.

7. **Query/readiness semantics remain narrow.** O(1) query returns Resource
   presence only. There is no canonical Resource/document/blob-use lookup, unique
   reachable-digest/use-site projection, explicit complete/opaque/blocked readiness
   enum or count of findings/opaque documents. Provenance and policy names remain
   syntactic obligations.

8. **Coverage remains partial.** Thirty-five passing tests still omit the
   Reference/Blob permutation defect, Scene-without-Scene-root, multiple competing
   Domain roots, Resource fence projection, multi-segment paths, unknown-critical,
   required-missing and real limit boundaries.

No new nominal mutable-state or authority escape was found. Inspection is a deep
frozen copy, lookup IDs are descriptor-copied, byte copies are defensive, and
owners remain WeakMap-authenticated.

### Explicit external gaps

Adopted adapter release/artifact/evidence registry issuance, governed hashing,
authentic DomainSnapshot/BlobSet/provenance verification, reservation and atomic
composition, worker/cancellation/crash/timeout fencing, production adapters and
cross-platform performance/memory evidence remain explicitly deferred. They are
separate from the candidate-internal findings above.

### Attempt 0010 disposition

Attempt 0010 corrects empty inventories, attached zero-length opaque preservation
and full finding fences while retaining V9's improvements. Reference/blob semantic
permutation, exact Domain roots, Resource fences and canonical path grammar remain
internal correctness gaps. It is **not lifecycle-eligible** and no approval claim
is made.

## Attempt 0009 independent addendum

Pinned artifacts were independently reproduced:

- implementation `e4b7a09d1f9e41c434dc917339150a8896b38f0c2195c5eabea71b41bc4de546`;
- test `ab441903dd606791d8f0901c41f67f900848d39b07667494c131b930970510bb`;
- README `dc655c83e870ef86b7469b4a801f65981bbd3f9b213aaee9c36c5be68be30eaf`;
- evidence `683f8e1dcd1da0ad3b68fea5b10764ece7fe26bacd8353ffdde4f663f4f7b96e`.

The suite passed 32/32 tests, 0 failed, in 249.9199 ms.
`npm run experiments:verify` passed. Five V9 tests directly exercise the V8
identity, source-fence and hostile-input corrections.

### Corrections established

- Opaque and known document IDs are checked for domain-kind placement before
  retention. Per-Domain and Project document ledgers enforce typed and raw
  uniqueness.
- Project enumeration reconciles document and resource identity in one pass. A
  document/resource typed or raw match is allowed only for the resource owned by
  that exact document at `/` with role `root`; every other document/resource match
  rejects. Subsequent Resource-vs-Resource typed/raw checks remain active. The
  tested opaque-document/non-root-resource raw collision now fails.
- Reference and blob records retain source document revision, generation, schema
  ID/version and exact payload digest. Those fields participate in record sorting,
  per-document enumeration digest and Project digest. The generation-change test
  proves projection records and aggregate digest change.
- Project ID is nonempty, patterned and capped at 128 code units. Domain revision
  remains fenced. Dense arrays now reject symbols and every excess/missing own
  name before copying index descriptor values; the tested adornment rejects.
- Byte input rejects exact-prototype violations, SharedArrayBuffer, detected
  resizable buffers and zero-byte detached views. The focused detached-transfer,
  SAB and subclass tests pass. Transparent Proxy traps are honestly disclosed as
  unsupported.
- Domain and Project byte ceilings are reduced from 1 GiB to 256 MiB, while
  checked aggregate accounting, exact payload/index digests, opaque byte copies,
  deep inspection and nominal lookup remain intact.

No document/resource root-reconciliation loophole was found for an accepted
nonempty known inventory: an unrelated resource cannot satisfy `isDeclaredRoot`
without sharing both its declaring owner and exact typed ID, and duplicate
documents/resources then hit their respective ledgers.

### Remaining candidate-internal correctness gaps

1. **P1: Domain root completeness still permits an empty clean Project.** Every
   Domain issuer accepts `[]`. Enumeration of four empty authentic Domain owners
   produces no findings, `clean: true`, zero counts and a digest despite having no
   Game, Scene, Asset or Data root. Exact per-document roots do not establish that
   each required Domain root exists exactly once. The suite's M02 covers a known
   document missing its root, not a missing document/root inventory.

2. **Valid zero-length opaque bytes are rejected as detached.** `copyBytes` treats
   `value.byteLength === 0 || buffer.byteLength === 0` as detachment. ECMAScript
   permits an ordinary attached zero-length `Uint8Array`; an unknown optional
   extension's exact empty payload therefore cannot round-trip. Portable detached
   detection cannot be implemented by rejecting all empty bytes without making
   that input explicitly forbidden in the contract. Known canonical JSON is
   necessarily nonempty, so the defect principally affects opaque preservation.

3. **Root inventory semantics remain schema-generic.** Scene permits Scene,
   Entity and Component document IDs and requires one exact matching resource for
   each known document, but does not separately designate the Project's start
   Scene or Domain root roles. Multiple Game-kind documents with different IDs can
   each declare role `root`. Whether those are legal requires an adopted schema
   root policy; the generic fixture cannot claim the contract's exact domain-root
   completeness from kind/path/role alone.

4. **Source findings are less fenced than source records.** Reference/blob records
   now carry the full source fence, but missing/opaque findings expose only
   document ID, revision and path. Generation, schema tuple and payload digest are
   available through the document projection but not directly bound in each
   diagnostic. This does not corrupt retained records, but leaves the diagnostic
   contract less self-contained.

5. **Byte hostility is improved, not complete.** Resizable detection relies on the
   host's `ArrayBuffer.resizable` support; growable/shared views reject through the
   SAB check. Proxy internal methods remain executable by design. Tests do not
   cover caller byte mutation after opaque issuance, resizing attempts, byte-index
   getter counts, copy allocation failure, or cross-realm typed arrays. Exact
   ordinary prototype requirements also reject cross-realm values rather than
   normalizing them at a worker/host boundary.

6. **Dense-array validation allocates before copying.** Constructing and sorting
   the expected key array adds O(n) memory before the output copy. It is bounded at
   100,000 but uses the per-document record ceiling as the document-count ceiling.
   Proxy `ownKeys`/descriptor traps can still execute. There are no maximum and
   maximum-plus-one tests for nested arrays, bytes, depth, combined records,
   Domain totals or Project totals.

7. **Project/Domain checks remain allocation-late.** Each document's full byte
   copy, decoded string, JSON graph, canonical string and mapped records exist
   before aggregate addition. Project flattening follows scalar aggregate checks,
   but Domain owners already retain their indexes. The 256 MiB research cap is
   still four times the contract's provisional 64 MiB enumeration-index target
   and has no measured allocation multiplier or failpoint evidence.

8. **Identity/fence query surface is incomplete.** O(1) lookup exposes Resource
   presence only, not the canonical Resource record, owning document fence,
   document lookup, blob-use sites or unique blob digest constraints. Public
   counts exclude opaque documents and findings by design but no explicit
   readiness enum distinguishes clean, blocked-critical and opaque-incomplete.

9. **Provenance and use policy remain syntactic.** Role/MIME/provenance-policy
   conflicts for one digest reject, but policy names are pattern-valid strings,
   required/optional merging is not projected, and no canonical unique-digest
   index/ceiling exists. This is partly upstream enumeration semantics and partly
   the explicitly deferred authentic provenance check.

10. **Coverage still has known holes.** The suite lacks empty-Domain roots,
    attached zero-length opaque bytes, unknown-critical findings, required-missing
    targets, reference/blob/document permutations, every direction pair, full
    nested hostile corpus and actual limit boundaries. Thirty-two passing tests
    are not complete closure-contract evidence.

No nominal mutable state or retained-byte escape was found through inspection,
lookup or opaque-byte copy for accepted ordinary inputs. The root exception is
narrow, public owners remain WeakMap-authenticated and all returned mutable-looking
data is recursively copied/frozen or byte-copied.

### Explicit external gaps

Adopted adapter release/artifact/evidence registry issuance, governed platform
hashing, authentic DomainSnapshot/BlobSet/provenance verification, source
reservation and atomic composition, worker/cancellation/crash/timeout fencing,
production adapters and cross-platform performance/memory evidence remain
explicitly deferred. They are separate from the V9 candidate defects above.

### Attempt 0009 disposition

Attempt 0009 materially corrects opaque placement, unified document/resource
identity, source-fence binding, Project identity, dense adornment and common byte
hostility. Missing Domain-root inventory and rejection of valid empty opaque bytes
remain internal correctness failures; limits and query/readiness evidence remain
incomplete. It is **not lifecycle-eligible** and no approval claim is made.

## Attempt 0008 independent addendum

Pinned artifacts were independently reproduced:

- implementation `0efc7191d88822318adb2f52e5c3a242ed18945d53078ba641c7b9954c69b0c8`;
- test `6bb5412797a9532292f8425dfdc9ac8cd088ce7f1b7d44c57937bd6a52b4e5ef`;
- README `4c291f51ba971508ccac71aa3ef9b6c61f5fd098dab8798207e39df51a9437da`;
- evidence `f4ee849aa7de5d37f6e8b9e697e536031f798689371aa2c5fc3fa923ab1d61f9`.

The focused suite passed 27/27 tests, 0 failed, in 325.5231 ms.
`npm run experiments:verify` passed. The four V8-specific tests exercise the
principal V7 corrections, while earlier matrix coverage limitations still apply.

### V7 defects corrected

- Known and opaque bytes use one descriptor-index copier requiring exact
  `Uint8Array.prototype`, rejecting SharedArrayBuffer backing and subclasses,
  and copying before retention. Ordinary caller aliases no longer back retained
  bytes. The defensive opaque-byte API still returns a fresh copy.
- Opaque bytes are added with checked Domain accounting before the opaque record
  is retained. Project byte/string/record totals use checked additions before
  flattening/publication. The V7 opaque `continue` no longer bypasses its Domain
  byte ceiling.
- Per-Domain typed and raw document IDs are rejected before retention; Project
  enumeration repeats global typed/raw document collision checks before building
  the opaque byte map. Therefore the tested known/opaque raw collision rejects and
  a duplicate typed opaque key cannot silently overwrite another byte entry.
- Domain index entries for known and opaque documents are canonical-sorted and
  both contain `payloadDigest`. Opaque document permutation yields the same index
  digest; byte mutation changes it. Known semantic array permutations intentionally
  retain equal `enumerationDigest` but different exact-payload `indexDigest`,
  correctly separating semantic enumeration from exact source identity.
- Provenance policy now participates in per-digest role/MIME/provenance constraint
  compatibility. Document revision lookup for findings is a Map rather than the
  prior O(edges * documents) scan.
- The public root-list argument is removed. Known roots derive from copied document
  metadata and require matching ID, `/` and `root`. This removes the caller's extra
  or duplicate root-list adornment channel.

### Remaining candidate-internal correctness gaps

1. **P1 opaque document placement is not enforced.** Known `parse` checks the
   document ID kind against its Domain, but the registry-first opaque branch does
   not. An opaque Asset document can carry a Data/Scene/Game typed ID and become an
   authentic blocked Domain/Project document. Removing caller root lists does not
   by itself derive domain ownership; copied opaque metadata still needs the same
   domain-kind placement fence.

2. **Global raw identity is split between documents and resources.** Project code
   checks raw collisions among all documents and separately among known resources,
   but never cross-checks the two sets. An opaque document raw ID can equal a
   non-root known resource raw ID with a different kind and pass. Because exact
   known roots intentionally share identity with their document, the correction
   needs one canonical inventory/ownership merge rather than blindly rejecting
   every document-resource match. This remains a global stable-ID correctness gap.

3. **Reference/blob records omit exact source fences.** They retain owner ID/domain
   but not source document revision, generation or schema tuple. Missing findings
   now carry revision/path, but not generation/schema. The information exists in
   the document projection and digest; it is not part of each contracted canonical
   record or an O(1) document-fence query.

4. **Opaque byte handling still lacks detached/resizable evidence.** Exact ordinary
   prototype and non-SAB checks are useful, but a detached buffer may appear as an
   accepted zero-length view and resizable ArrayBuffer behavior is not explicitly
   fenced. Proxy internal methods can execute before rejection. Tests cover SAB and
   subclass only, not detachment, resizing, caller mutation after opaque issuance,
   index-accessor count or copy failure.

5. **Array hostile shape and scalar identity remain incomplete.** `dense` requires
   Array prototype and index data descriptors but permits symbols and excess
   non-index names; Proxy traps can run. Project ID is unvalidated. There is no
   dedicated document count below the generic 100,000 per-array ceiling. Nested
   exact records are strong for JSON-created known payloads, but the suite still
   lacks broad Proxy/getter-zero and post-call mutation coverage.

6. **Accounting is bounded but still allocation-late.** A whole document byte copy,
   decoded string, JSON graph, canonical re-encoding and up to three 100,000-entry
   mapped arrays exist before combined per-document rejection. Aggregate checks
   occur after each complete document parse/copy. The accepted Domain/Project byte
   ceiling remains 1 GiB with no demonstrated memory multiplier. V8 adds no actual
   byte/depth/per-document/Domain/Project maximum-plus-one tests; M17 is still only
   an oversized sparse input-array case.

7. **Canonical sorting repeatedly serializes records.** Sort comparators recompute
   full canonical strings, and whole canonical strings are built at payload,
   document, Domain and Project tiers. This is deterministic for accepted ordinary
   values but is allocation-heavy under the stated maxima. No cached keys, compact
   representation, memory failpoint or complexity evidence exists.

8. **Provenance compatibility is only syntactic obligation merging.** V8 correctly
   rejects differing provenance-policy strings for one digest, but policy values
   are arbitrary pattern-valid labels rather than adopted policy identities.
   Required/optional use policy has no explicit merge projection, and there is no
   canonical unique-digest/use-site query or ceiling. Verification itself is an
   acknowledged external omission.

9. **Matrix coverage remains incomplete.** The suite still lacks unknown-critical,
   required-missing, reference/blob/document permutation, every direction pair,
   cross document-resource collision, opaque placement, deep mutation of every
   record class and true limit-boundary tests. The 27 passes must not be read as
   complete contract coverage.

No nominal mutable state or byte escape was found through V8 inspection, lookup or
opaque-copy APIs for accepted ordinary inputs. Projection inspection recursively
copies/freezes, lookup descriptor-copies IDs, and opaque copy returns new bytes.

### Explicit external gaps

Adopted adapter release/artifact/evidence resolution, governed platform hashing,
authentic DomainSnapshot/BlobSet/provenance verification, reservation and atomic
composition, worker/cancellation/crash/timeout fencing, production adapters and
cross-platform performance/memory evidence remain explicitly deferred. They are
separate from the candidate-internal defects above.

### Attempt 0008 disposition

Attempt 0008 materially corrects opaque accounting, byte copying, map identity,
ordering/payload fencing, provenance-obligation conflicts and indexed findings.
Opaque domain placement and document-resource global identity remain P1 internal
gaps; exact source fences and hostile/limit evidence remain incomplete. It is
**not lifecycle-eligible** and no approval claim is made.

## Attempt 0007 independent addendum

Pinned artifacts were independently reproduced:

- implementation `26205529b972834b0dd19df07197c5f58e8fce39f9310cb114702784f547f307`;
- test `acfff8f8a7cb123e70dc27d532f19a35db22633b3992402b53d3196110786418`;
- README `2a56736ad6d6415e4b65fd0af9d17aa06764dfebbfb64b0451ad20136fe51859`;
- evidence `8cc0fe9d47f8fa9b776672a49256e89455baf6efb302c3db602b44642fe2a4ab`.

The suite passed 23/23 tests, 0 failed, in 291.6717 ms.
`npm run experiments:verify` passed. The additional six tests materially improve
the prior matrix, but do not close every row or hostile boundary.

### Corrections established

- Registry family/version policy is resolved from descriptor-copied metadata
  before payload decoding. The tested unknown Scene-v2 document contains invalid
  JSON bytes yet issues, enumerates as opaque/blocking, appears in the document
  projection with `completeness: "opaque"`, and returns an equal defensive byte
  copy. Known-schema interpretation is not applied to that payload.
- Known Resource/Reference/Blob arrays are code-unit sorted before the per-document
  enumeration digest. The new resource-order permutation test proves equal Domain
  index digests for that case; final Project indexes/findings/documents remain
  sorted as well.
- Known document roots now require matching ID, `/` path and `root` role. Document
  metadata fences are nonnegative, schema tuple is retained, document IDs are
  checked against the supplied root list, and duplicate typed documents fail.
- Missing-target findings now retain document ID, document revision and canonical
  field path. Opaque findings also retain those fences. Blob records include a
  strict provenance-policy obligation string, while the README correctly denies
  that this verifies provenance.
- Domain and Project known bytes/decoded strings/record counts are accumulated;
  Project aggregates are checked before flattening/publication. Recursive frozen
  inspection, descriptor-safe authenticated lookup, caller-byte copying and
  Project ID/registry/fence/projection digest binding remain present.

### New P1 correctness defects

1. **Opaque documents bypass the Domain aggregate gate.** The opaque branch adds
   `totalBytes` and immediately `continue`s; the 1 GiB/64M-string/1M-record check
   exists only at the end of the known branch. A Domain owner can therefore be
   published retaining up to 100,000 individually 16 MiB opaque documents. The
   later Project gate rejects composition, but the oversized nominal Domain owner
   and private byte retention already escaped. Plain `+=` is used rather than
   checked arithmetic. This contradicts the README's Domain gate claim.

2. **Opaque byte identity can collide and overwrite.** Only per-Domain typed
   document IDs are checked. Opaque IDs are not domain-placement checked and are
   excluded from the global typed/raw resource collision scan. Two domains can
   therefore issue opaque documents with the same typed ID. During publication,
   `opaqueBytes.set(key(item.id), ...)` silently replaces the first bytes with the
   second. Projection can contain both descriptors while the copy API returns only
   the last bytes. This is an exact-byte authority failure, not an external
   BlobSet omission.

3. **The caller-provided root list is not authentic or exact.** `rootIds` is a
   public array supplied beside the documents, not a nominal Domain inventory
   owner. Every document must be present in its Set, but extra roots and duplicate
   roots are accepted, and no equality/cardinality check proves every listed root
   resolves exactly once. Known parsing separately checks placement; opaque
   document IDs do not. The tests build the list directly from the same caller
   documents, so they cannot prove independent completeness authority.

4. **Known Domain index digest dropped exact payload digest.** Its complete-
   document tuple includes `enumerationDigest` but omits `payloadDigest`, while the
   opaque tuple includes payload digest. Semantically equivalent reordered known
   payloads intentionally share an enumeration digest and therefore also share a
   Domain index digest despite different exact canonical bytes. The final Project
   document projection does bind known payload digest, but the supposedly exact
   Domain fence does not. Whether semantic normalization is desired for closure
   does not authorize an exact DomainSnapshot index to forget payload identity.

### Remaining correctness and evidence gaps

- **Opaque byte hostile boundary:** the branch accepts any `instanceof Uint8Array`
  and does not require exact prototype or reject SharedArrayBuffer backing,
  detached/resizable buffers or subclasses before copying. `new Uint8Array(source)`
  is not evidence of an atomic SharedArrayBuffer snapshot. The one opaque test uses
  an ordinary array and does not test source mutation/accessors after issuance.
- **Single-parse/accounting overclaim for known bytes:** `parse` copies/decodes the
  bytes, but the issuer then directly reads and decodes `input.canonicalBytes`
  again to count bytes/strings. This is a second decode and re-enters the caller
  object rather than using retained parse measurements; a Proxy can change or trap
  that access. Exact ordinary records make normal inputs stable, but the advertised
  single-parse boundary is not literal.
- **Permutation coverage:** only Resource order within one document is permuted.
  References/blobs are sorted in source and likely corrected, but document order
  is untested. Opaque documents are never sorted before Domain index hashing, so
  permuting opaque input documents changes `indexDigest` and Project digest.
- **Provenance/constraint semantics:** `provenancePolicy` is retained and digested,
  but same-digest constraint comparison still covers only role + MIME, not
  provenance policy (or an explicit merge rule for required/optional policy).
  Conflicting provenance obligations at different use sites can pass. The new
  test proves foreign blob source rejection, not provenance conflict behavior.
- **Findings algorithm:** missing-reference revision uses `known.find(...)` for
  every missing target, producing O(references * documents) worst-case work under
  accepted million-record inputs. Findings still omit generation/schema tuple;
  unknown-byte findings use `/` rather than a schema-owned path, appropriate only
  as a document-level diagnostic.
- **Limits:** known JSON still allocates before depth/count validation, three
  100,000-entry arrays can be mapped before their combined limit, Project arrays
  flatten after the scalar check, and no maximum/plus-one byte/depth/Domain/Project
  tests exist. M17 remains only a generic oversized document-array test. Aggregate
  byte ceiling is 1 GiB, far above the contract's provisional 64 MiB enumeration
  target, with no measured multiplier.
- **Older matrix holes remain:** unknown-critical code, required-missing target,
  reference/blob/document permutations, blob provenance conflict, every direction
  pair, full nested getter-zero/Proxy corpus, deep mutation of every projection
  class, and actual maximum/plus-one limits are not tested. `dense` still accepts
  symbols/excess non-index array keys and invokes Proxy internal methods. Project
  ID is unvalidated.

### Explicit external authority/platform gaps

Adopted release/artifact/evidence registry issuance, governed platform hashing,
authentic DomainSnapshot/BlobSet/provenance verification, source reservation and
composition transaction, worker/cancellation/crash/timeout fencing, production
adapters and cross-platform performance/memory evidence remain explicitly
deferred. They are separate from the V7 defects above.

### Attempt 0007 disposition

Attempt 0007 genuinely corrects registry-before-parse opaque handling for ordinary
inputs, known-record permutation digesting, exact known roots, finding fences and
provenance-obligation retention. Opaque aggregate escape, opaque ID/byte overwrite,
caller-authored root inventory and incomplete Domain byte fencing are P1
correctness gaps. It satisfies neither closure contract and is **not lifecycle-
eligible**. No approval claim is made.

## Attempt 0006 independent addendum

Pinned artifacts were independently reproduced:

- implementation `1e98e71918e106d3ea1e0b4e83047d8f4e3764c446f5e1e0a628055c138d5fbb`;
- test `79d609a0ea93c03af981015c9ca31b95351975b364ffaa1c98e09d3a477bdbaa`;
- README `0ed8bfb0bae96769731245c0582ee5129b650841b339fc728e3be244e36d6959`;
- regression matrix `8b22d4068a5a3d54364a9595d732d364674980a7afe7537098c01d19d14af4e9`;
- evidence `b3bb29552d95e19b2f1891bd6bae8807425f2776e61fb176a3a40cc60754f4fe`.

The suite passed 17/17 named rows, 0 failed, in 266.9275 ms.
`npm run experiments:verify` passed. This proves those exact assertions, not all
multi-part statements in `REGRESSION_MATRIX.md`.

### Matrix-to-test audit

- M01, M02, M03, M11, M12, M13 and M14 exercise their principal branches.
- M04 proves only a Domain `indexDigest` changes with schema version; it does not
  inspect the Project projection or vary schema ID.
- M05 proves nominal registry rejection and one unknown optional Scene version.
  It does not prove the unknown-critical code, exact version/artifact binding or
  the blocked owner's preservation completeness.
- M06 checks negative generation only, not document revision, schema version or
  domain revision, and does not test unsafe/non-integer values.
- M07 compares two identical default constructions. It does not permute documents,
  resources, references, blob uses or findings and does not inspect code-unit order.
- M08 creates an exact typed duplicate only; cross-kind raw collision is untested.
- M09 checks foreign reference source only; blob source ownership is untested.
- M10 checks optional missing target only; required missing target/blocking is
  untested and findings are not checked for source document/path/revision.
- M15 supplies a malformed digest with a valid source. It does not test missing or
  foreign blob source.
- M16 checks one retained Resource is frozen and one accessor-bearing lookup ID is
  rejected. It does not mutate the returned projection, test all nested record
  classes, forged enumeration inspection, or ordinary caller-byte mutation.
- M17 uses a sparse 100,001-element *document input array*. It reaches the generic
  `dense` length ceiling (or accessor path), not byte, depth, combined per-document
  records, Project records, maximum/plus-one at each boundary, checked aggregate
  bytes, failure before publication or allocation failure.

The matrix's “every M01–M17 row” phrasing therefore overstates hostile and boundary
coverage even though all 17 test functions pass.

### New or remaining correctness defects

1. **P1 permutation determinism still fails.** Projection arrays are globally
   code-unit sorted, but each document's `enumerationDigest` is computed earlier
   over payload-order `resources`, `references` and `blobs`. That digest enters the
   Domain `indexDigest`, Project fences and document projection. Permuting otherwise
   identical record arrays therefore changes Domain and Project digests despite the
   sorted final indexes. M07 cannot detect this because it uses identical order.

2. **P1 unknown-schema handling parses with the known fixture schema before
   registry lookup.** Domain issuance requires the exact known payload shape,
   validates placements and requires a root for every document. An actual unknown
   optional opaque payload cannot round-trip arbitrary canonical bytes; unknown
   resources/references/blob uses are inferred during parse then discarded at
   enumeration. The public blocked projection excludes unknown documents entirely
   (`documents` contains `known` only), leaving only a finding and an indirect
   Domain index digest. This is not the contracted exact opaque preservation and
   completeness-unavailable owner.

3. **Root semantics are weaker than “exact root.”** A matching resource ID is
   sufficient regardless of path or role; `/x` with role `x` passes as the root.
   Scene document IDs may be Entity/Component under `roots.scene`, so no separately
   identified exactly-once Scene domain root is established. Resource path
   uniqueness is not enforced.

4. **Document/reference authority records remain incomplete.** References and
   blobs retain document ID/domain but not source document revision, schema tuple
   or canonical per-record source fence. Findings contain only code, target detail
   and blocking: owning document, revision and field path are absent. Duplicate
   unknown document raw values across kinds can evade the global raw-resource scan
   because unknown documents are excluded.

5. **Blob semantics remain partial.** Same-digest constraint agreement checks only
   role and MIME, not required/optional policy or provenance policy. There is no
   canonical unique-use/digest index exposed, unique reachable-digest limit or
   evidence for source ownership branch. BlobSet equality, actual bytes and
   provenance are explicit later omissions, but these enumeration semantics are
   independent correctness gaps.

6. **Allocation limits regress from attempt 0005.** V6 has no aggregate Domain or
   Project byte/string counters. Up to 100,000 documents can each copy/decode as
   much as 16 MiB before an owner is published; the input-array ceiling is reused
   from `perDoc` rather than a document ceiling. Project record count is checked
   only after `known.flatMap` allocates all three aggregate arrays. Each document
   may transiently map three 100,000-entry arrays before the combined limit check,
   and JSON/canonical strings allocate first. Bounds are finite per object but do
   not provide safe aggregate accounting or preallocation behavior.

7. **Hostile/exact-array coverage remains incomplete.** `dense` requires an exact
   Array prototype but does not reject symbols or excess non-index string keys;
   Proxy internal methods execute. Resizable/detached buffers, Proxy arrays,
   nested getter-zero, excess array keys and buffer mutation are not in the suite.
   Project ID is still unvalidated. `inspect` returns a genuine recursive frozen
   copy, and lookup descriptor-copies its ID, so no nominal state escape was found
   through those two APIs.

8. **Canonical sort/digest work is allocation-heavy.** The comparator recomputes
   full canonical strings repeatedly during O(n log n) sorts, while per-document,
   index and Project digests build additional whole strings. No cached canonical
   keys, compact tuples, memory evidence or performance measurement exists. This
   is a correctness risk under hostile accepted maxima even before the explicitly
   missing release benchmarks.

### Corrected behavior retained

The source does restore document placement, matching-ID root presence, duplicate
typed document/resource and raw resource checks, schema tuple inclusion in Domain
index and known document projection, nonnegative fence helpers, same-document
reference/blob source checks, missing-target policy, domain/kind direction,
semantic duplicate keys, basic blob constraints, canonical final projection sort,
deep defensive inspection and descriptor-safe nominal O(1) lookup. Project ID,
registry digest, fences and projection are bound by the Project digest. These are
real fixture improvements, subject to the gaps above.

### Explicit authority/platform omissions

Adopted adapter release/artifact/evidence resolution, governed platform digest,
authentic DomainSnapshot/BlobSet/provenance owners, reservation and composition
transaction, worker/cancellation/crash/timeout fencing, production adapters and
cross-platform scale/performance evidence remain explicitly excluded. They are
not counted as new V6 regressions, but remain mandatory before authority use.

### Attempt 0006 disposition

Attempt 0006 passes all 17 named tests and restores several V5 semantics. The
matrix does not cover all of its own rows' subclaims, and permutation digesting,
opaque unknown schemas, root/finding authority and aggregate allocation remain
material correctness gaps distinct from the declared platform omissions. It is
**not lifecycle-eligible** and no approval claim is made.

## Attempt 0005 independent addendum

Pinned hashes were independently reproduced:

- implementation `05e5ddf5a9c3bd58e1247d8085d27e2fbec7a96bab6a2536d975128cd148e154`;
- test `c3cb0758f2bab9f666f75daaf73dc2558159b496d3ff24a72d30b5c2c070a70e`;
- README `13668e50048032e1abf541ffb5d7764195758326ffe064a6f405c755450c7e00`;
- evidence `5dcd1f46213fedd39210e907beccb1e112ebb151641f4ee22b8833d0f2551889`.

The focused suite passed 4/4 tests, 0 failed, in 162.6522 ms.
`npm run experiments:verify` passed. The evidence remains explicit research-only
material with no scale or lifecycle claim.

### Corrections established in the self-contained owner

- Each accepted document is descriptor-copied, byte-copied, decoded and parsed
  once. The same validated strict Resource/Reference/BlobUse records feed retained
  domain state, lookup, projection, per-document enumeration digest and Project
  digest; attempts 0003/0004's multi-layer reparse is removed.
- Exact ordinary document/payload/nested record and ID shapes, exact policies,
  scalar patterns, canonical UTF-8 JSON re-encoding, non-shared exact-prototype
  byte input and caller byte isolation are implemented. The accessor array test
  proves one getter-zero case; the post-issue mutation test proves the retained
  owner no longer depends on the caller's ordinary byte buffer.
- Per-document bytes are bounded before decode. Depth is bounded during canonical
  re-encoding, strict arrays are bounded before their descriptor-copy allocation,
  and combined per-document count is checked before owner retention. Checked
  domain and Project byte/string/record sums precede owner publication and Project
  flattening respectively. A failed aggregate check retains no public owner.
- Project digest explicitly includes Project ID, registry digest, four fences and
  the strict projection. Projection documents retain revision, generation,
  payload digest and per-document enumeration digest. Public owner counts and
  `clean`, plus a private authenticated Map-backed presence query, exist.
- Resource kind placement is rejected at document issuance. Consequently every
  accepted typed target kind has one fixed actual owner domain; the later declared
  domain-direction check is sufficient and the `target.ownerDomain !== declared`
  branch is defensive/unreachable for an authentic non-colliding target.

### New correctness regressions and gaps

1. **P1: root completeness was lost.** The issuer accepts a known document with
   zero resources and never requires a resource matching the document ID/domain
   root. It also does not constrain the document ID kind to its owning domain.
   Thus an empty Project or a Scene document identified as Game can publish. The
   placement test proves only that emitted resource kinds match a domain, not that
   required roots or complete inventories exist.

2. **P1: schema identity is not bound by retained digests or projection.**
   `schemaId` and `schemaVersion` are validated, then omitted from `Document`'s
   index-digest tuple, the public document projection and Project projection.
   Changing only schema ID/version therefore leaves the domain index and Project
   enumeration digest unchanged. Worse, no registry binding lookup occurs:
   arbitrary/unknown schemas are interpreted by the fixed adapter with no
   critical/opaque finding. Per-document `enumerationDigest` covers emitted
   records but not schema tuple, document revision or generation.

3. **P1: duplicate and blob validation regressed.** There is no semantic duplicate
   reference check, duplicate blob-use check, resource-path uniqueness, blob
   role/MIME/policy constraint merge, unique digest ceiling, or provenance policy.
   Blob-use sources are never checked for existence or declaring-document
   ownership at all. Repeated or foreign-source blob uses can publish clean.
   Missing-reference findings omit source document, revision and field path, and
   duplicate missing edges yield duplicate diagnostics.

4. **P1 determinism: global indexes are not canonically sorted.** Documents are
   sorted by typed document ID, but resources/references/blob uses preserve array
   order from payloads; findings preserve reference traversal order. Permuting
   semantically identical adapter output changes per-document and Project digests.
   Both contracts require canonical sorted indexes and byte-identical permutation
   results. Duplicate document IDs also lack an independent rejection.

5. **Fence scalar validation is incomplete.** Document revision, generation and
   schema version accept negative safe integers. Domain issuer does not validate
   Project ID, domain or domain revision before indexing; empty Project IDs and
   negative revisions can become authentic owners. String ceilings count UTF-16
   code units rather than the contracted UTF-8 sizes where applicable.

6. **Checked accounting still follows temporary allocation.** This is honestly
   disclosed for JSON.parse. Additionally, each of the three arrays may allocate
   100,000 input and mapped records before the combined 100,000 document check,
   so up to roughly 300,000 strict records can be built transiently. The complete
   canonical string is allocated for the byte-equality check and again for record
   digests. A rejected later domain document leaves all earlier local documents
   allocated until unwind. These are bounded research costs, not preallocation or
   streaming guarantees; maximum/plus-one and allocation-failure evidence is
   absent.

7. **Hostile/query and projection evidence is incomplete.** `dense` rejects
   symbols but not excess non-index string keys; Proxy internal methods can run.
   Detached/resizable buffers and nested getter-zero cases are untested.
   `inspectProjectSchemaEnumerationV5` returns a defensive structured clone but
   not a frozen projection. `hasProjectSchemaResourceV5` directly reads the
   caller ID properties rather than exact descriptor-copying an ID, so accessors
   and coercion-capable hostile inputs can execute. The four tests do not inspect
   generations/digests/readiness/counts/O(1), bounds, direction, missing targets,
   deep projection behavior, or lookup hostility.

### Intrinsic fixture/platform gaps (explicit and unchanged)

The registry is a nominal WeakSet owner but its digest is a fixed label, not an
adopted release/artifact/evidence table. Public issuers manufacture domains;
`node:crypto` is not governed platform digest authority. There is no authentic
BlobSet/provenance verification, reservation/consume/release transaction,
current-generation recheck, worker/cancellation/crash/timeout/late-result fence,
production adapter suite, scale benchmark, memory measurement or cross-platform
evidence. These are explicit research omissions rather than new attempt-0005
defects, but remain P1 prerequisites for Project authority.

### Attempt 0005 disposition

Attempt 0005 is architecturally clearer: one copied parse and one strict record
set now drive its owner and Project-bound digest, with useful checked aggregate
accounting. However root/schema binding, duplicate/blob semantics and canonical
sorting regressions are new P1 correctness failures independent of the declared
platform omissions. It satisfies neither closure contract and is **not lifecycle-
eligible**. No approval claim is made.

## Attempt 0004 independent addendum

Pinned hashes were independently reproduced:

- implementation `1fee9c97388a1d89980f03491615a069d1f14c1c95099a8e19cf83bfa5c09780`;
- test `c016b112e2997226602365e411f3eddeba3cfb3471b9e7a0587ba0232ad54992`;
- README `7973dc13de0dd09bc96059eda56b1ea10300329ba47f298695586aa708aed319`;
- evidence `fee83340b8cb90ee460265dbcd5c159a3ae69c8d9e0926fea130f890d63704b7`.

The focused suite passed 4/4 tests, 0 failed, in 277.1059 ms.
`npm run experiments:verify` passed. Classification remains research-only and
the attempt makes no approval or lifecycle claim.

### Corrections proven or supported

- The 16 MiB per-document byte check occurs before TextDecoder/JSON parsing.
  Parsed depth is checked before v3's canonicalization, and the per-document
  resource + reference + blob count is checked before reference retention and
  before v3 record mapping. Project retained-count rejection occurs before v3
  enumeration and publication.
- Every declared reference target kind is mapped to its owning domain and checked
  against the exact contracted domain matrix, including missing targets. The
  missing Asset -> Data test reaches and proves that branch.
- The v4 digest is computed from the deeply copied strict projection plus exact
  four public domain fences and v4 registry digest, rather than merely wrapping
  the v3 digest. Code-unit canonical ordering is retained.
- `copyFreeze` recursively rebuilds and freezes arrays, records and nested IDs.
  Inspection repeats that copy, so returned mutation cannot alter retained state.
  The test proves nested freezing. Caller mutation of the original document bytes
  after domain-owner issuance leaves enumeration digest unchanged, proving the
  synchronous v3-owned byte copy isolates ordinary ArrayBuffer aliases.
- Expected document fields are exact by own-name set; document symbols, missing/
  excess fields and accessors on expected fields are rejected. The focused test
  exercises one case of each class.

### New correctness defects and incomplete claims

1. **P1: Project ID is absent from the new authoritative digest.** `projection`
   contains records, findings, fences and registry digest, but not `projectId`.
   The owner exposes `projectId` separately while `digest = hash(canonical(
   projection))`. Two otherwise identical fixture Projects therefore receive the
   same enumeration digest, contrary to both contracts' requirement that the
   enumeration owner bind exact Project ID. `clean` is also not explicit, though
   it is derivable from the bound findings in this fixture.

2. **The “actual forbidden target” test does not test actual-owner resolution.**
   Both direction tests fail in v4's declared-kind loop before v3 runs. Given v3's
   domain-owned resource-kind invariant, kind -> domain is sufficient for present
   targets, but the test name overclaims branch coverage. There is no test for an
   allowed declared direction with a present target, required/optional missing
   finding preservation, or all matrix pairs. Schema-declared target kind remains
   implicit in the target typed ID rather than a separately bound adapter field.

3. **Bounds still occur after material allocation.** JSON.parse allocates the
   entire bounded document before depth/count checks; the README honestly denies
   streaming. A 100,000-entry array is allocated before its record count is
   known. `references.map` allocates/copies every reference before domain retained
   total is checked, and `references.push(...inspected.references)` can hit engine
   argument limits independently. V3 and v2 subsequently decode/copy/map the same
   documents again.

4. **Aggregate bytes are unbounded.** Per-document 16 MiB and inherited 4,096
   documents allow an impractical theoretical retained byte total. No Project or
   domain canonical-byte sum, checked allocation arithmetic, decoded-string or
   heap ceiling exists. Record count does not bound large strings or documents
   with few records. `MAX_DEPTH` limits recursion after parse but is not an
   allocation bound. No maximum/maximum-plus-one byte/depth/record tests exist.

5. **The v4 pre-inspection hostile boundary is weaker than v3.** It iterates the
   caller document array before v3's dense descriptor copy, so array iterators,
   accessors or Proxy traps may execute. `exactDocument` does not first require an
   exact ordinary prototype and invokes Proxy internal methods. `inspectDocument`
   accepts Uint8Array subclasses and SharedArrayBuffer-backed views long enough to
   decode them; v3 rejects them later, but hostile/shared bytes have already been
   observed. Nested payload records are read directly during pre-inspection and
   only receive v3 exact-shape validation afterward. The test covers only ordinary
   document extras/symbol/accessor, not nested getters (JSON cannot create them),
   Proxy arrays, subclasses, SAB mutation or detachment.

6. **Projection authority is deep-frozen but incomplete.** V4 drops the nominal
   O(1) lookup API introduced by v3 because a v4 owner cannot be passed to v3's
   authenticated lookup. It also omits explicit counts/readiness, per-class and
   per-document digests, registry contract/artifact metadata and document
   generations. Thus deep immutability is corrected, but the contracted projection
   and query surface is not complete.

### Intrinsic fixture authority gaps (unchanged)

The registry and adapter evidence are self-issued labels rather than resolved
adopted artifacts; domain owners and completeness are publicly manufactured;
hashing uses direct `node:crypto`; there is no platform digest owner, authentic
BlobSet equality, byte/MIME/provenance owner, unique reachable-set authority,
source reservation/consume/release transaction, generation/current-fence recheck,
worker/cancellation/crash/timeout handling, production adapters, or performance/
memory evidence. Those are deliberate research omissions, not regressions in
attempt 0004, but each remains P1 for native Project authority.

### Attempt 0004 disposition

Attempt 0004 genuinely improves missing-target direction, ordinary byte-alias
isolation, recursive defensive projection and the relationship between strict
records/fences and its digest. The omitted Project ID is a new P1 digest defect;
aggregate-byte/allocation timing and the pre-inspection hostile boundary remain
material correctness gaps. Together with the intrinsic fixture omissions, this
attempt satisfies neither closure contract and is **not lifecycle-eligible**.
No approval claim is made.

## Attempt 0003 independent addendum

Pinned hashes were independently reproduced:

- implementation `d07126906a90dfd22f02f414e530ffe28144c81c0f07e263c74106ad6f89bef9`;
- test `4f6385a084250a8fcbacaeed4f4f3a55586794a9e3d74210751f04489452a9cd`;
- README `10a454faf56f75ea3db7f799ce593d659997034f73a12fa7406687d77034b5a9`;
- evidence `6dd8477af66dc4423719fc861659e9ffe98c8c982a70fbc6f630d8bba0720aa2`.

The pinned suite passed 4/4 tests, 0 failed, in 200.3888 ms.
`npm run experiments:verify` passed. The attempt remains honestly classified as
research-only and its evidence denies approval and lifecycle eligibility.

### Corrections present in source

- Payload, document, ID, resource, reference and blob-use records now require
  explicit field sets, ordinary object prototypes, data descriptors and no
  symbols. Scalars have noncoercive policy/string/pattern limits. Resource kinds
  are constrained by owning domain.
- `Uint8Array` subclasses and SharedArrayBuffer-backed views are rejected, and
  document bytes are bounded at 16 MiB before JSON decoding.
- Semantic reference identity is source + target + path, so ancillary semantic
  or policy changes cannot evade duplicate detection. Blob identity is source +
  digest + path, so role/MIME/policy changes at one use site cannot evade it.
- The v3 direction check resolves an existing target through the global resource
  map and compares its actual owning domain with the declaring document domain.
  This corrects kind-only direction for present targets.
- The authentic enumeration owner retains a private Map and exposes nominal
  average-O(1) `hasProjectSchemaResourceV3`; forged owner shapes are rejected.
  Inspection returns a structured clone, so caller mutation cannot alter retained
  state.

### Evidence overclaims and incomplete corrections

1. **Limits are pre-spread, not preallocation.** Every document is already JSON-
   decoded and all resource/reference/blob objects and arrays are allocated before
   the domain total is checked. All domain record sets already exist before
   `flatMap` allocates another Project document array and the Project total is
   checked. Per-array `dense` allocates up to 100,000 entries before mapping.
   Four accepted domain owners can retain up to four million records before the
   one-million Project rejection. `LIMIT.depth` is unused. There is no aggregate
   byte/memory arithmetic, preflight header, allocation failpoint, or benchmark.

2. **Actual owner-domain direction is not tested.** The named direction test only
   enumerates the valid default fixture and exercises lookup. The cross-domain
   test rejects an Asset document's illegal `game` resource kind before creating
   a reference. No present-target forbidden direction reaches the v3 direction
   branch. Missing targets have no owner domain and fall through to v2's still-
   overbroad kind table, so Game/Scene missing Entity/Component targets are not
   rejected as the contracted matrix requires. Schema-declared target kind is
   still absent.

3. **Exact-shape coverage is narrow.** Source inspection shows useful checks, but
   the four tests cover a document symbol and invalid resource role only; they do
   not exercise excess/hidden fields, nested symbols/accessors, sparse/excess-key
   arrays, Proxy traps, invalid policies/paths/MIME, or getter-count-zero across
   every nested record. `dense` rejects symbols but not excess non-index string
   keys. Proxies can run `getPrototypeOf`, symbol, name and descriptor traps.

4. **The mutation-alias test does not mutate an alias.** It tests a symbol and a
   SharedArrayBuffer view. Exact ordinary ArrayBuffer-backed `Uint8Array` excludes
   shared concurrent mutation and execution is synchronous, which is a useful
   platform argument, but no post-call source-byte mutation test proves retained
   index/digest stability. Detached buffers and resizable/growable buffers are not
   tested. V3 parses the caller bytes first and v2 later copies/parses the same
   bytes; there is no single privately owned byte snapshot shared by both passes.

5. **“Frozen projection” is shallow and untested.** Both retained and returned
   projections freeze only the top-level object; their arrays and records remain
   mutable. Returned values are defensive clones, so this does not escape private
   authority, but it does not satisfy a deep-immutable projection claim. The test
   neither calls inspection nor attempts mutation. The private lookup Map and its
   values are mutable by module code but do not escape; only lookup presence, not
   canonical record lookup, is exposed.

6. **Semantic duplicate and direction validation are layered ahead of v2 rather
   than incorporated into one canonical owner.** V3 builds a stricter record
   model, then v2 independently copies and reparses the original bytes and owns
   the published projection/digest. The v3 digest is only `hash("v3\0" +
   v2.digest)`; it does not directly serialize the stricter v3 records, lookup,
   semantic-key sets, limits or direction result. Determinism currently follows
   from the same input bytes, but the architecture duplicates allocation and
   leaves the stricter proof indirect rather than self-describing.

### Remaining P1 authority gaps

Attempt 0003 deliberately retains the attempt-0002 fixture authorities. Registry
artifact/evidence hashes are not resolved adopted artifacts; digesting uses
direct `node:crypto`; public fixture issuers manufacture registry and domain
owners; no exact generation/current-fence reservation or atomic consumption
exists; roots are not authentic Project inventory; unknown-schema completeness
remains blocked-only; BlobSet equality, byte/provenance authority and unique
reachable-blob constraints are absent; and there is no worker, cancellation,
crash, timeout or late-publication fence. Public projection also omits the full
contracted revisions/index/registry/per-class/per-document digest, count and
readiness view.

### Attempt 0003 disposition

Attempt 0003 contains useful hostile-shape, semantic-key, target-owner and lookup
ideas, and all four focused tests pass. The test names overstate coverage, and the
preallocation, missing-target direction, immutable projection and single-owner
digest corrections are incomplete. Material P1 authority gaps remain unchanged.
It is **not lifecycle-eligible** and no approval claim is made.
## Attempt 0015 independent addendum

### Reproduced evidence

- Pinned implementation SHA-256: `1b0f7a19f4b50e9048da3696bf78b818c816999903d90c0cc6e0f5cd8bbb433a`.
- Pinned test SHA-256: `f390b95391ea126b840fa947a021b2b72571570992e35486d5f04cd846804ea1`.
- `node --experimental-strip-types --test --test-reporter=spec experiments/project-schema-enumeration-owner/attempt-0015/project-schema-enumeration-owner-v15.test.ts`: **53/53 passed**, 0 failed, 299.5925 ms total reported duration.
- `npm run experiments:verify`: passed; classification summary was `active-benchmark: 88`, `test-oracle: 113`, `browser-fixture: 69`, `rejected-candidate: 6`, `retired-evidence: 2`.

### Corrections confirmed

- `projectSchemaDigestV15` accepts `unknown` and uses exhaustive primitive equality checks. Every value other than the two exact strings rejects before property access; the attempt-0014 foreign-purpose fallthrough is corrected.
- Readiness is calculated once during enumeration and the same frozen object is returned in O(1). Independent counts preserve simultaneous required-missing, optional-missing, opaque-critical and opaque-optional conditions, together with stable document/resource/reference/blob/finding/blocker counts.
- Use-site multiplicity is now explicit immutable registry state and participates in the fixture registry digest. The configured matrix is enforced during enumeration: Game is single for all three record types; Scene permits multiple references; Asset permits multiple blob uses; Data permits multiple resources.
- The prior exact-shape, canonical-byte, ID collision, root, direction, source-fence, semantic/exact digest, retained-byte, defensive-copy, pointer and Unicode policies remain exercised. The additional tests cover exhaustive runtime purpose rejection, simultaneous readiness categories and both allowed and rejected multiplicity cases.

### Remaining candidate-internal correctness defects

1. **P1: multiplicity and the public query cardinality disagree.** For a permitted
   multiple reference or blob use-site, construction executes
   `if (!referenceLookup.has(use)) referenceLookup.set(use, reference)` (and the
   equivalent blob branch). `findProjectSchemaReferenceUseV15` and
   `findProjectSchemaBlobUseV15` accept only owner + source + path and return one
   record. Consequently, the registry can authorize two records at exactly that
   key while the query silently exposes only the canonically input-first record.
   The new test proves enumeration acceptance but never queries the two accepted
   Scene references or Asset blob uses. This is not a performance limitation: it
   is an incomplete/ambiguous authority projection. Smallest correction: make
   multiplicity-enabled lookups return a frozen ordered collection, or require a
   further registry-defined discriminator in both the uniqueness key and query.

2. **P2: readiness is O(1) only after eager construction scans and allocations.**
   The returned object is correctly cached, but construction separately maps and
   filters the findings several times. That is acceptable as a current research
   tradeoff, but it is not evidence for bounded construction cost. `completeness`
   remains a lossy headline (`opaque` wins over `blocked`); the independent
   counters are the authoritative simultaneous view.

3. **P2: registry issuance is not nominally bound into DomainOwner state.** A
   DomainOwner records documents and an index digest but not the registry owner or
   registry digest used to interpret it; enumeration applies the registry passed
   later. The fixed fixture issuers currently manufacture equivalent registries,
   so this is not exposed by the 53 tests, but a real versioned registry must
   reject cross-registry composition or bind the exact registry identity/digest
   into each subordinate owner and fence.

4. **P2: purpose-labelled projections are still structural values.** Exhaustive
   selection prevents accidental fallthrough, but a caller can manufacture an
   identical `{ purpose, digest }` object. A downstream API that requires nominal
   semantic/exact authority still needs separately branded owners or authenticated
   consumers rather than trusting this projection shape.

No mutable retained-state escape was found in the newly reviewed surfaces.
Resource lookup remains unambiguous by typed resource ID. Findings still require
O(F) defensive copying by design and the public indexed surface remains partial.

### External authority and performance gaps (not new v15 defects)

The registry remains a public fixture issuer rather than an adopted, artifact-
evidenced schema/version authority; hashing is direct `node:crypto`; DomainSnapshot,
BlobSet, provenance, transaction/current-revision reservation, worker/cancellation,
and production adapter authorities are absent. There is still no representative
allocation/latency benchmark or worker cancellation/late-publication evidence.
These explicit omissions must not be confused with the query-cardinality defect
above.

### Attempt 0015 disposition

Attempt 0015 corrects runtime digest-purpose validation and materially improves
readiness and registry-described multiplicity. However, its permitted multiplicity
cannot be represented by its single-result use-site query API and silently hides
accepted records. Together with the remaining nominal/external authority and
performance gaps, it is **not lifecycle-eligible**. No approval claim is made.
## Attempt 0016 independent addendum

### Reproduced evidence

- Pinned implementation SHA-256: `d388486d6f0b865317bc7cea804b00a6944b6bd64878fb850f0556bf1e5df404`.
- Pinned test SHA-256: `467f5d24036091aac6e32c3febaad464a41cd98826000effa429667c1fcd8797`.
- Focused Node suite: **56/56 passed**, 0 failed, 311.7572 ms reported duration.
- `npm run experiments:verify`: passed with `active-benchmark: 88`, `test-oracle: 117`, `browser-fixture: 69`, `rejected-candidate: 6`, `retired-evidence: 2`.

### Multiplicity correction confirmed

- Resource, reference and blob use-site indexes now map each key to an array rather
  than silently retaining the first record. They are populated from the already
  canonical global projection, so result order is independent of source input
  permutation.
- Scene reference and Asset blob queries return every permitted record. Data has
  an explicit resource-use query for its permitted multiplicity, while typed
  resource-ID lookup correctly remains singular under global typed-ID uniqueness.
- Each public query authenticates the EnumerationOwner, descriptor-copies and
  validates hostile IDs, validates the pointer, and returns a new deeply frozen
  array/record graph. Missing keys return a new frozen empty array. Caller mutation
  cannot reach the retained arrays or records.
- The added tests exercise canonical permutation equality, multiple results,
  frozen arrays and records, mutation rejection, repeated query, missing result,
  forged owner, accessor ID with zero getter calls, and all three configured
  multiplicity domains. Prior v15 behavior and the earlier invariant matrix remain
  green.

### Remaining internal issues

No new P1 correctness defect was found in the attempt-0016 multiplicity/query
correction. The attempt-0015 first-record loss is resolved.

1. **P2 registry composition fence remains absent.** A DomainOwner is still not
   nominally bound to the exact RegistryOwner/digest under which its documents and
   root policy were interpreted. Enumeration applies the later registry argument.
   The fixed public fixture registries are equivalent today, so this is latent in
   the isolated candidate, but a versioned/adopted registry must bind and reject
   cross-registry subordinate owners.

2. **Grouped-index construction has unmeasured quadratic copying.** For every
   projected record, each index update creates
   `[...(prior ?? []), record]`. A heavily concentrated permitted use-site therefore
   copies 1 + 2 + ... + N elements before freezing, despite the Project record cap.
   Query lookup is average O(1) plus the necessary O(K) defensive result copy, but
   construction allocation/time is not bounded by current evidence. This is a
   performance/allocation gate rather than a demonstrated semantic failure; use
   mutable private buckets during construction, then sort/freeze once, before any
   lifecycle claim.

3. Digest-purpose results remain structural labels rather than nominal downstream
   authorities. Readiness remains cached and defensive, while findings and
   multi-record results intentionally require output-sized copies. The public
   indexed query surface is still only a selected subset of the full projection.

### External authority and lifecycle disposition

Adopted schema artifacts/evidence, governed digest owners, authentic DomainSnapshot
and BlobSet owners, provenance, transaction/current-revision reservation,
worker/cancellation/late-publication fencing, production adapters, and
representative latency/memory benchmarks remain explicit external gaps. Attempt
0016 is a sound correction of the reviewed multi-record query defect, but these
authority and performance gates prevent lifecycle advancement. It is **not
lifecycle-eligible**, and no approval claim is made.
## Attempt 0017 independent addendum

### Stable files and reproduced hashes

The attempt directory was treated as immutable. SHA-256 values reproduced from
the reviewed files are:

- `project-schema-enumeration-owner-v17.ts`:
  `35ec86ec1d55a0d1aff36dbd8c9a124868bfcf0d83c1b8b3de3dacd32a323563`
- `project-schema-enumeration-owner-v17.test.ts`:
  `15b2b4cb01ad0748b5a0835e1b9a4860efb5434271438b63aa0c4039eb285b97`
- `benchmark.ts`:
  `33af000cbe4b490519f67a4a7bbfd09258c8539803d6217e3850c0639f5eae81`
- `benchmark.mjs`:
  `5d70180965d578def380cf761890d3a0efe8abbf82a77b804b0fe66c0f297093`
- `benchmark-worker.mjs`:
  `5d2b7d9091def8b6809f4353887c5d8ab55df0f3c9265eabf8f9d7ec69533e4e`
- `README.md`:
  `395bdea9c8adb909706ae29424c02201ea56f0592b6fde5f3757c50863327e43`
- `evidence.json`:
  `eb7a8836cb5aa9dd780bd2d98000feeb1a931c7349c6fa48a1e80244272ff64e`

### Reproduced gates

- Focused Node suite: **56/56 passed**, 0 failed, 301.6516 ms reported
  duration.
- `npm run experiments:verify`: passed; summary was `active-benchmark: 88`,
  `test-oracle: 117`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`.
- `npm run experiment:project-schema-enumeration-v17`: completed successfully
  using the declared 30/30/10 fresh-process samples. All samples at each size
  produced one digest.
- `npm run catalog:validated:verify`: failed outside this isolated attempt because
  `AX-AST-135` reports stale evidence at
  `src/assets/asset-package-rights-evidence.ts`. This review did not alter or
  recover that governed authority.

### O(N) private bucket correction

The attempt-0016 concentrated-use construction defect is corrected. V17 walks
each already canonical projection array once, appends each record to a private
mutable bucket, then freezes every bucket once before installing the private
lookup state. No mutable bucket or Map escapes the module. Public queries still
create deeply frozen defensive result graphs. For the bucket-building operation
itself, total pushes plus total final freezes are O(N); the former repeated
1 + 2 + ... + N array spreading is gone.

This is a narrow complexity statement. Whole enumeration is not O(N): it still
performs canonical record sorting, serialization/digest work, projections and
other allocations. `freezeBuckets` also allocates an entry array and a new Map,
but does so linearly rather than quadratically.

### Benchmark result and claim audit

The reproduced provisional medians/p95 values were:

| Records | Samples | Total median / p95 | Enumerate median / p95 | Lookup-copy median / p95 | RSS delta median / p95 | Heap delta median / p95 |
|---:|---:|---:|---:|---:|---:|---:|
| 1,000 | 30 | 126.76 / 158.50 ms | 34.68 / 53.62 ms | 10.03 / 14.97 ms | 7.02 / 10.23 MiB | 3.13 / 3.95 MiB |
| 10,000 | 30 | 864.39 / 1421.59 ms | 269.27 / 411.84 ms | 38.02 / 62.34 ms | 64.62 / 65.25 MiB | 34.46 / 44.24 MiB |
| 100,000 | 10 | 9126.00 / 10396.01 ms | 2890.31 / 3970.51 ms | 372.36 / 583.39 ms | 261.75 / 285.50 MiB | 201.09 / 255.03 MiB |

The harness truthfully labels the report provisional, makes no calibrated pass
claim, and exposes missing cancellation. Fresh processes reduce cross-sample
heap-history contamination. The workload concentrates Data resources at one
owner/path and verifies full-result count, so it exercises the corrected bucket
and defensive-copy path. Digest equality detects within-size nondeterminism.

The result does **not** establish a performance gate or an empirical v16
improvement:

- there is no v16/control run, A/B interleaving, calibrated budget or pass/fail
  threshold;
- elapsed sections combine merge, sort, digest and index work, so the bucket
  contribution is not isolated;
- RSS/heap figures are before/after deltas, not peak retained or peak transient
  memory, and no forced-GC or allocation instrumentation is used;
- fixture resources and canonical input bytes are built before the memory
  baseline, so input-construction memory is intentionally excluded;
- one synthetic same-path Data-resource shape does not represent mixed documents,
  references, blobs, findings or opaque bytes;
- the synchronous owner has no checkpoint, timeout, cancellation or
  late-publication test. The harness buffers each child and emits no progress
  until the entire plan finishes.

These are correctly compatible with the README/evidence wording, but the raw
numbers must not be promoted into validation evidence.

### Severity and disposition

- **P1:** no new candidate-internal correctness or authority-escape defect was
  found in the v17 bucket change.
- **P2:** the previously identified DomainOwner-to-exact-RegistryOwner/digest
  composition fence remains absent. Digest-purpose projections remain structural,
  and the selected query surface is not a complete platform closure API.
- **P2 / performance evidence:** construction is source-inspection linear for the
  private bucket step, but representative budgets, baseline comparison, peak
  allocation and worker/cancellation evidence remain missing.

Adopted registry artifacts, governed hashing, authentic DomainSnapshot/BlobSet
and provenance owners, transaction/current-revision reservation, production
adapters and worker lifecycle remain external gaps. Attempt 0017 remains
**research-only**. This addendum makes **no approval or lifecycle advancement
claim**.
