# RELSET01 attempt 0003 independent review — 2026-08-25

Status: independent review of append-only attempt 0003 against the governed
request, research, contract and two prior independent reviews. Candidate and
production code were not edited. No verification, approval, publication,
adoption or lifecycle advancement is claimed.

## Immutable pins

- request input — `351c3bc24e093cefc5e353d0a3ec0d9bd35141e4db248273300ce19001972a15`
- research — `48a5368bcdf97331a9abdb6923501439ea91f9bdd8bc1bac3560571c39817772`
- contract — `3354987d3cfc49ad13b162324d1b27d288d215c8c175b831affbc1f4f76f049a`
- candidate descriptor — `8d8c433088e0f1d2384e39e3daaf9c180b1002301738890180a1744f7d697232`
- initial review — `4a6201436c3464e9527d8cea566ba03e984b5171aa090b1538952bf5fbb0dcdb`
- attempt 0002 review — `d7d3d3adb238a22458f064701803e0de235dd0783767cb7157dcd25d2ac9ab9e`
- attempt 0003 README — `29fbf01dab159ce6e337158807b0719e941cb932cc9d4f9ee1a7bede262a8be9`
- attempt 0003 source — `2f4d9e871d6dabc4a0fc606dc4445a21fa8ba3ea7ae28dae25763eb20b7dd29d`
- attempt 0003 tests — `5e7b8b83f5817288e520d6f654c409139ea663262b2ec4d505d69d58ae1f97b7`

## Reproduced checks

- Focused Node suite: **8/8 passed**, 0 failed, 225.6365 ms on the final pinned
  test file. An earlier concurrent snapshot contained seven tests; the final rerun
  includes the added concurrent-reservation scenario and is the result reviewed.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed with 89 active benchmarks, 123 test
  oracles, 69 browser fixtures, 6 rejected candidates and 2 retired evidence rows.
- `npm run governance`: **failed for unrelated concurrent IMMBYTE1 attempt 0003/
  0004 max-line-length violations**. Governance reported no RELSET01 attempt 0003
  finding. This review did not edit the other candidate or claim a repository-wide
  governance pass.

No attempt-0003 benchmark exists and none was run. The initial immutable failed
50.6737 ms P95 diagnostic remains the latest performance evidence.

## Corrections established

Attempt 0003 corrects the receipt-hash and normal-tail defects identified in the
attempt-0002 review:

1. **Exact recovery ledgers.** Each terminal operation precomputes separate normal
   success, reconciliation-active and reconciliation-settled ledgers. The five
   cancel/resolve/abandon/consume/release ambiguity tests independently reconstruct
   their before and after hashes and prove the record matches actual state before
   and after settlement.
2. **Pre-registered reconciliation cells.** Operation receipt and inactive recovery
   cell registration happen before authority mutation. Registration and pre-
   activation failpoints remove the inactive operation cell and preserve the prior
   ledger. Activation consumes one reserved operation and then uses only owned
   scalar state. Settlement has a pre-transition failpoint and an already-prepared
   scalar closure, leaving active recovery retryable on failure.
3. **Coherent identity states.** Pre-registered mutable identity cells now move
   through reserved, owner-active, reader-active, reconciliation-required and
   terminal states without a post-transition `Map.set`. Normal resolve, consume and
   release receipts carry independently checked ledger hashes.
4. **Scalar terminal read surface.** The reader exposes terminal encoder ID, hash
   and byte length rather than returning terminal bytes. Indexed release and target
   reads still return fresh frozen scalar rows.
5. **Bounded registries and cleanup reservation.** Identity and operation registries
   have explicit ceilings. Each acquisition reserves three operation slots for its
   resolve/cancel and downstream terminal closure. Two simultaneous acquisitions at
   a six-operation ceiling prove a third rejects before ledger mutation. Completed
   operation IDs and acquisition IDs remain tombstoned against replay.

The focused evidence supports these internal in-memory claims. Attempt 0003 is a
meaningful correction of the prior false recovery hashes and partial activation
model.

## P1 — receipt ledger hashes omit reserved cleanup and evidence state

`Ledger` and `ledgerHash` cover only generation, epoch, acquisitions, owners,
readers and reconciliations. They omit `reservedOperations`, identity-cell state,
identity count, operation count and capacity limits. Those omitted values are
authority-relevant: two states can have the same published ledger hash while one
has three reserved cleanup operations and the other has none, or while their
permanent evidence capacity differs materially.

Operation and reconciliation receipts therefore do not bind the complete state
whose atomicity they claim. The tests inspect capacity separately, but that scalar
projection is not hash-bound into receipts. Approval-grade before/after evidence
needs a versioned ledger projection covering every live reservation and the bounded
registry state, or a separately authenticated evidence-capacity digest referenced
by each receipt.

## P1 — bounded maps impose permanent factory exhaustion without archive/drain

Bounding identities to at most 64 and operations to at most 256 prevents unbounded
memory growth, but every completed identity and operation remains permanently in
the factory. Generation advancement clears neither registry. A normal three-step
resolve/consume/release lifecycle therefore exhausts the operation registry after
roughly 85 acquisitions; identity churn exhausts after 64. The tests intentionally
prove rejection at the ceiling but provide no governed archive, receipt export,
compaction, rollover or replacement-factory continuity contract.

This converts the attempt-0002 unbounded-growth P1 into a bounded-denial-of-service
and lifecycle P1. The contract does not authorize a permanently unusable resolver
after a small lifetime count. A next attempt needs an append-only archive owner or
generation-scoped factory rollover whose tombstone/replay authority survives in a
bounded authenticated form. Cleanup capacity must remain reserved during rollover.

## P1 — generation owner is not generation-bound

`PublicationGenerationOwner` stores only its factory in the WeakMap. A token
acquired at generation 1 remains accepted after a legal advance to generation 2;
resolution checks the caller's expected scalar and current factory generation, not
a generation captured by the nominal token. The journal issuer is similarly
long-lived across generation changes.

This weakens the contract's same-factory generation authority and permits a stale
token to authorize a later generation. The generation owner must privately bind
generation and epoch at issuance and reject after advancement, or its contract must
explicitly define it as a long-lived allocator/session owner rather than a
publication-generation owner. No stale-token-after-advance test exists.

## P1 — authentic terminal adapter and independent resolver verification remain absent

The README correctly admits that the issuer is an unauthentic raw experimental
stand-in. It reflects over caller records, validates them, creates terminal bytes
and computes the terminal hash itself. It does not consume an approved durable
editor journal or immutable packaged standalone record, bind P-final authority,
authenticate a committed generation, or sample an external adapter epoch before
and after resolution.

Resolution trusts the private snapshot created by that issuer. It does not retain
and independently rehash terminal bytes, recompute ordering/membership/counts, or
observe an adapter epoch transition. The attempt-0002 retained-byte rehash was
removed when the scalar-only surface was introduced. Avoiding public terminal bytes
is correct, but authentic private terminal hash verification still belongs at the
adapter/resolver boundary unless a separately approved issuer contract makes that
fact nominally authoritative.

Consequently the attempt cannot satisfy `TERMINAL_HASH_MISMATCH`,
`GENERATION_ADVANCED`, terminal outcome, rollback or ambiguous-journal semantics
against real external state. It remains ineligible for PUBINV01 integration.

## P1 — stable failure contract has drifted

The contract requires distinct `NON_TERMINAL`, `ROLLED_BACK`,
`AMBIGUOUS_JOURNAL`, `TERMINAL_HASH_MISMATCH`, `GENERATION_ADVANCED`,
`EMPTY_SET`, `DUPLICATE_TARGET`, `EMPTY_RELEASE`, `UNSUPPORTED_ADAPTER` and related
failures. The raw issuer accepts only an exact `outcome: "committed"` record and
collapses many malformed/nonterminal conditions to `INVALID_AUTHORITY`; no adapter
can produce the required journal-state distinctions.

The resolver also performs no independent scalar validation from authentic input,
so several contracted resolver failures can occur only inside the raw stand-in
issuer. That is acceptable for a labelled experiment only if contract coverage is
still planned; it is not evidence that the public failure contract is implemented.

## Terminal atomicity observations

The modeled operation path is substantially improved. Owner/reader nominal
registrations occur before operation preparation and are deleted when their
registration failpoint triggers. Operation and recovery records are prepared before
activation. Normal and reconciliation tails perform owned scalar changes only.

Remaining gaps:

- Source code contains no failpoint after operation registration for every stage in
  the focused matrix; the generic mechanism is tested directly for cancel and the
  ambiguity path for all stages, but registration/pre-activation parity for resolve,
  abandon, consume and release is inferred rather than exhaustively demonstrated.
- Scalar tails call helper closures containing several sequential decrements and
  reserved-operation clears without a corruption/quarantine state. Bounds make
  expected throws unlikely, but there is no hostile internal-ledger fault oracle.
- `settleExperimentalReconciliation` returns the original reconciliation record,
  not a distinct immutable settlement receipt binding settlement operation ID,
  actor/adapter provenance or final capacity digest.
- Issuer/generation-owner release functions mutate liveness without receipts and
  their live state is absent from the ledger/generation-advance fence.

These are P2 for the internal experiment after the present failpoint corrections,
but become P1 at an authentic adapter boundary with durable or externally fallible
settlement.

## Scalar, path and canonical encoder coverage

The implementation retains the principal 256-release/4,096-target validation,
bytewise UTF-8 ordering, unique release/contract-version/target checks, orphan and
empty-release checks, checked 64 MiB target and 256 GiB metadata aggregate bounds,
NFC path normalization and length-framed canonical digest encoding.

Remaining P2 gaps include:

- the raw edge does not require frozen records or enumerable/nonwritable canonical
  descriptors and can execute Proxy traps;
- inherited-enumerable pollution is not explicitly rejected after accepting an
  `Object.prototype` record;
- path validation excludes C0 and DEL but not the full C1, bidi, BOM, surrogate and
  Unicode-noncharacter hostility expected elsewhere in the governed toolchain;
- no attempt-0003 limit-minus-one/exact/plus-one, SemVer component, UTF-8 path,
  aggregate overflow or canonical golden-vector corpus was added; and
- terminal projection hash behavior is checked only for syntax/nonempty length in
  the focused suite, not against an independently encoded terminal golden vector.

The independent ledger hash test is useful and pins two literal hashes, but a
complete encoder evidence package must pin membership and terminal vectors as well.

## Actual receipt/hash behavior

For the one-release fixture, the test independently reconstructs and confirms:

- resolve before-ledger hash
  `679f5a90f2ed9502e9dc5b24fd2cc79f2d1fa6c3f45c748de9a0e95ab00a9a89`;
- terminal release after-ledger hash
  `ac193c40f4b80c15eda0df8ff2d29c0b58ff78e031994cc48fd97517e62ca92e`;
  and
- exact recovery before/after hashes for all five ambiguous terminal categories.

These hashes accurately cover the four published counters plus generation/epoch.
They must not be described as complete ledger or durable receipt hashes because the
reservation and evidence-capacity omissions above remain.

Operation receipts still omit factory ID, journal lineage, terminal-record hash,
adapter epoch, release-set ID, publication ID, membership digest and receipt schema
version. `operationId` is caller-selected and unique only within the experimental
factory. This remains a P2 provenance gap and prevents receipts from standing alone
as adoption/recovery evidence.

## Performance readiness

Attempt 0003 has no append-only benchmark, retained-metadata measurement or hostile
preflight profile. Its additional bounded maps, operation/reconciliation prebuilds
and multiple ledger hashes are not represented in the initial candidate benchmark.
The immutable initial diagnostic remains a failed **50.6737 ms P95** against the
unchanged **10 ms P95** cold resolver budget.

No authentic journal I/O separation, 30 fresh-process attempt-0003 samples,
fixture/source/test/harness binding, median/P95/max, peak memory, warm indexed-read
profile or final complete-ledger evidence exists. Attempt 0003 is not performance-
ready, and the budget cannot be weakened or replaced by its focused test duration.

## Authentic-adapter and standalone blockers

No approved durable aggregate terminal-journal issuer exists. There is no editor
adapter proving committed/rolled-back/foreign/recovered generations, no crash-
durable epoch allocator, and no packaged standalone adapter proving immutable
record identity and package generation. Editor/standalone parity, unsupported-
adapter fallback, portability/security/license review and PUBINV01 integration
remain absent.

These are external P1 blockers even if the in-memory state machine is corrected.

## Disposition

Attempt 0003 materially fixes attempt 0002's false recovery hashes, partial recovery
registration, post-transition map writes, incoherent identity state and mutable
terminal-byte read surface. Its final eight focused tests and evidence/type checks
pass.

It remains **isolated experimental and not lifecycle-eligible** because receipt
hashes omit live cleanup/capacity authority, bounded registries permanently exhaust
without archive/rollover, generation-owner tokens are not generation-bound, the
authentic terminal adapter and independent terminal verification are absent, stable
failure semantics remain incomplete and the immutable performance gate still
fails. Repository governance is additionally blocked by unrelated concurrent
IMMBYTE1 formatting violations. No approval claim is made.
