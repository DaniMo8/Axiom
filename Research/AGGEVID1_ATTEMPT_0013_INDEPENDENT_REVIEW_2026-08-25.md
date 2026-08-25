# AGGEVID1 attempt 0013 independent review — 2026-08-25

Status: independent review of stable isolated files and append-only benchmark. The
experiment and benchmark were not edited or rerun. No approval, publication,
adoption or lifecycle transition is claimed.

## Pinned files

- `aggregate-evidence-release-owner-v10.ts` —
  `1c0eeb3299987d4cbf7f42f3e7b5982dd803974363456f3552772d89baeebb65`
- `aggregate-evidence-release-owner-v10.test.ts` —
  `8137ed2240f17cfa56076012791e138164c44efe7af1e87ab1448b2b520b8f0f`
- `v3-v10-directed-differential-corpus.test.ts` —
  `579e93b81f9b8de350cf7d2002028d9a15c5736ba002c2d0931cfbaedc67fa18`
- `benchmark-worker.mjs` —
  `2dba8542f60d6493d20e4c91b10adb2eb3501a5332ef86eb6639cd1234ba79d3`
- `benchmark.mjs` —
  `a0e54d25cdad713b1d42ac7aae010f384ada73e47515b33ad2cbdac0b588bbf3`
- `benchmark-run-2026-08-25T0538Z.json` —
  `d53902e01e835a039797b365481358d82bed21b5f96a36acdd98450b4303fc85`
- `evidence.json` —
  `876f3c8bd762a1bd31b5d78be78cd072099c2b2d5d0f5c257df70ec37e09d4a1`
- `README.md` —
  `91b24b6aa75532337bb6dc60eebeb20c734f1cd73bf633438bece8202d03b279`

## Reproduced gates

- Focused suite: **18/18 passed**, 0 failed, 354.2029 ms.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports).

## Evidence-length fence disposition

The minimal correction is correctly placed. The metadata pass completes for every
release, including exact shape/scalar/count/path/order checks, the complete byte and
row ledgers, global output conflicts, expected canonical evidence construction and
its maximum. Lines 115–116 then compare every supplied `evidenceLength` with its
precomputed `expectedEvidence.byteLength`. Only after that complete loop does the
copy/hash loop begin at line 118.

There is no call to the candidate's `copy` or `digest` in the metadata pass or fence.
The new hostile test corrupts P-final bytes and independently shortens evidence. It
receives the canonical-length error; if the first artifact copy/hash had run, the
corrupted P-final digest would have won. This is a useful behavioral proof of the
ordering as well as a direct source proof.

Therefore the attempt-0012 internal P1—metadata-detectable evidence-length failure
after proportional artifact copies—is **corrected**. Evidence content and digest
must still be checked from the owned copy, which is the appropriate later phase.
Global conflict checks also remain complete before the first copy/hash.

The final aggregate canonical-size check remains after copying. Under the exact
256-release, 4,096-row, 1,024-character path and fixed 64-hex digest ceilings, the
metadata-only aggregate projection is bounded below 16 MiB; a checked formula test
would make that implication explicit, but this is not a newly observed proportional-
copy correctness defect.

## Semantic parity and nominal activation

V10 preserves the directed v3 parity corpus: 79 accepted/rejected scenarios,
literal external pretty+LF golden, exact shapes/counts/order, portable Unicode
paths, output sharing/conflicts, canonical evidence variants, mutation/detachment/
SAB/subclass views, non-zero offsets, getter-zero root/array boundaries and Project-
binding scalars. Accepted projection/digest parity remains intact, including the
full-size deterministic digest `d37159e4…e3b41`.

The complete aggregate is frozen and registered inactive before its nominal batch
escapes. Activation accepts only the exact WeakMap-issued unconsumed whole batch,
then performs the same two private ordinary boolean assignments—aggregate active,
batch consumed—and returns the already registered aggregate. No allocation,
callback, await, caller property access or Map insertion follows the first state
transition. Forged/spread and repeat activation reject. This remains a credible
no-throw activation tail.

Public/private owner state retains scalar metadata and digests, not caller artifact
or evidence bytes. Inspection defensively reconstructs rows, although it remains
O(N). Binding remains a scalar projection rather than consumption of a genuine
Project transaction/revision authority.

## Remaining P1 lifecycle boundaries (explicit limitations)

- The issuer still accepts raw frozen oracle records. It does not consume a nominal,
  complete AX-TOOL-CAP-015 evidence/publication-inventory owner, immutable byte
  leases, or Project/release provenance. Caller-created matching bytes can therefore
  originate the experiment's authority. Production composition must replace this
  fixture factory with one authentic subordinate owner consumed exactly once.
- Proxy safety remains explicitly unclaimed. Prototype/frozen/own-key/descriptor
  reflection and later direct field reads can execute Proxy traps, reenter issuance,
  mutate inputs, or return values different from inspected descriptors. A canonical-
  byte decoder or authentic nominal ordinary-record owner is required; reflection
  cannot prove that arbitrary JavaScript input is not a Proxy.

These are not regressions from 0012, but they remain P1 blockers to adopting the
experiment as publication authority.

## Benchmark and provenance

The append-only receipt binds hashes for the exact reviewed source, fixture worker
and benchmark harness; all three reproduce. The worker hash indirectly binds the
exact 256-release/4,096-row fixture. It honestly reports 30 fresh processes,
uncalibrated status, unchanged 25 ms budget, deterministic digest and endpoint-only
memory limitations.

Full P95 is **45.3767 ms**, an 8.1% observed improvement over 0012's 49.4031 ms,
but still 1.82x the budget. P99/max is 64.6035 ms and activation P95 is 0.0833 ms.
Because the semantic change is only a short pre-copy loop and these are separate
fresh-process runs, the timing difference must not be claimed as a causal
optimization without an interleaved governed comparison. The only gate conclusion
is the honest full-load failure.

Remaining P2 evidence gaps:

- `evidence.json` names but does not hash the append-only run receipt.
- Runtime executable/version, OS/CPU, repository revision, machine/load policy and
  test-corpus hashes are not bound.
- Only endpoint memory deltas are measured; peak canonical-buffer/copy/allocation
  memory is unknown.
- Exact total fixture bytes and distribution are implicit in worker source rather
  than projected in the receipt.

## Remaining P2 test/implementation gaps

- No allocation/failpoint matrix covers arrays, Map, canonical encode, copy/hash,
  freeze and the two WeakMap registrations.
- Getter-zero coverage is not exhaustive across every nested record field and output
  index; Proxy/reentrancy is deliberately absent.
- Exact 64 MiB/1 GiB byte boundaries and a checked aggregate-canonical worst-case
  proof are not represented in the 18 tests.
- Inspection is defensive but reconstructs the full row graph per call rather than
  exposing only precomputed O(1) query projections.

## Disposition

Attempt 0013 correctly closes the remaining internal pre-copy evidence-length fence
identified in 0012, while preserving semantic parity and the credible nominal
activation tail. No new candidate-internal P1 was found in the minimal correction.
Authentic input authority and Proxy-safe decoding remain external P1 lifecycle gaps,
and the unchanged performance gate still fails. The attempt remains **research-only
and not lifecycle-eligible**. No approval claim is made.
