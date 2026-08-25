# AGGEVID1 attempt 0014 independent review — 2026-08-25

Status: independent review of stable isolated files and append-only benchmark. The
experiment and benchmark were not edited or rerun. No approval, publication,
adoption or lifecycle transition is claimed.

## Pinned files

- `aggregate-evidence-release-owner-v11.ts` —
  `a60047da80e37b9039a16f3b10391f45e3bb8d19d72d0855bd14a0f092febd89`
- `aggregate-evidence-release-owner-v11.test.ts` —
  `97b7f68d97ea2af337bdb762a0458ca8bab7769da12cbe03885023fba5600849`
- `v3-v11-directed-differential-corpus.test.ts` —
  `2e1783181c209db05660f8f2c99a0f7cf8287cae6c5754439ba6c9abed2e280a`
- `benchmark-worker.mjs` —
  `f0141c76abf8027eee359e396f0f7618d18dae45d981096641fed77c27c5c26f`
- `benchmark.mjs` —
  `70a082f67d4d380f34e515a9f774770211d97d34591340c19cf04da5c8278bcc`
- `benchmark-run-2026-08-25T0543Z.json` —
  `1440d37c706094c17eaf1e6da6d402ec0f70c4793838685453e93d5b048215ad`
- `evidence.json` —
  `3ec81838ef9de5745e2bf5cab392f0fcd2747c5e2d63361f5c0e07d287d068f0`
- `README.md` —
  `e22e0684c71fd4f6acc465fc3f65fac0c319986d92b6da946f16538a453543cb`

## Reproduced gates and runtime

- Focused suite: **18/18 passed**, 0 failed, 350.7681 ms.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports).
- The reviewed bundled runtime is Node **v24.19.0** and exposes
  `node:crypto.hash` as a function.

## Exact delta from attempt 0013

The implementation diff changes the imported digest primitive from
`createHash("sha256").update(bytes).digest("hex")` to
`hash("sha256", bytes, "hex")`. Nominal public type/function suffixes change from
V10 to V11, imports/call sites follow those names, and trailing whitespace differs.
No validation ordering, bounds, path/canonical semantics, byte copying, retained
state, WeakMap registration, activation or binding algorithm changed.

Thus “only the internal SHA-256 primitive changed” is accurate as a semantic/
algorithm statement, but not literally the only textual change because the
append-only attempt necessarily renames its V11 API.

## Independent digest parity

The candidate uses one-shot `node:crypto.hash`; both test files deliberately compute
fixture/reference hashes using the distinct object-based `createHash` API. The
directed tests also compare V11 to the V3 `createHash` implementation and retain the
external literal pretty+LF golden. All accepted projections and the full-size
deterministic digest remain identical.

This is a credible independent API-path oracle: an error common only to the new
one-shot call would disagree with fixture hashes, V3, or the literal golden. It does
not constitute a second cryptographic implementation, but that is not necessary to
establish the intended Node API substitution parity.

The 0013 evidence-length fence remains before every candidate copy/hash, global
conflicts remain pre-copy, and the 79-scenario semantic corpus is retained. Nominal
inactive registration and the two private scalar-assignment activation tail are
unchanged and remain credible.

## Runtime and fallback honesty

The README explicitly requires Node 20.12.0+/21.7.0+ generations that expose
`crypto.hash`, cites the official Node API, states that there is no silent
`createHash` fallback, and requires an unsupported runtime to decline this candidate.
It also distinguishes Node's roughly 5 MiB performance recommendation for readily
available inputs from correctness support for larger contract-valid spans. This is
honest: the candidate's maximum 64 MiB span remains within the API's ordinary data
range, but no large-span speed claim is evidenced.

P2 integration detail: a static named import fails while loading on an older Node
runtime; this module cannot itself return a structured “unsupported” receipt. The
composition root must capability/version-gate before importing it and choose an
explicit separately benchmarked candidate/fallback. The exact Node executable and
version also need to be part of governed release/benchmark evidence, not merely a
README minimum.

## Benchmark audit

The append-only receipt's source, fixture-worker and harness hashes reproduce exactly.
The worker hash binds the 256-release/4,096-row fixture and the deterministic digest
remains `d37159e4…e3b41`. It reports 30 fresh processes, unchanged 25 ms P95,
uncalibrated status and endpoint-only memory honestly.

Full P95 is **44.9251 ms**, versus 45.3767 ms in attempt 0013: a 0.4516 ms or about
1.0% difference. These are separate 30-process runs, not randomized/interleaved
A/B samples, and the 0014 P99/max (46.4533 ms) also differs substantially from
0013's 64.6035 ms tail. The receipt and README correctly do **not** attribute the
difference causally. It is observational run-to-run noise unless a governed
interleaved comparison with confidence/dispersion evidence says otherwise.

The only performance-gate conclusion is the honest failure: 44.9251 ms is about
1.80x the unchanged limit. Activation P95 is 0.0969 ms.

Remaining P2 provenance gaps:

- `evidence.json` names but does not hash the append-only run receipt.
- The receipt binds neither Node executable/version nor OS/CPU, repository revision,
  machine/load policy or test-corpus hashes.
- Memory is endpoint delta only, not peak memory across canonical buffers and copies.
- Exact fixture byte totals/distribution are implicit in worker source rather than
  projected in the receipt.

## Remaining P1 lifecycle gaps

No new candidate-internal P1 arises from the digest substitution. The two explicit
external authority blockers remain:

- Raw frozen oracle records can originate the nominal batch. The issuer does not
  consume one authentic complete AX-TOOL-CAP-015 publication/evidence-inventory
  owner, immutable byte leases and Project/release provenance.
- Proxy safety is unclaimed. Reflection and later direct reads can execute caller
  traps, reenter validation or return values different from descriptors. A nominal
  authenticated decoder result or canonical-byte boundary is still required.

## Remaining P2 implementation evidence

- No failpoint/allocation suite covers preallocated arrays, Map, encode, copy/hash,
  freeze and both WeakMap registrations.
- Getter-zero coverage is not exhaustive for every nested field/index; Proxy and
  reentrancy are absent by explicit limitation.
- Exact 64 MiB/1 GiB boundaries, large one-shot-hash performance and a checked
  aggregate-canonical worst-case proof are not in the 18 tests.
- Inspection remains defensive O(N) reconstruction rather than precomputed O(1)
  query projections.

## Disposition

Attempt 0014 is a faithful minimal digest-primitive experiment. Independent
`createHash`/V3/literal-golden parity supports correctness on the tested matrix, and
runtime/fallback limitations are stated honestly. The benchmark provides no causal
speedup evidence and still fails the unchanged budget. Authentic input authority
and Proxy-safe decoding remain P1 lifecycle gaps. The attempt remains **research-only
and not lifecycle-eligible**. No approval claim is made.
