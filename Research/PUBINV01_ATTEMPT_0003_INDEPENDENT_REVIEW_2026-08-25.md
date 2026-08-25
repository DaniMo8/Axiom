# PUBINV01 attempt 0003 independent review — 2026-08-25

Status: independent append-only review of immutable isolated attempt 0003 against
the binding contract, attempt-0003 adjudication, programmer design and attempt-0002
review. Candidate, production and lifecycle files were not edited. No approval,
publication, adoption or lifecycle transition is claimed.

## Pinned files

- `experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0003/src/complete-publication-inventory-owner.ts` —
  `9f59dbe617f576f063f525d66119213c294ada6a60adb7df04956fe4f614814d`
- `experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0003/tests/complete-publication-inventory-owner.test.ts` —
  `55c0e61373c71fa4c0a1d02154163ebad3cc0abd68bb8490ef2173f9b60cb5aa`
- `IMPLEMENTATION.md` —
  `6fac12980f4c5f3fe54a6773a27cf07b1533fcd83b4bcf14011b27050e278e18`
- `README.md` —
  `2617a4ff93a7ed2940cdf07aade7a661c82c7df32aeb83fc7b8d47b00b7e39ce`

## Reproduced gates

- Focused suite: **7/7 passed**, 0 failed, 151.5035 ms.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed.
- `npm run governance`: passed (`1902` contracted exports).

Attempt 0003 contains no benchmark fixture, raw rows or receipt. That is appropriate
while the remaining authority findings are unresolved, but no performance or
benchmark-readiness claim follows from the static gates.

## Material corrections confirmed

Attempt 0003 genuinely corrects much of 0002:

- `beginExperimentalAcquisition` creates one nominal reserved acquisition with
  explicit cancellation, pending-copy byte accounting and a generation fence.
- Raw acquisition is two-phase: the complete descriptor/count/path/storage/declared-
  byte pass runs before the first source-byte slice/hash. A late snapshot total error
  demonstrably leaves `copiedBytes` zero.
- Copy/hash failures and both acquisition failpoints leave the acquisition reserved;
  explicit cancel clears pending copy references and settles acquisition counters.
- Every subordinate kind is separately counted, and acquisition/subordinate/
  inventory/session/lease counters fence generation.
- Composition reserves the exact subordinate slots before canonical work, uses a
  fixed length-framed membership serializer, rolls ordinary failures back to
  available, prebuilds the owner/state/counters and registers the inventory before
  its terminal scalar/status commit.
- Reader creation similarly prebuilds the parent/child tokens and state before the
  tested commit point. One parent session settles both child lifetimes.
- The full path test adds controls, bidi isolates/marks, BOM, noncharacters,
  malformed surrogate and NFC cases; real `AX-TOOL-CAP-...` IDs are accepted; strict
  global duplicate rejection follows the binding adjudication.
- Inventory and Project-lock projections now include the principal generation,
  release-set, membership, inventory and lock fences requested after 0002.

These are substantive experimental improvements. They do not turn the raw stand-ins
into authentic approved manifest/evidence/snapshot/Project owners.

## Reservation, reentrancy and commit audit

For a correctly typed, distinct four-owner set, `reserveSlots` marks every slot with
one private nonce before membership construction or hashing. The inherited
`Array.prototype.toJSON` test records zero callbacks because generic JSON is gone;
even another callback source would encounter reserved inputs on nested composition.
Fixed membership fields are UTF-8-byte-length framed (`length:value`) and joined by
a delimiter. The governed field grammars plus explicit byte lengths make embedded
delimiter characters unambiguous; the serializer is digest input only and is not
silently parsed as another schema.

The ordinary inventory path performs its failpoint before registration, registers
one complete non-escaped inventory, then changes only private ordinary slot/status/
counter fields and returns the prebuilt token. No callback, await, hash, freeze,
allocation or collection insertion occurs after `inventories.set`. If the single
WeakMap insertion throws, all normal slots remain reserved and the catch rolls them
back. The reader path follows the same shape with its failpoint before its three
WeakMap registrations and a private scalar terminal tail.

Within the tested, correctly typed path this is a credible synchronous failure-
atomic design. The adjudication honestly excludes process termination/durable
recovery.

## P1 — reservation accepts wrong-kind and duplicate nominal tokens

`reserveSlots` calls generic `findSlot` for all four positional arguments and then
casts the resulting slots by position. It does not require argument 0 to be a
manifest map token, argument 1 evidence, argument 2 snapshot and argument 3 lock,
nor does it require four distinct slots.

A hostile runtime caller can permute valid same-factory tokens or pass one token in
multiple positions. Duplicate use reserves the same slot repeatedly but increments
`reservedSubordinates` by four. Validation then operates through invalid casts; the
rollback loop restores the first duplicate and fails its reservation-integrity check
on the second, leaving ledger/status corruption. Permutation can likewise produce
unexpected property access/errors rather than a stable foreign-kind rejection.

This is a nominal authority-confusion defect. Resolve each argument through its
specific WeakMap, require four distinct slot identities before any mutation, compute
the next reserved counter first, then reserve. Add all 24 permutations, each
duplicate position and forged/Proxy tokens with zero trap counts.

## Receipt identity and settlement evidence remain incomplete

Settlement receipts are frozen and their `ledgerSha256` is computed from a
prospective post-state. They report operation, generation, prior/terminal state and
released lease/byte totals. That is useful.

They do not satisfy the adjudicated receipt contract fully:

- acquisition tokens have no stable acquisition ID; cancellation identifies only
  the factory ID, so concurrent same-generation acquisitions produce
  indistinguishable terminal identities;
- commit receipts omit factory ID, acquisition ID, release-set/subordinate-set digest
  and ledger-before/ledger-after hashes or scalar snapshots;
- teardown identity is merely the counter name such as `manifestOwners`, not the
  exact subordinate token/set identity;
- rollback from failed `createCompleteInventory` returns only an exception. No
  prebuilt immutable rollback receipt is returned, stored or queryable despite the
  adjudication saying rollback settles using receipts; and
- exceptions during acquisition commit likewise require a later cancel receipt;
  the failed attempt itself has no stable failure/phase receipt.

The ledger hash alone is not independently reproducible from the receipt because the
post-ledger scalar values and factory/acquisition identity are absent. Add nominal
operation IDs, exact subordinate-set digest, before/after ledger projections/hashes,
failure phase/reason and a reconciliation/read-terminal-receipt API. Repeated terminal
calls may reject, but must not erase the original queryable receipt.

## P1 — hostile “exact” preflight is not exact or Proxy-safe

The raw acquisition boundary remains an explicit stand-in, but the attempt describes
two-pass hostile preflight. `exactRecord` uses `Object.keys`, which ignores symbols
and non-enumerable extra properties; such adorned records are accepted. It requires
expected enumerable data descriptors but does not freeze records. `exactArray`
does not require frozen arrays, exact canonical index/length own keys, no symbols or
no adornments, and iteration uses caller-visible array iteration. Proxies can invoke
prototype/own-key/descriptor traps and iterators can be overridden.

Thus mutable, adorned, symbol-bearing and Proxy/iterator-hostile raw inputs do not
meet the binding contract's stable exact rejection boundary. Two-pass allocation
ordering is improved, but “hostile exact validation” is not established. Authentic
adapters must supply nominal ordinary decoded owners, or the raw boundary must use
canonical bytes. JavaScript reflection cannot generally prove non-Proxy status.

Storage checks reject SharedArrayBuffer/subclass views by prototypes and explicitly
reject resizable ArrayBuffers; ordinary offset views are allowed and copied through
the intrinsic slice. Missing evidence includes detached views, resize/detach between
passes, nonzero offset, exact 64 MiB and aggregate 1 GiB boundaries, copy/hash
allocation failure and stable cleanup/error categories. Copying is not wrapped, so
detachment/runtime allocation failures are not normalized, although the acquisition
remains cancelable and pending copies are ledgered after each successful slice.

## Grammar and limits

The expanded path validator now covers the previously missing U+061C, LRM/RLM,
BOM, FDD0–FDEF, FFFE/FFFF and surrogate structure, plus controls, bidi isolates,
NFC, devices, slash/dot segments, trailing dot/space, backslash and colon.

Two compatibility gaps remain:

- maximum path length is 512 code units, whereas the governed AGGEVID grammar used
  by the intended consumer permits 1,024. Valid 513–1,024 paths are rejected without
  an adjudicated contract amendment; and
- `^AX(?:-[A-Z0-9]+){2,}-\d{3}$` accepts multi-segment tooling IDs but rejects real
  one-segment approved IDs such as `AX-AST-135`. Contract identity should come from
  the authentic registry/manifest owner, not another incomplete local regex.

Strict global path order/duplicate rejection matches the explicit attempt-0003
adjudication, overriding the earlier programmer suggestion to deduplicate identical
shared outputs. The contract/design conflict is therefore resolved for this attempt,
but AGGEVID integration must demonstrate it can operate without legitimate shared
output use sites or formally amend/re-contract the policy.

Count/byte arithmetic exists for 256 releases, 4,096 files, 64 MiB each and 1 GiB
aggregate, including snapshot declared-byte equality. Tests do not exercise exact
limit/pass-plus-one rows or checked arithmetic extremes.

## Ledger and generation audit

All four available subordinate kinds, acquisition reservations/pending bytes,
reserved/consumed subordinate counts, inventories, reader sessions, leases and
leased bytes now fence generation. The focused test independently retains each
subordinate kind and proves the fence. Cumulative `copiedBytes`/`releasedBytes` and
`nextOrdinal` correctly do not count as live authority.

Normal acquisition commit transfers pending acquisition bytes into manifest leases;
cancel moves pending bytes to released bytes. Teardown, abandonment and reader
release use checked prospective values and settle tested paths without underflow.

P2 gaps: no systematic conservation assertion proves, after every failpoint and
operation permutation, that copied bytes equal live acquisition bytes plus leased
bytes plus released bytes under the intended definition. `inspectLedger` exposes the
mutable failpoint setting alongside authority counters while `ledgerSha256` excludes
it, which is reasonable but should be documented. No durable interruption journal
exists, as explicitly disclaimed.

## Reader surface and lifetime

The parent session provides bounded scalar queries for summary, release, file and
Project-lock pins; includes unique output indices, release-set/generation/inventory/
membership/lock fences; and owns one-use release of both child views. Losing either
child no longer prevents settlement. Defensive lease copies and post-release parent
rejection are tested.

However, the returned `CompleteInventoryReader` and `ProjectLockReader` child tokens
are decorative: every read/copy API accepts `InventoryReaderSession`, and the
`inventoryViews`/`lockViews` WeakMaps are never queried. The programmer design called
for separate nominal read capabilities parent-lifetime-bound to the session. Either
make inventory APIs require the inventory child and Project-lock APIs require the
lock child while checking their parent session, or remove the child tokens and
adjudicate one parent capability. Current API overclaims separate child authority.

The Project-lock projection now includes release-set ID, generation, inventory ID,
membership digest and a lock digest, closing the 0002 fence omissions. The lock
digest is derived from the entire membership text plus `|LOCK`; this is deterministic
and delimiter-safe under framed membership, though a separately domain-framed lock
schema would be clearer. Metadata queries allocate/freeze new objects per call; they
are bounded scalar/index operations rather than an O(N) full projection, which is an
improvement.

If the parent session token itself is lost, there is still no inventory/session
reconcile or factory teardown operation to settle it. Process-local WeakMaps cannot
recover an unreachable session. Durable interruption is out of scope, but a live
process should have a factory-owned explicit destroy/reconcile path and receipt.

## Test sufficiency

The seven tests are well targeted for ordinary commit/cancel, two acquisition
failpoints, one inventory and reader failpoint, `toJSON` pollution, retry, all
subordinate generation fences, representative full grammar, strict duplicate,
defensive bytes, Project fences and nominal parent Proxy/spread/mixing.

Remaining critical rows include wrong-kind/permuted/duplicate subordinate tokens;
actual raw Proxy/accessor/iterator/symbol/non-enumerable/adorned inputs; receipt
identity/before-after/reconciliation; failpoints at every WeakMap insertion and each
terminal scalar transition; acquisition hash/copy failure after N files; child-token
read authority/lifetime; parent-session loss reconciliation; exact limit tiers and
all storage classes. The nominal test's “mixed-session” label does not actually call
a child-token API because none exists.

## Benchmark-readiness disposition

Attempt 0003 is closer to benchmark readiness but is not ready for the integrated
gate. First close nominal kind/distinctness, receipt/reconciliation, exact hostile
input authority, child-capability semantics and grammar compatibility; add exhaustive
failure/limit/storage conservation tests; and specify live-process session teardown.

Only then should a benchmark bind acquisition preflight, copy/hash, reservation/
commit, indexed metadata traversal, byte access, cancel/abandon/release and both
success/failure ledgers; report peak memory and exact copied/acquired/leased/released
bytes; use authentic dependency adapters; and run combined cold PUBINV01 plus one
AGGEVID operation at 256/4,096 across 30 fresh processes. The initial owner-only
39.6628 ms result remains historical failed evidence and is not inherited by 0003.

## Disposition

Attempt 0003 genuinely implements reservations, explicit acquisition cancel,
two-pass preflight, prebuilt commit paths, comprehensive subordinate ledgers, strict
membership and a parent-owned indexed reader session. It corrects most structural
0002 findings. Remaining P1 defects include wrong-kind/duplicate nominal reservation
confusion, incomplete receipt/reconciliation authority, non-exact Proxy-unsafe raw
validation, real ID/path compatibility gaps and decorative rather than operative
child read capabilities. It remains immutable **research-only incomplete evidence**,
not benchmark-ready or lifecycle-eligible. No approval claim is made.
