# IMMBYTE1 initial candidate independent review — 2026-08-25

Status: independent review of the first isolated candidate. The candidate, contract,
request lifecycle and production files were not edited. No approval, publication,
adoption, performance pass or lifecycle advancement is claimed.

## Pinned inputs

- research — `f7a077479158e2a2537822031e175ca983b123ff8232564bd5e02c13391fb9e7`
- contract — `7551a7762e811f6162ab9d83ccae3da8f170a5a560f2b7c961d7bd5bf813c7b9`
- candidate descriptor — `41c8310ccdb6e9e5b0e2c00ac2a8e5a0ccac87cc06036883f62663140c60970f`
- candidate README — `b3c73ded16d695f7f4540e383491932347f6beba86aeeb4e37fb30419a643a40`
- implementation — `eff0d9ba30b6f111b836f5bbd42fd054f1e93c9dc3603297530b2f76215cbf9f`
- focused tests — `77bd9e2248b0d1eb365eb82382e37ebd66062b38ede0bc81b48bfcb990683adb`

## Reproduced checks

- Focused Node suite: **6/6 passed**, 0 failed, 382.9577 ms process duration.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed with 89 active benchmarks, 123 test
  oracles, 69 browser fixtures, 6 rejected candidates and 2 retired evidence rows.
- `npm run governance`: passed with 1,902 contracted exports.
- Required `npm run catalog:validated:verify`: failed before this review on the
  pre-existing stale AX-AST-135 evidence binding for
  `src/assets/asset-package-rights-evidence.ts`. No catalog regeneration or
  approval-bound recovery was attempted.

## What the candidate establishes

The factory issues nominal WeakMap-backed release-set, byte-authority, source and
lease tokens. Structural source/lease forgeries reject through nominal lookup.
Standalone package and editor-fixture inputs are copied before retention; target
bytes are copied again into source ownership; each lease copy returns a new ordinary
`Uint8Array`. The focused happy path proves caller mutation cannot alter later
copies, one live lease per target, closing with an outstanding lease, idempotent
lease release, eventual terminal settlement, input replay rejection and a zero
five-counter ledger.

The standalone experiment copies and verifies the whole package, validates each
selected span length and digest, rechecks the retained package digest before source
publication and binds package/release generation equality. The editor path is
accurately labelled `editor-defensive-copy`; its source comment and README do not
claim native beneath-root, opened-object, no-link, file-identity or handle authority.
Cross-adapter parity is demonstrated only for a two-file in-memory fixture with the
same synthetic source ID.

Acquisition failpoints after one retained target and before publication consume and
settle both experimental inputs and leave the tested ledger at zero. A signal that
is already aborted is observed before consumption, so the same inputs remain
retryable. Copy failure injected before allocation leaves the live lease/source
unchanged and subsequently settleable.

These are useful experimental copy/nominality mechanics. The raw issuer methods
remain structural stand-ins and are not authentic complete-release, editor-root or
standalone-package authorities.

## P1 — public authority boundary is still caller-shaped

`createReleaseSetOwner` accepts a caller `ReleaseSetInput`, reconstructs the alleged
complete release owner and does not require frozen canonical nominal authority.
It lacks release identity and canonical ordinal entirely, does not prove that
`releaseCount` corresponds to represented releases, and accepts rows in caller
order. Direct property reads, `map`, iteration and spread remain Proxy/accessor and
reentrancy surfaces. This contradicts the contract requirement to consume the
complete release-set owner without parallel caller metadata.

`createStandalonePackageAuthority` similarly accepts raw caller bytes, package ID,
generation and digest rather than an approved immutable package-generation owner.
The release set does not bind expected package ID, package length or full package
digest, so acquisition proves only equality with the separately supplied
experimental authority. It cannot prove the package is the release set's canonical
package generation.

The editor Map is only a copied fixture. It provides no root containment, opened
handle, regular-file check, link/reparse rejection, hard-link identity, stat/read/
stat fence, close error or quarantine. It must remain experimental and must not be
published as the editor adapter.

## P1 — lease acquisition and terminal settlement are not failure atomic

`acquireLease` sets `target.liveLease = true` and increments `ledger.leases` before
allocating/freezing the public token and before `leases.set`. An allocation or
registration failure strands a live target and positive ledger count with no lease
owner capable of releasing it. There is no injected allocation/registration test.

`terminalReceipt` clears all retained bytes and decrements source/byte counters
before constructing and freezing its receipt. Receipt allocation failure therefore
settles resources without recording `source.settled`, and a retry can subtract the
same counters again. The last-lease path calls this after decrementing the lease;
failure can leave a closing source with cleared bytes, corrupted accounting and no
terminal receipt or quarantine state.

The contract requires allocation-before-commit or rollback/quarantine at every
lease, copy and settlement boundary. Attempt 0002 needs preallocated lease/receipt
state or a reversible internal commit state machine plus hostile failpoints at token
freeze, WeakMap registration, closing receipt, terminal receipt and last-lease
activation.

## P1 — ledger and cleanup do not cover owned resources

The ledger tracks only release-set count, authority count, published source count,
live lease count and source-retained target bytes. It does not track bytes privately
copied into standalone/editor authorities, package reservations, handles/mappings,
copy bytes in flight, cleanup failures or quarantine. Consequently ledger zero can
be reported while substantial authority copies still exist before acquisition.

If standalone digest validation fails, its already-created private copy is not
explicitly cleared. If editor Map validation/copying fails after earlier entries,
those private copies are left to garbage collection rather than reverse-order
settlement. JavaScript allocation failures during target copying are likewise not
covered by explicit cleanup evidence. `clearAuthorityBytes` has no failure model,
and settlement cannot represent a cleanup failure without falsely reporting
`settled`.

Generation advancement is not implemented. Generation equality at acquisition is
tested, but the contract's rule that generation advances only at a zero ledger and
zero quarantine state is neither represented nor testable. There is also no owner
revocation or current-package replacement operation against which existing versus
new lease behavior can be verified.

## P1 — standalone span and alias authority is incomplete

The candidate performs checked `offset + byteLength`, per-span package-bound checks
at acquisition and an adjacent overlap check in supplied order. It does not validate
a canonical package index or canonical offset/ordinal order. Alias group values are
not shape-validated. Only an overlap with the immediately preceding caller row is
examined, and zero-length/same-offset and noncanonical ordering semantics are not
fully specified by the implementation.

Declared aliases are accepted solely from equal caller strings and equal
offset/length/hash. No independently authoritative alias declaration or package
index is consumed. Editor hard-link aliases cannot be proven because the adapter has
no opened-object identity. The focused suite tests one overlapping pair but not
non-adjacent, reordered, duplicate-boundary, zero-length, alias-conflict or package-
generation replacement matrices.

## Path, storage and nominal hostility gaps

The candidate's ASCII-only `PATH_SEGMENT` grammar rejects many hostile Unicode forms
by exclusion, but it is not the contracted canonical portable grammar and has no
UTF-8 byte ceiling. It allows segment trailing dots/spaces and Windows reserved
device names. It does not explicitly test absolute/drive/URI forms, C0/C1, bidi,
BOM, surrogate/noncharacter, NFC, reserved-name or length-boundary corpora.

`immutableCopy` rejects subclassed `Uint8Array` and `SharedArrayBuffer`, and ordinary
copying handles caller mutation. It does not explicitly reject resizable/growable or
detached backing storage before treating a zero-length result as valid. Tests omit
Buffer/subclass/shared/resizable/detached, sparse/accessor arrays, raw-owner Proxies,
cross-factory tokens and reentrant inputs.

Public source and lease objects use getters. Nominal operations do not reflect over
them, but the contract's stated all-interface hostility needs tests that forged
Proxies trigger no traps at source/lease operations. `sourceId` is manually
delimiter-encoded rather than canonical length-framed data, omits a contract/version
field, and needs an ambiguity/collision oracle for permitted IDs.

## Limits and performance readiness

The tests accurately prove:

- one accepted 4,096-target release-set preflight using zero-byte rows;
- one acquired and settled 4,096-target zero-byte standalone diagnostic;
- 4,097 targets reject;
- 64 MiB plus one byte for one declared target rejects; and
- seventeen declared 64 MiB rows reject the 1 GiB aggregate ceiling without
  allocating their bytes.

They do **not** prove an exact 64 MiB accepted acquisition or exact 1 GiB accepted
acquisition. They also do not prove a 1 GiB authority/package ceiling: standalone
authority construction has no explicit package-length limit and copies/hashes the
entire supplied package before release-set aggregate checks. Release-count 256 is a
scalar claim, not 256 represented release identities.

No benchmark harness or receipt exists. The 4,096 zero-byte test's 38.6087 ms body
time is a test diagnostic, not a controlled benchmark and already excludes payload
I/O, authentic adapters, PUBINV01 and AGGEVID1. There are no 30 interleaved samples,
payload throughput matrix, phase timings, descriptor peak, peak heap/external/RSS,
event-loop impact, editor/standalone integration, exact 64 MiB success, resource-
qualified 1 GiB success or integrated 25 ms gate. The candidate is not performance-
ready.

## P2 test and contract completeness

- Cancellation receipts contain only kind/status and bind no factory, authority,
  generation, counts or settlement ledger.
- Failure cleanup order and cleanup-error accumulation are not observable.
- Source closing receipts are newly allocated on repeated outstanding calls rather
  than binding one state revision; terminal receipt identity is stable only after
  successful terminal construction.
- Copy allocation bytes are not charged synchronously or measured in the ledger.
- Async editor open/read/close behavior, AbortSignal checkpoints between bounded
  platform phases and close failure are absent from the synchronous stand-in.
- Standalone/browser Blob ownership, standalone static-import closure, editor/
  standalone code separation, Play isolation and offline build evidence are absent.
- The required accessibility, compatibility, security/license and independent
  approval receipts do not exist, as expected for a first experiment.

## Disposition

The first IMMBYTE1 candidate honestly demonstrates nominal factory mechanics,
defensive private copying, digest-bound standalone fixture spans, lease replay rules
and the tested happy/failpoint settlement paths. All six focused tests and the three
repository gates reproduced.

It does not yet satisfy authentic release-set, editor-root or standalone-package
authority; lease and terminal receipt commits can corrupt lifecycle state under
allocation failure; the ledger omits authority copies and quarantine; canonical
package generation/index/alias semantics are missing; and the declared payload and
performance gates have not run. These are P1 verification blockers. The candidate
must remain **isolated experimental and not lifecycle-eligible**. No approval claim
is made.
