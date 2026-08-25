# AGGEVID1 attempt 0015 independent review — 2026-08-25

Status: independent review of stable isolated files and append-only benchmark. The
experiment and benchmark were not edited or rerun. No approval, publication,
adoption or lifecycle transition is claimed.

## Pinned files

- `aggregate-evidence-release-owner-v12.ts` —
  `5180cb81968fee5cc848a951fc4244a1d909dd3da4447d1df78169cedb747e87`
- `aggregate-evidence-release-owner-v12.test.ts` —
  `7c52e6b110cc6c8ac14280892993c75b2fa5b7096531ec21440cc6789d16b182`
- `v3-v12-directed-differential-corpus.test.ts` —
  `673fa333dcddbc18ad9241e91118d707d51d1d9c12e1ae1cb26e57c94183141d`
- `benchmark-worker.mjs` —
  `b1db0fe42fa275fbf084c8710e58bc92a5d0b9522153d6f8ad0bdbc2e6ea2528`
- `benchmark.mjs` —
  `5fe0de075f58c6e25acde73bdf03d8c3653d3c4260e154d1ec2901b9b5b829ab`
- `benchmark-run-2026-08-25T0548Z.json` —
  `3f17211a5e0102b1623c134253aa936d2d1b852583abb5fd67336054b8354749`
- `evidence.json` —
  `6e68666d89466e9fe359d60db974b48c5283211e123d1deaeb3aa70079f1c067`
- `README.md` —
  `52172645aa2afce4414dedb72df33c1538ee563be3904944f4f53d4425cc61ae`

## Reproduced gates

- Focused suite: **19/19 passed**, 0 failed, 336.8789 ms.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports).

## Exact algorithm delta

The substantive algorithm change is confined to canonical construction. Generic
`JSON.stringify(object, null, 2)` for the fixed evidence and aggregate schemas is
replaced by `emitEvidence`, `rowLines` and `emitAggregate`. SHA-256, input validation,
pre-copy fences, byte copying, owner state, registration, activation and binding are
unchanged. V11/V12 nominal type/function renames are additional textual changes but
do not alter behavior.

The emitter is deliberately not general JSON. It emits the exact known field order,
two-space nesting, commas, array/object brackets and one terminal LF. Caller-derived
strings still pass individually through native `JSON.stringify(string)`, preserving
the engine's quote, backslash, control and Unicode escaping behavior. This restriction
is appropriate because schema drift must reject or require a reviewed new emitter,
not silently choose a different serialization path.

## Byte parity, ordering and escaping

Manual layout comparison confirms the fixed templates match native pretty JSON for:

- evidence order `pFinal`, `pTemplate`, `outputInventory`;
- aggregate order `releaseId`, `releases` and each row's exact six-field order;
- nested metadata order `path`, `sha256`;
- nonempty array indentation/comma placement and terminal LF.

Empty output/release branches exist in the emitter, although governing inputs reject
empty releases and empty per-release outputs; they do not affect accepted authority.

The tests compare accepted V12 output with the independent generic-JSON V3/createHash
oracle and an external literal golden. The targeted accepted path includes a quote,
emoji and U+2028; control and backslash paths are confirmed to reject identically
before serialization. The broader corpus also covers Unicode normalization/path
policy and canonical evidence mutations. This is strong byte parity for the accepted
grammar.

P2 coverage remains narrower than all possible accepted strings: targeted cases do
not separately enumerate every JSON short escape (`\b`, `\t`, `\n`, `\f`, `\r`),
solidus, lone surrogate or every BMP/astral boundary. Most controls/backslash and
lone surrogates are rejected by path policy, while IDs/hashes cannot contain them;
an exhaustive accepted-string grammar matrix would make this argument explicit.

## Ordering and ceiling audit

The 0013 pre-copy guarantees are preserved. Global conflicts and all expected
evidence strings/encoded bytes are built first; a complete loop compares every
caller evidence length to its expected canonical byte length before the first
artifact/evidence copy or hash.

Each emitted canonical value is encoded with `TextEncoder` and checked against the
same 16 MiB byte ceiling. The final aggregate is likewise encoded then checked.
The 256-release/4,096-row/1,024-code-unit path and fixed-digest grammar bound the
aggregate below that ceiling in accepted inputs, but the implementation still lacks
a checked preallocation formula test. The emitter creates a full JS string and then
its byte array before checking; this is bounded by the exact input grammar, not a
reject-before-any-canonical-allocation design.

The claimed O(releases + output rows) schema traversal is reasonable in element
count and emitted bytes. JavaScript string concatenation/rope flattening and
`map().join()` allocation behavior is runtime-dependent, so strict linear time and
peak memory need measurement rather than relying solely on source shape.

## Nominal authority and activation

Inactive aggregate registration, exact WeakMap-issued whole-batch consumption and
the two private scalar-assignment activation tail are unchanged. No fallible work,
callback, await, caller property read, allocation or Map insertion follows the first
transition. Forged/replayed batches reject. Public/private retained state contains
metadata/digests, not caller artifact/evidence bytes. Semantic parity remains pinned
by the 79-scenario directed corpus plus the new emitter test.

## Benchmark and non-improvement

The append-only receipt's source, fixture-worker and harness hashes reproduce. It
honestly binds 30 fresh processes, 256 releases, 4,096 rows, unchanged 25 ms budget,
uncalibrated status, deterministic digest and endpoint-only memory.

Full P95 is **45.3656 ms**, compared with 44.9251 ms in 0014 and 45.3767 ms in 0013.
The emitter is 0.4405 ms (about 1.0%) slower than 0014 in separate non-interleaved
runs and essentially equal to 0013. This is noise-scale evidence and supports **no
complete-operation improvement claim**. The honest gate result remains failure at
about 1.81x budget. Activation P95 is 0.0799 ms.

P2 provenance gaps remain: `evidence.json` does not hash the named run; Node/OS/CPU,
repository revision, machine/load policy and test hashes are unbound; memory is
endpoint-only; exact fixture byte distribution is implicit in worker source.

## Remaining P1 lifecycle gaps

No new candidate-internal P1 was found in the emitter. The disclosed external
blockers remain:

- raw frozen oracle input can originate nominal aggregate authority instead of one
  authentic complete AX-TOOL-CAP-015 publication/evidence owner with immutable byte
  leases and Project/release provenance;
- reflection/direct reads are not Proxy-safe and can invoke traps or reentrancy.

## Remaining P2 and next bottleneck

- No allocation/failpoint suite covers schema-string construction, encoding, arrays,
  Map, copying/hashing, freeze and WeakMap registration.
- Getter-zero coverage remains non-exhaustive and Proxy behavior is excluded.
- Exact 64 MiB/1 GiB and worst-case canonical/escaping boundary tests are absent.
- Inspection reconstructs O(N) rows for every call.

The evidence now rules out generic object-graph `JSON.stringify` as a dominant
bottleneck: replacing it did not improve the complete operation. The receipt has
only `verifyMs` and activation timing, so it cannot identify the next dominant phase.
The next attempt should be **measurement, not another guessed rewrite**: bind
subphase timings/counts for descriptor/path preflight, expected-evidence emission/
encoding, artifact copies, per-span hashes, evidence comparison/hash, final aggregate
emission/hash, owner construction and registration. Use an interleaved A/B harness
and report byte/hash-call counts and peak allocation.

Given the fixture's thousands of small files, copy/hash call overhead and reflective
validation/metadata allocation are plausible targets, but current evidence cannot
rank them. Authentic AX-TOOL-CAP-015 composition may also avoid redundant verification
only if its nominal owner contract already proves the exact bytes/hashes required;
that authority integration must be designed before treating skipped work as an
optimization.

## Disposition

Attempt 0015 preserves fixed-schema canonical bytes and all reviewed authority
mechanics, but provides no measured complete-operation improvement and still fails
the budget. Authentic input authority and Proxy-safe decoding remain P1 lifecycle
gaps. It remains **research-only and not lifecycle-eligible**. No approval claim is
made.
