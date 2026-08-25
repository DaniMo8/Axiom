# RELSET01 research: complete publication release-set ownership

Status: research only. This document does not implement, verify, approve, publish,
or adopt a capability.

## Question

PUBINV01 needs an authentic, complete description of one terminal publication:
the release-set identity and generation, every capability release identity, and
the exact ordered target membership. The question is whether approved Axiom
functions already issue that authority, or whether a new nominal boundary is
required.

## Repository evidence

### Approved adjacent functions

- **AX-TOOL-CAP-013 `prepareCapabilityPublication`** constructs an individual
  capability publication directory and `AXCAPPUB1` plan. Its result identifies
  one request, contract, version and a list of target hashes. It is preparation,
  not proof that a release set reached a terminal published state. It has no
  aggregate generation, release-set owner, release ID, or once-only consumer.
- **AX-TOOL-CAP-018 `recoverCapabilityPublication`** reads the active individual
  publication lock and `AXCAPPUBLISHJOURNAL1`, then either verifies completion or
  restores prior targets. Its receipt reports request, outcome and file count.
  It intentionally does not return complete immutable membership and cannot be
  used after the lock/journal is removed as a current release-set resolver.
- Individual publication receipts and Project adoption functions bind useful
  request/contract/version/file facts, but they remain per-capability records.
  They do not establish that a caller supplied every member of an aggregate set.

The attempted composition of AX-TOOL-CAP-013 and AX-TOOL-CAP-018 therefore fails
on signature, ownership, effects and compatibility. A prepared plan is not a
terminal publication, and a recovery outcome is not a complete nominal result.

### Aggregate release-set formats

`tools/prepare-explicit-evidence-release-set.mjs` constructs:

- `AXCAPRELEASESETPUBLICATION1`, whose canonical body contains `setId`,
  `templateSha256`, `authorizationReceiptSha256`, and a sorted output inventory;
- `AXCAPRELEASESETJOURNALPLAN1`, whose mutation authority is explicitly `none`;
- a P-final hash, precondition set, publication target, collision policy and
  declared interruption/recovery boundaries.

This is strong planning evidence, but the format has no publication generation
or per-capability release IDs and is not terminal journal authority. Its
`outputInventory` is sorted by target and kind and rejects duplicate targets,
which is the correct basis for a canonical target projection.

`experiments/release-set-publication-executor.mjs` demonstrates a more complete
transaction protocol: exclusive lock, owner record, canonical journal, staged
hash verification, receipt, reverse restoration, exact-next roll-forward, and
foreign-change retention. Its formats and platform adapter are explicitly
experimental and synthetic. Tests show interruption and hostile-state behavior,
but cannot confer production authenticity or portability. In particular, the
pure-Node experiment refuses an adapter claiming real authority, and its Windows
directory durability mode is best-effort.

### Consequence

No approved repository function can lawfully mint the requested owner today.
RELSET01 must consume an authentic terminal-journal authority issued by the
eventual approved publication adapter. It must not turn a plan, loose JSON,
directory enumeration, current catalog contents, evidence hashes, or Project
revision into publication authority.

## Identity model

The resolver needs four identities with different meanings:

1. **Journal identity** identifies the authentic publication journal/receipt
   lineage. It is issued by the publication adapter and is not derived from a
   path or caller object.
2. **Publication generation** is a checked, monotonically increasing integer in
   that journal lineage. It fences stale snapshots and prevents an older
   terminal receipt from masquerading as current.
3. **Release-set ID** identifies the atomic aggregate publication. It is journal
   authority. The P-final/publication hash may bind it but must not silently
   replace it.
4. **Release ID** identifies one contract/version release within the set. It is
   distinct from contract ID, semantic version, evidence hash and artifact hash.

Targets are membership facts, not byte authorities. A target row binds release
ID, kind, canonical portable path, SHA-256 and byte length. It does not provide a
filesystem handle or permission to read bytes. IMMBYTE1 owns immutable byte
acquisition; PUBINV01 composes the resulting authorities.

## Completeness rule

Only a terminal committed journal generation can be resolved. The authentic
journal projection must bind its exact release count, target count, ordered rows
and canonical membership digest. RELSET01 revalidates all bounded scalar rows,
ordering, uniqueness, checked counts and digest before issuing an owner. It does
not independently enumerate the workspace to “find” omitted members.

The release order is `(contractId, version, releaseId)` by bytewise UTF-8 lexical
order. Target order is `(releaseId, target, kind)` using the same order. Each
release must own at least one target. Targets are globally unique because one
atomic transaction cannot assign two final byte identities to the same path.
Equivalent authentic terminal projections yield the same membership digest and
public read projection.

## Ownership and trust boundary

The journal adapter issues an opaque same-factory `PublicationJournalAuthority`.
The resolver consumes or borrows it according to an explicit adapter lease; raw
objects cannot impersonate it. A successful resolution creates one opaque
`CompletePublicationReleaseSetOwner`. Consumption is once-only. Failure leaves
the journal authority in its contractually declared state and creates no partial
owner.

The owner retains frozen scalar metadata only. It carries no target bytes,
mutable arrays, callbacks, accessors, filesystem paths with ambient authority,
or editor state. Returned projections are fresh frozen copies or indexed reads
through a nominal reader. All leases and owners are registered in a private
ledger and settle exactly once on consume, release, rejection, interruption or
adapter reconciliation.

## Failure and recovery conclusions

Resolution must reject before issuing an owner when the authority is absent,
forged, replayed, non-terminal, rolled back, unresolved, stale relative to the
expected generation, from a different journal lineage, or concurrently advanced.
It also rejects empty/partial membership, invalid counts, duplicate release IDs,
duplicate contract/version identities, duplicate targets, conflicting target
metadata, malformed paths/hashes/versions/IDs, arithmetic overflow and limits.

The resolver is read-only. It never completes or rolls back publication. An
interrupted journal remains the responsibility of AX-TOOL-CAP-018 for the
individual lifecycle or a future approved aggregate recovery adapter. A foreign
or ambiguous state fails closed and preserves the journal for investigation.

## Standalone model

Standalone builds must not read editor-only state. They may reconstruct the same
logical authority from an immutable package publication record generated during
the governed build, provided an approved standalone adapter proves record
identity, package generation and complete membership. Editor and standalone
adapters must pass the same hostile fixtures and emit byte-identical public
projections for the same canonical terminal record. Unsupported adapters report
that release-set authority is unavailable; they never synthesize it.

## Performance and allocation research

The request fixes a non-hot-path budget: at 256 releases and 4,096 targets, cold
resolution excluding durable journal I/O must be P95 <= 10 ms across at least 30
fresh processes. Journal acquisition/I/O, scalar validation, digest verification,
owner creation and warm consumption must be reported separately so cached I/O or
a prebuilt owner cannot hide resolver cost.

Preflight exact counts and bounded string lengths before proportional allocation.
Retain only scalar metadata. Benchmarks must report environment, raw samples,
median/P95/max, peak memory or retained-byte estimate, failure-ledger state and a
deterministic fixture hash. A failed budget remains experimental; the budget must
not be weakened or baselined to the candidate.

## Required evidence before approval

- authentic adapter and same-factory nominal-forgery tests;
- terminal, rollback, interruption, recovery and generation-race matrix;
- exact completeness, ordering, duplicate and conflict fixtures;
- limit-minus-one, exact-limit and limit-plus-one tests;
- once-only consumption, abandonment, failure atomicity and ledger-zero tests;
- editor/standalone parity with immutable package fixtures;
- independent security, portability and license review;
- fresh-process performance evidence satisfying the unchanged budget;
- integration evidence showing PUBINV01 consumes this owner without parallel raw
  release metadata and without automatically retrying a blocked game command.

## Unresolved research risks

1. No approved aggregate terminal publication adapter or durable aggregate
   journal schema exists yet. RELSET01 cannot approve ahead of that authority.
2. The existing `AXCAPRELEASESETPUBLICATION1` body lacks publication generation,
   journal identity, per-release IDs and target byte lengths. A versioned terminal
   projection must add them without relabelling the existing plan format.
3. Cross-platform durable journal identity, especially Windows directory
   durability and handle-relative path defense, needs an approved native adapter.
4. Generation allocation under crash recovery and concurrent publication needs a
   single durable owner; timestamps, filenames and catalog revisions are invalid
   substitutes.
5. The boundary between journal-authority leasing and consuming must be finalized
   with the publication adapter so a failed resolver never strands or duplicates
   its authority.
