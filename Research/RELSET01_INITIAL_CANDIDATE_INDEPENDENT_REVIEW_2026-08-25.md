# RELSET01 initial candidate independent review — 2026-08-25

## Scope and immutable pins

Independent review of `experiments/candidates/AX-REQ-20260825-RELSET01/candidate` against the governed request, `RESEARCH.md` and `CONTRACT.md`. No candidate, production or lifecycle file was edited.

- request `candidate.json`: `8d8c433088e0f1d2384e39e3daaf9c180b1002301738890180a1744f7d697232`
- contract: `3354987d3cfc49ad13b162324d1b27d288d215c8c175b831affbc1f4f76f049a`
- request README: `ed9b14e523766ac14fa98d48e7190762b903e4c92bf5c5acb71ca2cc8ee462f1`
- research: `48a5368bcdf97331a9abdb6923501439ea91f9bdd8bc1bac3560571c39817772`
- candidate README: `c6355af73ce760bc2a4abeb1f445e9c8880960c7a0b434e9378d3119b74d358b`
- source: `1efd7d93c79ce922c4f5400d3b5e4a8a3d517dfeb166c957e26b08430662f6fb`
- tests: `1444da2e7e3ce73e9b578f2aecf66965abe3539822f29ced97b1ea1250427bd1`
- benchmark harness: `e000d2b69b7b30036245acea8ba213787c7940cd1ce0039686943e60360c313e`
- benchmark worker: `859cfa49143d90fc4e5e38d8c517a55f27a500f063a6e3c96dbdb1178c3dd095`
- cold diagnostic: `337180033ab8d9407a36e720adc157f6e37d1392eb8919c900f60c313e0ed`

## Reproduced gates

- Focused Node suite: **4/4 pass**.
- `npm run typecheck:experiments`: **pass**.
- `npm run experiments:verify`: **pass** (`89` active benchmarks, `123` test oracles, `69` browser fixtures, `6` rejected candidates, `2` retired evidence records).
- `npm run governance`: **pass** (`1902` contracted exports; production imports approved).

The stored 30-process cold diagnostic was inspected but not rerun. It honestly records a failed immutable performance budget. No approval or lifecycle claim is made.

## Evidence established

1. **Covered nominal values are private-map capabilities.** Factory, journal authority, owner and reader operations resolve through WeakMaps. Structural copies, spreads, forged values, Proxies and cross-factory tokens reject without structural authority substitution. Owner consumption and reader release are once-only in the covered path.
2. **The fixture validates the principal membership rules.** It enforces 1–256 releases and 1–4096 targets; exact record key counts; stable SemVer and Axiom contract grammar; bytewise UTF-8 release/target ordering; unique release IDs, `(contract,version)` pairs and global targets; complete target-to-release references; at least one target per release; checked per-target and aggregate lengths; declared counts; and the candidate membership digest.
3. **Generation and set projections are present.** The private snapshot binds journal lineage, terminal-record hash, adapter epoch, generation, release-set, publication and acquisition IDs, complete rows and membership digest. Reader identity returns the principal fences and counts; indexed reads return fresh frozen rows.
4. **The tested ledger transfers owner to reader rather than duplicating it.** Cancellation, abandonment and release reach zero scalar acquisition/owner/reader counts in the covered sequential cases, and generation advance rejects while a tested live authority exists.
5. **The standalone parity test is logical projection parity only.** Equivalent raw fixtures on separate experimental factories yield equal scalar/row projections without reading target bytes. This is useful determinism evidence but is not an authentic editor-versus-packaged standalone adapter comparison.

## P1 correctness and authority findings

### P1 — acquisition identity can be issued and resolved more than once

`issueExperimentalRawTerminalAuthority` checks only `f.spent`, but does not reserve the acquisition ID at issuance. Two simultaneously live authorities with the same acquisition ID can therefore be issued before either resolves. `resolveCompletePublicationReleaseSetOwner` does not recheck `f.spent`; resolving the first adds the ID, but resolving the second still succeeds and creates a second owner. Cancellation also does not retire/reserve the acquisition identity, so the same ID may be reissued after cancellation.

This violates acquisition identity uniqueness, once-only journal consumption and exact ledger authority. Introduce a private acquisition registry with unique states (`available/reserved/committed/cancelled/reconciliation-required`), reject duplicates at issuance before mutation, and make resolve/cancel consume the exact reservation. Add simultaneous duplicate issuance, resolve/resolve, cancel/reissue, cross-generation and replay tests.

### P1 — resolution and settlement tails are not receipt/ledger atomic

Resolution performs `owners.set`, then spends the journal scalar/counters, then calls `f.spent.add`. The Set insertion is fallible after authority/ledger transition and can leave an unreachable live owner or inconsistent replay fence. Cancel, owner abandonment and reader release change live state/counters before allocating/freezing their returned receipt. There are no prebuilt inactive receipts, operation identities, failpoints or reconciliation records.

The contract requires explicit reservation, failure, settlement and reconciliation behavior. Preallocate/register the owner and immutable inactive receipt/ledger evidence, complete every fallible collection operation, then activate through a no-throw scalar tail. Every terminal operation needs a unique operation ID, exact subject/factory/generation/journal identities, before/after ledger hashes and replay-safe query/reconcile APIs.

### P1 — terminal-record authenticity and hash verification are absent

The raw issuer accepts a caller-provided terminal-record hash after syntax checking only. It has no canonical terminal bytes, approved journal issuer, durable terminal outcome authority, P-final evidence binding or independent hash verification. Epoch sampling is not meaningful concurrency evidence because this in-memory factory exposes no approved concurrent journal advancement/issuance protocol. This is explicitly admitted as a raw stand-in, but it means the required authentic input contract is unsatisfied and the candidate cannot integrate with PUBINV01.

### P1 — failure/reconciliation ledger is incomplete

`reconciliations` is always zero; no operation creates or settles a reconciliation record. Rejections throw a code-only error and produce no durable failure receipt. Interrupted calls, owner registration ambiguity and terminal receipt ambiguity have no queryable recovery path. The four tests therefore do not establish the contract's all-success-and-failure zero-ledger requirement under injected failures.

## P2 and test-sufficiency findings

1. **Raw exactness remains hostile-code capable.** Descriptor/prototype/own-key reflection can invoke Proxy traps. Records are not required frozen and descriptor enumerability/writability is not constrained. The issuer copies scalar rows, so caller rows are not retained, but this is not a Proxy-safe or authentic adapter edge.
2. **Resolver independent verification is partial.** It rechecks counts, duplicates, order, references, aggregate and digest, but relies on the raw issuer's earlier scalar grammar/outcome/hash validation and the same in-memory snapshot. An authentic resolver must verify the approved projection and epoch evidence without trusting caller-created objects.
3. **Aggregate length is recomputed on every identity read.** The owner contract says aggregate length is bound privately; precompute and retain the checked scalar so identity read is bounded O(1), rather than reducing up to 4096 rows.
4. **Coverage is only four broad tests.** Missing matrices include every typed failure code, 1/256/257 and 1/4096/4097 bounds, UTF-8/path/SemVer edge cases, arithmetic extremes, getter-zero descriptors, duplicate live acquisition identity, failpoints at each registration/terminal boundary, receipt reproducibility and authentic parity/golden vectors.

## Cold diagnostic and provenance adjudication

The diagnostic is honest and disqualifying: 30 fresh processes at 256 releases/4096 targets report median **47.8149 ms**, P95 **50.6737 ms**, max **51.9397 ms** against immutable P95 **10 ms**. It marks `diagnostic-failed-budget`, excludes journal I/O, reports raw sorted samples, Node/Windows/CPU, warm indexed-read median and final zero scalar ledger. The candidate cannot pass verification or approval on this evidence.

Provenance is incomplete relative to the contract: the JSON pins source and focused-test hashes but not the benchmark harness, worker, canonical fixture bytes/digest, request/contract, or evidence-file self-manifest. Peak/retained memory is expressly unmeasured, and no authentic adapter means the timed owner registration is a raw stand-in. Any next diagnostic must append rather than replace this failure, pin all harness/fixture inputs, report architecture and memory, and preserve the 10 ms budget.

## Disposition

The candidate is useful first-pass research evidence for membership validation, indexed nominal reading and deterministic projection. It is **not ready for approval, publication, PUBINV01 integration or lifecycle advancement**. Duplicate acquisition issuance/resolution, non-atomic terminal settlement, absent authentic terminal-hash authority and missing reconciliation/failure evidence are P1 blockers; the cold performance gate also fails by roughly 5× at P95. No approval claim is made.
