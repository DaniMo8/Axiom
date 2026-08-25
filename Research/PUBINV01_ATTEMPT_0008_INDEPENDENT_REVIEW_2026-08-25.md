# PUBINV01 attempt 0008 independent review — 2026-08-25

## Scope and immutable pins

Independent review of immutable `experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0008` against `CONTRACT.md`, gate-clean attempt 0007 semantics, and the attempt-0007 independent review/type correction. No candidate, production or lifecycle file was edited.

- `IMPLEMENTATION.md`: `0c85e95ec5ac20fb01aa16e931b1e5447252a96e25dda7682185ee7ec656752b`
- `README.md`: `fa71c66bda31ce78630c697e185352f8dae56e9340425b248ac22ae2bad6d2ec`
- wrapper source: `a662dc957fa32edf8da0b51ae705c7446ee27e625362143b384476d4a65115b0`
- tests: `9edd8750168f3e967108bcb1affafa73fc270799abf09863740f901cf546d796`

## Reproduced gates

- Focused boundary suite: **6/6 pass**.
- `npm run typecheck:experiments`: **pass**.
- `npm run experiments:verify`: **pass** (`89` active benchmarks, `123` test oracles, `69` browser fixtures, `6` rejected candidates, `2` retired evidence records).
- `npm run governance`: **pass** (`1902` contracted exports; production imports approved).

The 64 MiB success test completed in the focused run. The 1 GiB success path was deliberately not run. No benchmark, approval or lifecycle claim is made.

## Evidence established

1. **The post-preflight stop is genuinely before attempt-0007 copying/hashing.** The wrapper completes release, row, per-file and aggregate checked arithmetic, deletes its one-shot stop, and throws before calling the base commit. Both `acquisitionBytes` and `copiedBytes` remain zero; cancellation releases zero bytes and clears the reservation. Thus the exact-boundary observations are admission evidence, not disguised copy evidence.
2. **Release boundaries are represented exactly.** One and 256 releases reach the post-preflight stop; 257 rejects with zero copied/acquisition bytes before delegation. Every constructed release contains at least one row.
3. **Row boundaries are represented exactly.** One and 4096 rows reach the stop; 4097 rejects through checked addition before delegation and before copying.
4. **Per-file storage boundary has a real success path.** One ordinary 64 MiB `Uint8Array` is copied and SHA-256 verified by attempt 0007, composed, read and settled. Mutating the caller's source after commit does not change retained bytes; mutating a returned lease copy does not change later reads. A 64 MiB + 1 byte view rejects before copy.
5. **Aggregate-byte arithmetic is honest but preflight-only at 1 GiB.** Sixteen 64 MiB views over one backing store produce exactly 1 GiB in the boundary projection and reach the pre-copy stop. Adding one byte rejects before copy. Direct checked-add tests cover both the 1 GiB + 1 ceiling and `Number.MAX_SAFE_INTEGER + 1` overflow. Repeated views prove arithmetic, not independent physical-byte ownership.
6. **Hostile storage classes are classified without copying.** Detached, SharedArrayBuffer-backed, subclassed and—when the runtime supports it—resizable buffers reject with zero acquisition bytes. A nonzero-offset ordinary view is admitted and accounted by view length rather than backing-buffer length.
7. **Copy/hash failure settlement remains delegated authority.** A stale digest and the base `acquisition-after-copy` failpoint each produce acquisition failure evidence; copied/pending bytes are recorded, cancellation releases exactly those bytes and leaves no reservation.

## Wrapper-semantics adjudication

Attempt 0008 does **not replace** attempt 0007 owner, composition, receipt, reader or settlement authority. Successful wrapper commits delegate to the pinned base functions, and all base exports are re-exported. Its private acquisition-to-factory map only gates use of the wrapper commit entry point.

The wrapper is nevertheless **not semantics-transparent for hostile raw graphs**. `boundaryPreflight` uses `for...of`, direct array `length`, `instanceof`, prototype/buffer observation and descriptor reads before attempt 0007's exact frozen-shape decoder. A Proxy/custom iterator can execute code or receive a different earlier error, and the wrapper does not itself require the complete exact shape/frozen invariants. Therefore its claim must remain narrowly: safe-fixture boundary instrumentation. It must not be copied into, imported by or treated as the authentic runtime/adaptor boundary. Attempt 0007 remains the semantic implementation.

This is a P1 only if the wrapper is proposed as authority-bearing runtime code; under the README's explicit laboratory-only classification it is a documented evidence limitation rather than a new base-runtime defect.

## Remaining evidence gaps

1. **Offset-view success is preflight-only.** The test checks that a three-byte nonzero-offset view accounts as three bytes, but it does not delegate that view through copy/hash, composition and lease read to prove only the selected slice is retained. Add this small safe test to the authentic adapter/storage suite.
2. **Mutation coverage is post-commit, not adversarial mid-validation.** Caller and returned-copy isolation are established. Mutation through getters/iterators during the wrapper/base gap is neither safe nor covered and is another reason the wrapper cannot be an authority boundary. Authentic canonical-byte owners should eliminate that raw mutable input class.
3. **Resizable coverage is runtime-conditional.** The suite honestly skips construction when unsupported; evidence should record the exercised platform capability and add platform-qualified CI where resizable ArrayBuffer exists.
4. **Exact 1 GiB success remains absent.** Repeated views avoid a 1 GiB private allocation and do not prove copy/hash completion, peak memory, cancellation after partial large work or resource behavior at the accepted maximum.

## Readiness decision

The safe matrix is **sufficient to proceed to isolated authentic-adapter experiments**, provided attempt 0007—not this wrapper—remains the lifecycle authority and adapters issue immutable/canonical, Project/generation-bound inputs. The adapter phase should retain the small offset-view end-to-end case and independently reproduce the boundary digest/ledger outcomes.

The full 1 GiB accepted copy/hash/settlement must remain a separate resource-qualified gate with pinned environment, peak-memory reporting, exact fixture/digest hashes, timeout/OOM disposition and cancellation evidence. It is required before any completeness or approval claim, but it need not block beginning authentic adapter work. Benchmarking should follow authentic integration rather than this repeated-view laboratory.

## Disposition

Attempt 0008 is useful, gate-clean boundary evidence. It does not reveal a new attempt-0007 lifecycle defect, but it is not a semantics-transparent wrapper for hostile inputs and is not itself adoptable authority. Proceed to authentic adapter research while retaining full 1 GiB success as an explicit resource-qualified gate. No approval or lifecycle advancement claim is made.
