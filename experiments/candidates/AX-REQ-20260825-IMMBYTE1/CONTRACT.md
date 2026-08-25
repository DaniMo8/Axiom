# IMMBYTE1 candidate contract

Status: proposed contract for isolated experimentation; not approved  
Contract ID: `AX-REQ-20260825-IMMBYTE1`  
Capability: `tool.acquire-immutable-publication-byte-source-owner`  
Domain: Game tooling (publication/build boundary)

## Purpose and boundary

Acquire immutable bytes for every canonical target in one consumed complete
publication release set. The function binds those bytes to either an exact opened
editor-root object or an exact immutable standalone package generation and returns
a nominal owner. It does not discover files, construct inventories, approve code,
mutate authored Project state, publish outputs, or retry a game command.

Production accepts only independently approved platform authority adapters. Raw
paths, URLs, file descriptors, `FileHandle`s, `Blob`s, callbacks, mutable arrays,
Project display names, evidence hashes used as identity, and directory enumeration
are not valid public authorities.

## Nominal types and operations

```ts
type PublicationTargetId = string;

interface EditorPublicationRootAuthority {
  readonly kind: "editor-root";
  readonly rootId: string;
  readonly generation: number;
}

interface StandalonePublicationPackageAuthority {
  readonly kind: "standalone-package";
  readonly packageId: string;
  readonly generation: number;
  readonly byteLength: number;
  readonly sha256: string;
}

type PublicationByteAuthority =
  | EditorPublicationRootAuthority
  | StandalonePublicationPackageAuthority;

interface ImmutablePublicationByteSourceOwner {
  readonly sourceId: string;
  readonly releaseSetId: string;
  readonly generation: number;
  readonly targetCount: number;
  readonly byteLength: number;
  readonly closed: boolean;
}

interface PublicationByteLeaseOwner {
  readonly sourceId: string;
  readonly targetId: PublicationTargetId;
  readonly byteLength: number;
  readonly sha256: string;
  readonly released: boolean;
}

interface PublicationByteLeaseCopy {
  readonly targetId: PublicationTargetId;
  readonly bytes: Uint8Array;
  readonly sha256: string;
}

interface ImmutablePublicationByteSettlementReceipt {
  readonly sourceId: string;
  readonly releaseSetId: string;
  readonly generation: number;
  readonly targetCount: number;
  readonly releasedHandles: number;
  readonly releasedPackageReservations: number;
  readonly releasedRetainedBytes: number;
  readonly outstandingLeases: number;
  readonly status: "settled" | "closing-leases-outstanding";
}

declare function acquireImmutablePublicationByteSourceOwner(
  authority: PublicationByteAuthority,
  completeReleaseSetOwner: CompletePublicationReleaseSetOwner,
  signal?: AbortSignal,
): Promise<ImmutablePublicationByteSourceOwner>;

declare function acquirePublicationByteLease(
  owner: ImmutablePublicationByteSourceOwner,
  targetId: PublicationTargetId,
): PublicationByteLeaseOwner;

declare function copyPublicationByteLease(
  lease: PublicationByteLeaseOwner,
): PublicationByteLeaseCopy;

declare function releasePublicationByteLease(
  lease: PublicationByteLeaseOwner,
): void;

declare function releaseImmutablePublicationByteSource(
  owner: ImmutablePublicationByteSourceOwner,
): Promise<ImmutablePublicationByteSettlementReceipt>;
```

All interfaces are nominal frozen objects backed by private state. Structural
lookalikes, Proxies, subclass instances and owners from another factory/process or
generation reject. Implementations may split editor and standalone acquisition
entry points internally, but their observable contract is identical.

## Consumed release-set input

The complete release-set owner is consumed exactly once and supplies frozen,
canonical scalar rows in canonical order. Each target row contains at least:

- `releaseSetId`, publication generation, release identity and target ID;
- canonical portable relative path for editor acquisition;
- package offset for standalone acquisition;
- exact safe-integer byte length and lowercase SHA-256;
- canonical ordinal and any declared non-alias group.

IMMBYTE1 must not add rows, omit rows, enumerate a directory, derive identities
from hashes, or accept parallel caller metadata. Authority generation and release-
set generation must match exactly. Failure before public owner issuance settles or
returns the consumed reservation according to the release-set contract; it never
leaves it ambiguously live.

## Limits and preflight

- releases: `1..256`;
- targets: `1..4096`;
- target path: canonical portable grammar, at most 1024 UTF-16 code units and its
  contract-defined UTF-8 byte ceiling;
- target bytes: `0..67_108_864` (64 MiB); zero-byte files are valid when inventory
  digest is SHA-256 of empty bytes;
- aggregate logical target bytes: `0..1_073_741_824` (1 GiB);
- offsets, lengths, sums, alignment and package end: nonnegative safe integers with
  checked addition; BigInt platform lengths must round-trip within the same bounds;
- open handles and active leases: at most target count, additionally capped by a
  reviewed adapter concurrency limit; acquisition may process bounded batches;
- no shared, resizable, detached, growable, subclassed or caller-owned retained
  backing storage.

Counts, exact shapes, duplicate target IDs/paths/spans, conflicting aliases, all
integer arithmetic, aggregate budget and package bounds are validated before byte
allocation or platform open where possible. Per-source failures encountered only
at open/read still invoke full rollback.

## Editor-root acquisition

The approved adapter consumes a nominal root capability and opens each canonical
relative target beneath that already-open root. It must provide an OS-backed
equivalent of handle-relative, beneath-root, no-escaping-link traversal. A sequence
of pathname `realpath`/`lstat` checks followed by ordinary open is insufficient.

For each target, in canonical order or a deterministic bounded batch:

1. open through the root capability for read only;
2. inspect the opened object and require a regular file;
3. record adapter-qualified opened identity and exact length;
4. read at explicit positions until the declared length is complete; short read,
   early EOF or extra byte rejects;
5. compute SHA-256 over exactly those bytes and compare in constant-time form where
   the platform implementation makes that meaningful;
6. inspect the open object again; type, length and adapter identity must remain
   consistent;
7. retain only a proven immutable snapshot/mapping or private fixed owned copy;
8. close the handle once it is no longer needed, or account it as an owner resource.

Path replacement after open cannot redirect reads. In-place mutation that yields a
length/digest mismatch rejects. If the adapter cannot establish safe root-relative
open or immutable retained bytes, acquisition declines; it does not weaken checks.

Hard-link aliases are rejected unless inventory explicitly declares one alias group
with identical length/digest and the platform adapter proves the same opened object.
Even then each target retains distinct membership/target identity while storage may
be deduplicated internally. Symlinks, junctions, reparse points, directories, FIFOs,
sockets, devices and platform-unknown types reject.

## Standalone-package acquisition

The approved adapter consumes a nominal immutable package owner. Package ID,
generation, full length and full digest must match the release-set authority. The
package object is a W3C immutable `Blob`, an Axiom-owned fixed byte store, or another
approved immutable package substrate; a URL or storage key alone is insufficient.

Every target span is checked before slicing:

- offset and length are exact nonnegative safe integers;
- `offset + length` neither overflows nor exceeds package length;
- span corresponds to the canonical package index and generation;
- unapproved overlap is rejected; declared identical aliases require identical
  boundaries, target digest and length;
- gaps and alignment bytes are governed by the package format and never included
  in target leases;
- SHA-256 of exactly the selected span matches inventory.

Switching the application's current package does not retarget an existing owner.
Destroying/revoking the underlying package marks the source closing; existing
leases settle against their retained generation, while new acquisition or leases
reject. If the platform cannot retain that generation, acquisition must make a
bounded private copy or decline.

## Determinism and identity

For identical release-set bytes and platform source bytes, both adapters produce
the same canonical ordered target metadata, target digests, logical aggregate
length and source ID. `sourceId` is a domain-separated SHA-256 of canonical scalar
authority: contract/version, release-set ID and generation, source kind's stable
root/package ID and generation, and ordered `(targetId,length,sha256)` rows. It is
not an authorization token and never substitutes for nominal state.

Physical opened identity, timestamps, descriptor numbers, absolute paths, package
object addresses, scheduling, batching and platform error text do not enter the
portable source ID. No locale-dependent comparison, filesystem enumeration order,
wall clock, random value or object-property iteration decides output.

## Lease semantics

- A lease is acquired by exact stable target ID, not path or ordinal.
- At most one live lease per `(owner,targetId)` in the initial contract. Replay
  rejects; a new lease may be acquired only after the prior lease settles.
- Acquisition increments ledger state before any copy. Allocation/copy failure
  rolls back that increment.
- `copyPublicationByteLease` returns a fresh fixed ordinary `Uint8Array` of exactly
  the target length. Caller mutation cannot affect owner state or later copies.
- Copy verifies the retained source still matches the lease's target identity and
  generation. An immutable retained digest may be trusted only when acquisition
  already hash-bound those exact retained bytes.
- Releasing a lease is idempotent for the same authentic lease and releases its
  resource/accounting once. Using or copying a released lease rejects.
- Releasing the parent marks it closing and rejects new leases. With no live leases,
  it releases handles, package reservations and retained bytes and returns
  `settled`. With live leases it returns `closing-leases-outstanding`; the last
  lease release completes internal settlement, and a later parent release returns
  the same canonical terminal receipt.
- No finalizer is correctness authority. Leak warnings may be diagnostic only.

## Failure policy and stable errors

All public failures are typed, bounded, and contain a stable code plus safe target
ID when applicable. Raw platform paths and platform error messages are causes or
diagnostics behind disclosure, never the stable public result.

| Code | Meaning |
|---|---|
| `AX_IMMBYTE_INVALID_INPUT` | malformed, hostile, foreign or noncanonical input |
| `AX_IMMBYTE_STALE_GENERATION` | root/package/release-set generation mismatch |
| `AX_IMMBYTE_REPLAYED_AUTHORITY` | consumed authority or owner reused |
| `AX_IMMBYTE_LIMIT_EXCEEDED` | count, path, target, aggregate, handle or lease limit |
| `AX_IMMBYTE_PATH_ESCAPE` | target cannot be opened safely beneath editor root |
| `AX_IMMBYTE_UNSUPPORTED_OBJECT` | link/reparse/non-regular/sparse-or-platform-unsupported object |
| `AX_IMMBYTE_REPLACED` | opened identity or package generation changed |
| `AX_IMMBYTE_LENGTH_MISMATCH` | opened/span/observed length differs |
| `AX_IMMBYTE_DIGEST_MISMATCH` | observed bytes differ from inventory |
| `AX_IMMBYTE_SPAN_INVALID` | standalone offset/length/overlap/index failure |
| `AX_IMMBYTE_PLATFORM_UNSAFE` | adapter cannot provide the required primitive |
| `AX_IMMBYTE_ABORTED` | cancellation observed at a defined checkpoint |
| `AX_IMMBYTE_CLOSED` | operation attempted after closing/release |
| `AX_IMMBYTE_RESOURCE_FAILURE` | bounded open/read/hash/copy/close/reservation failure |

Acquisition is failure-atomic: no owner escapes; every acquired resource is settled
in reverse order; cleanup failures are accumulated into bounded diagnostic causes
without skipping later cleanup. A close failure leaves no false `settled` receipt
and requires adapter recovery/quarantine. Digest or identity mismatch never returns
the mismatching bytes. No automatic retry occurs.

Abort is checked before consuming authority, after preflight, between every bounded
open/read/hash/copy batch, before owner publication, and during best-effort cleanup.
Once cleanup starts it is not cancelled. Cancellation has the same zero-live-ledger
postcondition as other acquisition failures.

## Ownership and allocation

The factory ledger tracks reserved release-set owners, root/package authorities,
opened handles/mappings, retained private bytes, live source owners, live leases,
lease-copy bytes in flight, and cleanup/quarantine state. Every counter uses checked
integer arithmetic and can never become negative. Generation may advance only when
all counters and quarantines are zero.

Acquisition owns all retained resources. Caller input graphs and adapter callbacks
are not retained. Scalar metadata is frozen. Private target bytes are independently
owned and cleared/released at terminal settlement where the platform permits.
Digest state and temporary read buffers are bounded by adapter concurrency and are
released after each target. Duplicate declared aliases may share retained storage
only with explicit reference counting proven by tests.

## Complexity and performance contract

Let `T <= 4096` targets and `B <= 1 GiB` aggregate bytes.

- metadata preflight: `O(T)` time and `O(T)` scalar storage;
- reading/hashing: `O(B)` time;
- private-copy fallback: `O(B)` retained bytes plus bounded read buffers;
- immutable package-span strategy: `O(T)` retained span descriptors and platform
  package reservation, with lease copy `O(target bytes)`;
- target lookup: expected `O(1)` by stable target ID; canonical output stays ordered.

Required benchmark decision:

- representative corpus: exactly 256 releases and 4096 targets using the same
  immutable fixture/inventory bindings as PUBINV01 and AGGEVID1;
- integrated acquisition plus PUBINV01 plus AGGEVID1 P95 must be `<= 25 ms` for the
  request's representative payload profile; this is a blocking gate and is not
  silently redefined to metadata-only work;
- report at least 30 measured samples after declared warm-ups, interleaved baseline
  and candidate processes where practical, pinned runtime/OS/filesystem/storage,
  CPU, dependency lock, fixture/source hashes and raw rows;
- separately report cold open, warm open, stat, read, hash, private copy, package
  slice, lease copy, settlement, descriptor peak, heap/external/RSS peak and event-
  loop impact;
- payload throughput matrix includes 0 B, 1 B, representative small files, 1 MiB,
  exact 64 MiB per-target success, aggregate representative payload, and a resource-
  qualified exact 1 GiB accepted run;
- any result above budget remains experimental. A baseline change requires the
  governed independent baseline-change receipt; evidence may not omit I/O to pass.

## Compatibility and fallback

Targets: `AXIOM_API_1`, ES2022, approved editor root authority, immutable standalone
package generation, Windows/POSIX platform-qualified adapters, and no Blender
dependency. Network/removable filesystem support is opt-in only after equivalent
evidence; otherwise it declines.

Fallback order:

1. approved immutable platform mapping/snapshot bound to opened object or package;
2. bounded private defensive copy read only through the exact opened handle or
   immutable package generation, then exact length/digest verification;
3. decline with `AX_IMMBYTE_PLATFORM_UNSAFE`, keep the release non-importable, and
   surface a plain-language Problem.

There is no fallback to a later pathname read, global current package, mutable map,
caller callback, unverified cache, partial target set, or weaker digest. Standalone
must not import editor-only adapter code; editor and standalone share only the
platform-neutral owner/lease core.

## Verification and adoption requirements

Before verification, the isolated candidate must supply:

- exact contract and hostile boundary tests;
- opened-object replacement/in-place mutation/root escape corpus on each supported
  editor platform;
- package generation/span/overlap/replacement corpus in browser and Node standalone;
- digest/length/alias and zero-byte matrices;
- failpoint tests at every acquisition, lease, copy and settlement boundary;
- ledger-zero, close failure/quarantine and generation-fence evidence;
- deterministic cross-adapter parity fixtures and receipts;
- integrated PUBINV01/AGGEVID1 tests without parallel raw path/byte state;
- Play-isolation and independently runnable offline standalone build evidence;
- blocking benchmark and allocation evidence above;
- security, license, accessibility-not-applicable and compatibility receipts;
- independent reviewer authorization distinct from the proposing agent.

Approval publishes only the exact reviewed core and platform adapters. Each Project
adopts the exact release independently. Approval/adoption never retries the blocked
game command; current revisions and stable targets must be re-previewed and the
creator must explicitly resume.

## Contract exclusions and unresolved approval blockers

- The repository has no approved native beneath-root editor adapter yet.
- A full accepted 1 GiB resource run and integrated 25 ms P95 result do not yet
  exist.
- Platform identity semantics across Windows, POSIX and network filesystems remain
  evidence obligations, not inferred portability.
- Package immutable-span lifetime/revocation needs an approved standalone owner;
  `Blob` or `.axiom2` bytes passed structurally are insufficient.
- The requested bare-array lease signature is intentionally refined to a nominal
  lease owner so deterministic settlement is possible. Lifecycle transition must
  bind this exact refinement before implementation; this document does not itself
  advance request state.

