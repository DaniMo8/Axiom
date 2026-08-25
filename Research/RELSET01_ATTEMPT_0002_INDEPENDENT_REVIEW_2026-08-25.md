# RELSET01 attempt 0002 independent review — 2026-08-25

## Scope and immutable pins

Independent review of immutable `experiments/candidates/AX-REQ-20260825-RELSET01/attempts/0002` against `CONTRACT.md` and the initial candidate independent review. No candidate, production or lifecycle file was edited.

- README: `32e15559f8010845c97f6e171a9a855830f8de37e1b774454e1dd0ceca115de3`
- source: `7bbb0b0ea084396ce12f1cb44352db0662620182c637b6846c14d7dbbf3ffa5f`
- tests: `527efa20ad89ba6e177eaf41a4498368c8767861c953287751e6569d251fc3cd`

## Reproduced gates

- Focused Node suite: **7/7 pass**.
- `npm run typecheck:experiments`: **pass**.
- `npm run experiments:verify`: **pass** (`89` active benchmarks, `123` test oracles, `69` browser fixtures, `6` rejected candidates, `2` retired evidence records).
- `npm run governance`: **pass** (`1902` contracted exports; production imports approved).

No performance benchmark exists for attempt 0002 and none was run. The initial candidate's failed 50.6737 ms P95 evidence remains the applicable performance disposition.

## Corrections established

1. **Acquisition identity reservation closes the initial duplicate-live-authority defect.** Issuance rejects any ID already present in the private identity map. Normal cancel, resolve and settlement change its state but never delete it, so the ID cannot be reissued in the same factory after cancellation, commitment, settlement or generation advance. A registration failpoint rolls back an issuance that never became public, permitting an honest retry rather than leaking a reservation.
2. **Issuer-generated terminal bytes and hash are internally consistent.** The experimental nominal issuer validates/copies the raw scalar projection, computes aggregate length and membership digest, encodes a domain-separated terminal projection including epoch and aggregate, retains a private byte copy and computes its SHA-256. Resolution rehashes the retained bytes before owner issuance. Tests independently compare returned-copy bytes/hash and mutation isolation.
3. **Generation issuance is nominal in the experiment.** A separate generation-owner token is required for resolution and advancement. The factory fences generation and epoch, and advancement rejects while acquisition/owner/reader/reconciliation counters are live.
4. **Normal-path receipt prebuilding is improved.** Caller-supplied operation IDs are checked against operation and recovery maps; immutable receipts contain acquisition/generation/outcome and before/expected-after ledger hashes. Owner/reader registrations and operation receipt insertion precede the modeled normal status/counter tail.
5. **Injected failures become queryable in the covered paths.** A failpoint after operation registration creates a frozen reconciliation record retrievable by factory plus operation ID. The seven tests settle cancel, resolve, abandon, consume and release failure cases without negative counters and reject replayed settlement lookup.

## Remaining P1 findings

### P1 — reconciliation records advertise false expected-after ledgers for resolve and consume

`terminal` computes the receipt's normal success ledger. On an injected resolve failure that expected ledger is acquisition -1, owner +1, but its reconciliation closure cancels the acquisition and creates no owner. On injected consume failure the expected ledger is owner -1, reader +1, but its closure abandons the owner and creates no reader. `reconcileFor` copies the normal receipt's `afterLedgerHash` into `expectedAfterLedgerHash`, so the published recovery record does not match the state produced by `settleExperimentalReconciliation`.

The current tests assert eventual zero counts but do not recompute/compare the advertised hash after settlement. This is a receipt-authority defect. Each ambiguity must prebuild an explicit recovery disposition and its exact recovery-after ledger (for example `cancelled-to-prior`/`abandoned-to-zero`) rather than reuse the normal-success hash. Tests must verify the exact scalar ledger and hash before/after every recovery.

### P1 — reconciliation creation and settlement are not failure atomic

`reconcileFor` performs `recovery.set`, then `identities.set`, then increments the reconciliation counter. A failure between those operations leaves partial recovery authority. Settlement invokes the closure—which changes live authority and counters—before `recovery.delete` and decrementing reconciliation count. Thus fallible collection work remains after the recovery's irreversible authority transition. There are no failpoints at these boundaries.

Pre-register an inactive recovery cell and exact identity state before the terminal boundary; activate reconciliation through owned scalars only. Settlement likewise needs all result/receipt/registry preparation before a no-throw scalar tail. Add failpoints after each registration and before activation, with exact prior-or-recovery and recovery-or-settled proofs.

### P1 — normal terminal tails still perform Map operations after status changes

Cancel, resolve, abandon and release set a token's `live` scalar and then call `identities.set` before completing counters. Although the key already exists in the current implementation, `Map.set` is still a generic collection operation after the first irreversible change and is outside the contract's no-throw scalar-tail proof. Consume does not update identity on normal success, leaving the identity labeled `committed` while a reader is live; the state vocabulary therefore does not exactly describe current authority.

Replace the map value with a pre-registered mutable identity cell and flip its state as an owned scalar in the same tail. Receipt/reconciliation lookup should use similarly preallocated cells.

### P1 — required authentic journal authority remains unsatisfied

The issuer is still explicitly an experimental raw stand-in. It creates terminal bytes itself from caller input; it does not consume an approved editor/standalone durable terminal journal record, verify a durable terminal-record hash supplied by that authority, bind P-final evidence, or prove an epoch sample across an external publication source. The raw reflection boundary remains Proxy/getter capable and lacks approved canonical schema provenance. Internal byte/hash consistency is not authentic publication authority.

### P1 — evidence registries are unbounded

Permanent identity uniqueness is implemented with an ever-growing `identities` map. `operations` also grows for every terminal attempt, with no per-factory count/byte ceiling, archive owner or drain policy; completed recovery entries are deleted, but operation receipts remain. A nominal issuer/operation caller can exhaust memory independently of the 256/4096 payload bounds. Admission ceilings must reserve cleanup/reconciliation capacity and reject before allocation/mutation, while durable evidence is preserved through a governed bounded archive.

## Additional contract gaps

1. **Reader exposes terminal bytes.** `readCompletePublicationReleaseSetIdentity` returns a mutable `Uint8Array` copy. It is mutation-isolated, but the contract explicitly says the reader exposes no raw arrays or mutable backing storage; scalar hash/length/versioned encoder identity is the appropriate surface.
2. **Receipts omit key subject fences.** Operation receipts do not include factory, journal lineage, terminal-record hash, epoch, release-set or publication identity. Operation IDs are caller-chosen ASCII and unique only inside the experimental factory maps. Approval-grade receipts need exact subject and schema/version binding.
3. **Raw adapter exactness remains incomplete.** Prototype/own-key/descriptor reflection can execute Proxy traps; records are not authentic frozen canonical projections. Attempt 0002 correctly labels this limitation.
4. **No independent editor/standalone parity exists.** One experimental issuer model cannot establish parity between approved durable journal and packaged standalone adapters.

## Ledger and generation disposition

The scalar counters reach zero in all seven covered tests and generation advancement is correctly blocked while those counters are nonzero. However, false recovery hashes, partial recovery registration possibilities and unbounded evidence maps mean this is not yet an authoritative all-path ledger proof. Generation advancement also leaves the permanent maps resident, which preserves uniqueness but compounds the missing retention ceiling.

## Performance readiness

Attempt 0002 is **not performance-ready**. It has no append-only benchmark or profile, remains an unauthentic raw issuer, and adds terminal-byte encoding/rehashing plus unbounded receipt maps. The original diagnostic failure remains immutable and disqualifying. Correct authority, bounded evidence and recovery hashes first; then profile with pinned fixture/harness/worker hashes and authentic journal I/O reported separately, without changing the 10 ms cold P95 budget.

## Disposition

Attempt 0002 materially fixes permanent acquisition uniqueness and introduces useful issuer-byte and reconciliation experiments. It remains ineligible for approval, integration or lifecycle advancement because recovery receipts can state the wrong terminal ledger, recovery/normal tails are not fully atomic, evidence growth is unbounded and authentic journal authority is absent. No approval claim is made.
