# AGGEVID1 attempt 0016 independent review — 2026-08-25

Status: independent review of the stable profiling lab and append-only summary. The
60-process profile was not rerun and experiment files were not edited. Profiling is
diagnostic only. No approval, budget pass, baseline change, publication, adoption or
lifecycle transition is claimed.

## Pinned files

- `aggregate-evidence-release-owner-v12-profile.ts` —
  `f8a72a9057dd1dd5fff9a14c0e003dd134e0abf655f7e1dd381a1237c948f801`
- `aggregate-evidence-release-owner-v12-profile.test.ts` —
  `6775e62f4d54d86225aa72832901b29c137c7094d0f75828dab76f25160a115f`
- `v3-v12-profile-directed-differential-corpus.test.ts` —
  `0102f1690e783fa00b197536e4d0088ec59b40b13dfb3a4895bd1f01668eb77d`
- `profile-worker.mjs` —
  `d590c03569ba5d87bfe7ff8c6192c442ecce4f3ee97f32018ea3fab23e6486cc`
- `profile-ab.mjs` —
  `cc27b40653b51fbee5bff61638d10f67b45f2e79c3044d33dd53c4c0cab8db2c`
- `profile-run-2026-08-25T0555Z.json` —
  `514607443b72ed204de9b79fa0353e9bc281798ef6c9a7931627ba2b08354d10`
- `evidence.json` —
  `64f6a43ced6e4a981e78aad1e92ed1486bce169b18eac048a13f75d95bc8bd66`
- `README.md` —
  `31d0fcdc9bafb2a4457f140923edd1e6e97af9ae27fadb7f11b51b81b636bdde`

The summary's pinned uninstrumented-source hash
`5180cb81…47e87` also exactly matches attempt 0015 V12.

## Reproduced gates

- Focused suite: **20/20 passed**, 0 failed, 344.8988 ms.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports).

## Instrumentation parity audit

The profiled source is a close instrumentation copy of attempt 0015. It adds timing
and byte/count accumulation around existing operations, funnels the public issuer
through one internal implementation, and exposes a separate frozen diagnostic
profile. The uninstrumented branch passes `null`, preserving the ordinary success
path except for a few unconditional `performance.now()` calls at entry/copy/hash
sites. Authority registration, inactive state, whole-batch activation and public
projection are unchanged.

The complete v3/V12 directed corpus is rerun against the profiled module, and the
new test compares profiled and unprofiled owner digests/counts. The 60-process harness
also refuses any digest difference across both arms. This strongly supports accepted
projection/digest parity and ordinary reject parity.

P2 caveat: rejected-input evaluation is not instruction-identical. Original V12
short-circuits before evidence hashing when evidence shape/content comparison fails;
the instrumented implementation computes `evidenceDigest` unconditionally and then
rejects. The externally observed error remains compatible in the corpus, but hash
work and failure timing differ. The profiling API must therefore remain diagnostic,
never an authority or failure-side-effect oracle.

## Harness, interleaving and environment

The harness launches one fresh process per observation, 30 per arm. Within each of
30 pairs it alternates `plain,profiled` and `profiled,plain`, which is a sound simple
control for monotonic machine drift. It binds the uninstrumented/instrumented source,
both tests, worker and harness hashes, rejects cross-arm digest disagreement, and
records Node v22.21.0, Windows 10.0.19045 x64, i5-8600K and six logical CPUs. Fixture
cardinality is exactly 256 releases/4,096 rows.

This is materially better diagnostic provenance than prior separate runs. Remaining
P2 binding limitations are:

- `evidence.json` names but does not hash the profile summary.
- The checked summary is not the literal output schema of the pinned harness. The
  current harness emits nested `fullMs`, per-phase p50/p95/max and all endpoint-memory
  rows; the checked file contains condensed `fullP95Ms`, `phaseP95Ms` and no raw rows.
  An unrecorded summarization step therefore exists. The current file hashes bind
  code, not the missing 60 raw observations or transformation.
- Repository revision, executable hash, power/load policy and timestamp/duration are
  not bound; memory remains endpoint-only.

The summary is useful research evidence, but a governed diagnostic receipt should
preserve immutable raw rows plus a hashed deterministic summary transformation.

## Phase math and attribution limits

Reported instrumented P95 buckets are:

- descriptor/path preflight: 19.3289 ms;
- expected evidence emit/encode: 6.3094 ms;
- artifact copy: 2.0737 ms;
- artifact span hashes: 6.4451 ms;
- evidence copy/compare: 6.4089 ms;
- evidence hashes: 1.7390 ms;
- aggregate emit/hash: 4.5230 + 1.3703 ms;
- owner construction/registration: 0.0583 ms.

The profiled full P95 is 53.1291 ms versus 45.2612 ms plain, so instrumentation adds
7.8679 ms (17.4% of plain). Thousands of `performance.now()` calls, profile additions
and branch checks perturb the hot loop. Individual phase P95 values may occur in
different samples and **must not be summed or subtracted as if they were one P95
trace**. Uninstrumented work between timers—row/meta construction, loops, freezes,
length fence, activation and bookkeeping—is also unassigned.

Within those limits, descriptor/path preflight is legitimately the largest measured
bucket: 19.3289 ms is about three times any other reported phase, it is timed in only
257 broad release/root spans rather than thousands of per-file timer pairs, and the
bucket covers real exact-shape reflection, path normalization/scans/regexes, Map
conflict indexing, ledgers and pre-array population. “Largest measured diagnostic
bucket” is supported. “Proven dominant cost in the uninstrumented implementation”
is too strong without raw paired rows, lower-overhead sampling or a controlled
optimization A/B.

Counts are internally plausible: 636,232 copied bytes and 1,347,258 hashed bytes;
the latter additionally includes the final aggregate encoding. They are deterministic
fixture diagnostics, not maximum-contract byte evidence.

## Next evidence-based optimization

Do not optimize the whole broad bucket at once. First split it with low-perturbation
aggregate counters/timers into:

1. exact record/array reflection and descriptor reads;
2. portable-path normalization/Unicode/reserved-name validation;
3. output ordering/global Map conflict indexing;
4. scalar regex/identity and byte/count ledger work; and
5. pre-array/metadata allocation.

Collect one timer per entire subpass, not per output, retain raw interleaved rows,
and compare a no-timer control. Then optimize the largest sub-bucket while rerunning
the hostile corpus.

The most promising authority-aligned direction is to replace raw fixture reflection
with one authentic nominal AX-TOOL-CAP-015 complete inventory owner whose issuer has
already established exact shapes, portable paths, byte hashes and immutable leases.
Aggregate composition may then consume its frozen scalar index rather than repeat
thousands of hostile-object checks. This is valid only if the upstream owner contract
cryptographically/nominally proves every skipped obligation and the unchanged cold
budget still includes prerequisite loading; it cannot be simulated by trusting raw
metadata.

If that authority is not yet available, experiment separately with a single-pass
portable-path validator and fixed-field descriptor checks that avoid temporary key
arrays. Preserve getter-zero behavior, exact shapes, Unicode policy, conflict
semantics and reject-before-copy ordering. Use interleaved A/B evidence before
adopting either change.

## Remaining P1/P2

P1 lifecycle gaps are unchanged: raw fixtures are not authentic AX-TOOL-CAP-015/
immutable-lease/Project authority, and JavaScript reflection/direct reads remain
Proxy/reentrancy unsafe. The profiling lab does not attempt to solve either.

P2 gaps include absent failpoint/peak-memory evidence, non-exhaustive nested getters,
no exact 64 MiB/1 GiB profile, O(N) inspection, the rejected-path instrumentation
difference, broad phase coalescing, timer perturbation and missing raw profile rows.

## Disposition

Attempt 0016 is a useful diagnostic lab with strong semantic checks and an honestly
interleaved control. It supports descriptor/path preflight as the largest **measured
profile bucket**, not yet as a causally isolated uninstrumented bottleneck. Its
profile is non-authoritative and cannot qualify the budget. The underlying attempt
remains research-only and not lifecycle-eligible; no approval claim is made.
