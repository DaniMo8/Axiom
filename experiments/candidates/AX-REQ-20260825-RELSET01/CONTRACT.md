# RELSET01 contract

Status: candidate contract. No implementation, transition, approval, publication,
or Project adoption is implied.

## Capability

```text
resolveCompletePublicationReleaseSetOwner(
  journalAuthority: PublicationJournalAuthority,
  expectedGeneration: PublicationGeneration
): CompletePublicationReleaseSetOwner

consumeCompletePublicationReleaseSet(
  owner: CompletePublicationReleaseSetOwner
): CompletePublicationReleaseSetReader

releaseCompletePublicationReleaseSetReader(reader): ReleaseReceipt
```

All three authorities are opaque nominal values created by one factory. Structural
objects, serialized copies, spreads, Proxies and values from another factory do
not satisfy the contract.

## Required authentic input

`PublicationJournalAuthority` is issued only by an approved editor publication
adapter or approved standalone package adapter. It binds:

- journal lineage ID and canonical terminal-record hash;
- checked integer publication generation;
- terminal outcome `committed` (never planned, active, interrupted, rolled back,
  ambiguous or recovered-to-prior);
- release-set ID and P-final/publication identity;
- exact release count, target count and canonical membership digest;
- complete immutable release and target scalar rows; and
- an adapter epoch/revision fence that detects advancement during resolution.

The resolver accepts no raw journal JSON, path, directory enumeration, publication
plan, recovery status, evidence hash, catalog snapshot or Project lock as a
substitute. `AXCAPRELEASESETPUBLICATION1` and
`AXCAPRELEASESETJOURNALPLAN1` are admissible bound evidence inside an authentic
adapter projection, not authentic input by themselves.

## Scalar schemas

- `PublicationGeneration`: safe integer `1..9,007,199,254,740,991`.
- `journalLineageId`, `releaseSetId`, `releaseId`: 1–128 byte printable ASCII,
  matching `^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$`.
- `contractId`: canonical Axiom contract ID matching
  `^AX-(?:[A-Z]+-)+[0-9]+$`.
- `version`: canonical stable SemVer `major.minor.patch`, no prerelease/build
  metadata; each numeric component is `0..4,294,967,295` with no leading zero
  except zero itself.
- hashes and membership digest: lowercase 64-character SHA-256 hex.
- `kind`: 1–64 byte lowercase token matching
  `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
- `target`: 1–512 UTF-8 bytes, `/` separators, no empty, `.` or `..` segments,
  backslashes, drive/UNC prefix, NUL/control characters, percent-encoded path
  separators, trailing slash, or absolute path. Unicode is NFC-normalized.
- `byteLength`: safe integer `0..67,108,864`.

A release row is exactly `{contractId, version, releaseId}`. A target row is
exactly `{releaseId, kind, target, sha256, byteLength}`. Unknown fields, getters,
setters, symbol keys and inherited enumerable state reject at the adapter edge;
the resolver itself receives an opaque projection, never caller-owned records.

## Canonical membership

There are 1–256 releases and 1–4,096 targets. Releases are strictly ordered by
bytewise UTF-8 `(contractId, version, releaseId)`. Targets are strictly ordered by
bytewise UTF-8 `(releaseId, target, kind)`. Every release ID is unique, every
`(contractId, version)` is unique, every target belongs to exactly one listed
release, every release owns at least one target, and target paths are globally
unique. Duplicate identical rows reject rather than deduplicate.

The membership digest is SHA-256 over the approved canonical encoder's versioned
projection of journal lineage ID, generation, release-set ID, P-final/publication
identity, ordered release rows and ordered target rows. It is domain-separated as
`AXIOM:COMPLETE-PUBLICATION-RELEASE-SET:1`. The concrete byte encoder and golden
vectors are approval-bound evidence; JSON property ordering is not an implicit
encoder contract.

The resolver independently checks declared counts, ordering, references, lengths,
checked aggregate byte length and membership digest. It samples the adapter epoch
before and after validation. Any change rejects as stale and creates no owner.

## Result and read surface

The owner binds factory ID, acquisition ID, journal lineage ID, terminal-record
hash, adapter epoch, generation, release-set ID, P-final/publication identity,
counts, checked aggregate byte length, membership digest, and complete frozen
rows. These bindings are private.

Consumption is once-only and failure atomic. It returns a nominal reader with:

- scalar identity/count/digest reads;
- `readRelease(index)` returning a fresh frozen release row;
- `readTarget(index)` returning a fresh frozen target row; and
- `release()` returning one immutable settlement receipt.

The reader exposes no raw arrays, mutable backing storage, callbacks, target
bytes, file handles, editor state, mutation methods or automatic Project action.
Out-of-range indices reject before allocation. Releasing twice, reading after
release, consuming twice, cross-factory use and forged/spread/Proxy values reject.

## Ownership and ledger

Resolution consumes one adapter-issued acquisition lease only after complete
validation and successful owner registration. Before that commit, rejection
leaves the lease available or reconciles it exactly as specified by the adapter;
it is never silently lost. After commit, the input authority is spent and cannot
compose a second owner.

The private ledger records acquisition, owner and reader states with checked
non-negative counts. Successful consume transfers, rather than duplicates,
ownership from owner to reader. Reader release settles the acquisition exactly
once. Owner abandonment, interrupted calls and adapter reconciliation have
explicit teardown paths. Advancing a factory generation is forbidden while any
acquisition, owner, reader or reconciliation record is live. All success and
tested failure paths must end at a zero ledger.

Caller records and buffers are never retained. Proportional allocation begins
only after scalar count/length/epoch preflight. The implementation retains at most
256 release rows and 4,096 target rows and no target bytes. Checked aggregate
declared target bytes must be <= 274,877,906,944 (4,096 × 64 MiB); this is metadata,
not a byte lease.

## Failures

Stable typed failures distinguish at least:

- `INVALID_AUTHORITY`, `FOREIGN_FACTORY`, `REPLAYED_AUTHORITY`;
- `NON_TERMINAL`, `ROLLED_BACK`, `AMBIGUOUS_JOURNAL`;
- `STALE_GENERATION`, `GENERATION_ADVANCED`, `TERMINAL_HASH_MISMATCH`;
- `EMPTY_SET`, `LIMIT_EXCEEDED`, `ARITHMETIC_OVERFLOW`;
- `INVALID_RELEASE`, `DUPLICATE_RELEASE`, `INVALID_TARGET`,
  `DUPLICATE_TARGET`, `ORPHAN_TARGET`, `EMPTY_RELEASE`;
- `NON_CANONICAL_ORDER`, `MEMBERSHIP_DIGEST_MISMATCH`;
- `ALREADY_CONSUMED`, `READER_RELEASED`, `RECONCILIATION_REQUIRED`; and
- `UNSUPPORTED_ADAPTER`.

Every rejection happens before public owner issuance. No failure returns partial
membership, guesses identities, mutates publication targets, advances a Project
lock, retries a blocked game command, or invokes publication recovery. Foreign or
ambiguous journal state remains intact for investigation.

## Concurrency and recovery

The adapter serializes publication generation allocation and authentic terminal
record issuance. RELSET01 is read-only. It validates an epoch-fenced snapshot and
rejects if publication advances concurrently. A terminal committed record remains
addressable by journal identity and generation after the active transaction lock
is removed; an ephemeral lock directory alone cannot be the authority store.

Publication recovery is a separate approved operation. A roll-forward may issue
a committed terminal record only after exact-next targets and the exact receipt
are durably verified. A rollback issues no committed generation. Foreign hashes
retain investigation authority and cannot resolve a set owner.

## Standalone compatibility

The logical contract targets `AXIOM_API_1`, ES2022 and a versioned successor or
adapter projection of `AXCAPRELEASESETPUBLICATION1`. An approved standalone
adapter may issue the same nominal input from an immutable packaged publication
record and package-generation authority. It must not access editor journals or
infer current state from package directories.

Given the same canonical terminal record, editor and standalone readers expose
byte-identical scalar projections and membership digest. Platform adapter choice
occurs before factory construction. Unsupported systems fail with
`UNSUPPORTED_ADAPTER` and keep the release non-importable.

## Performance contract

For exactly 256 releases and 4,096 target rows, cold resolver work excluding
durable journal acquisition/I/O is P95 <= 10 ms over at least 30 fresh processes.
The benchmark includes scalar validation, canonical ordering/reference checks,
membership-digest verification and owner registration. It must not use a warm
owner or omit nominal registration.

Report raw samples, fixture/source/test hashes, runtime/OS/CPU, median/P95/max,
journal I/O separately, warm indexed read separately, retained metadata or peak
memory, and final zero-ledger evidence. Hostile failure benchmarks must establish
bounded preflight before proportional allocation. The budget is immutable during
candidate work; failure prevents verification and approval.

## Approval and integration gates

Approval requires the evidence enumerated in `RESEARCH.md`, independent review,
license/provenance confirmation, deterministic golden vectors, editor/standalone
parity, and all relevant core/governance gates. The authentic journal adapter and
its terminal schema must themselves be approved dependencies; an experimental
executor cannot satisfy this gate.

Adoption remains separate. PUBINV01 may consume this owner only through its own
approved adapter contract. Approval or Project adoption does not automatically
resume the originating game command: the command must be re-previewed against
current revisions and explicitly reviewed by the creator.

## Explicit non-goals

- preparing, executing, completing or recovering publication;
- reading or leasing target bytes;
- deriving evidence validity or Project adoption authority;
- assigning generations, release-set IDs or release IDs;
- enumerating the filesystem/catalog to establish completeness; or
- providing cryptographic actor authentication beyond the authentic adapter's
  approved authority boundary.
