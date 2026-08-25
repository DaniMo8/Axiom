# AGGEVID1 attempt 0009 independent review — 2026-08-25

Status: independent review of a stable directed differential corpus. No corpus
or runtime file was edited. No approval, publication, adoption or lifecycle
advancement is claimed.

## Pinned hashes

- `v3-v7-directed-differential-corpus.test.ts`:
  `d7749f8c4fa5893d10f82ed2835f3cbdeb16418cbec8a1c14c31f5601c6474df`
- `README.md`:
  `1abb53cd9b981d4a97d7fb89b3695261d585c4e7c0455e47ffa29de1151f64d8`
- `evidence.json`:
  `b873e059b8abfc5eeeafe9a3a3b2b9c647347f5cd753b3a2101770963adb265b`

## Reproduced gates

- Directed corpus: **12/12 tests passed**, 0 failed, 371.307 ms reported
  duration.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports; production imports
  approved).

## Scenario recount

- 68 directed issuance differential fixtures use the common parity helper.
- One additional accepted baseline fixture pins the literal aggregate digest.
- Two getter scenarios run independently against both engines.
- Eight Project-binding scenarios cover ordinary success, six invalid inputs and
  the maximum valid revision.

This is 79 semantic scenarios overall, with 69 issuance scenarios if the separate
golden assertion is counted. The twelve Node tests group those scenarios by class.

## Attempt-0008 P1 disposition

The prior P1 oracle loophole is corrected. For every common differential case,
the helper now derives the intended outcome from its controlled label and asserts
both v3 and v7 independently have that outcome before comparing them. Accepted
labels and the offset-view case must succeed; every other common label must reject.
Both implementations can no longer jointly accept a named hostile case or jointly
reject a named accepted case without failing the corpus.

After the directed assertions, the helper deep-compares complete captured outcomes,
including exception constructor/category on failure and full inspected projection
on success. No remaining P1 was found in this correction.

The label-derived expectation is less robust than an explicit case record such as
`{id, expected:"accept"|"reject", class, category, build}`, but all present labels
are local constants and correctly classified. Future additions should use explicit
records to prevent a naming typo from silently changing intent.

## Fresh-fixture independence

Every parity invocation calls its builder separately for v3 and v7. Attempt 0008's
shared sparse/adorned/symbol arrays and shared base release row are now constructed
inside builders. Byte mutation, detachment, canonical transforms and reference
changes therefore operate on fresh independent object and buffer graphs. Binding
owners are also issued from separate fresh fixtures.

The corpus does not fingerprint fixtures before/after each engine, but no remaining
cross-engine mutable alias was found by source inspection.

## Accepted projection parity

Successful capture now returns `inspectAggregateReleaseOwnerV3` or
`inspectAggregateReleaseOwnerV7` in full. Deep equality covers release ID,
aggregate digest, every ordered row, P-final/P-template metadata, output inventory,
evidence hashes, row/unique counts and zero retained source bytes. This materially
closes attempt 0008's four-scalar projection weakness.

The comparison checks values, not descriptor/freeze semantics. Add assertions that
the complete returned graphs are deeply frozen, reject mutation and remain
unchanged on reinspection. Caller-input mutation after issuance also remains a
separate parity case.

## Literal golden

The corpus pins both accepted digests to the literal
`b6fab2b244786943accf4e0c0c4f77e47006df3559460a54bd67ad88fa13d1ee`.
This is independent of runtime digest equality and detects shared drift in the
baseline aggregate encoding. It is a meaningful correction.

The test still constructs source/evidence bytes with the local fixture helper and
does not embed the exact expected pretty-LF aggregate byte string or document the
external oracle receipt that produced the hash. A stronger golden should pin both
literal bytes and hash, plus the per-release evidence bytes/hashes.

## V7 activation-state coverage

Every accepted v7 capture proves the returned batch does not expose
`aggregatePublicationSha256`, inspects as `consumed:false`, activates it, then
inspects as `consumed:true` before returning the aggregate projection. Thus all
accepted differential cases exercise the inactive-to-active transition rather
than bypassing it.

Coverage still lacks activation replay rejection per accepted case, forged/wrong-
module batch, binding-before-activation using an authentic hidden aggregate key,
destroy and failpoint behavior. Those are covered partly by attempt 0007's focused
suite but are not differential corpus assertions.

## Remaining P2 corpus-quality gaps

- Failure categories remain first-substring buckets and are compared between
  engines rather than pinned independently. Expected `TypeError`/`RangeError` and
  semantic category should be explicit per reject case.
- The 4097-output fixture exceeds one release-array ceiling, so it does not reach
  cumulative aggregate overflow. Add distributed individually valid arrays totaling
  4097.
- Getter-zero covers only root `format` and the release-array element. Every field
  in root, release, reference and output records plus every nested array boundary
  remains missing.
- Reference coverage does not enumerate each missing/extra/accessor/symbol/
  prototype/digest/storage case for P-final, P-template and outputs.
- Canonical rejects cover whitespace/newline/BOM variants but not property reorder,
  reordered output inventory, independently canonical semantic substitutions,
  evidence length edges or per-evidence literal goldens.
- Accepted paths lack exact 1024-code-unit, astral and broader NFC cases. Rejected
  paths sample rather than exhaust C0/C1/surrogate classes. Default-ignorable and
  case-fold policy remains undecided.
- Binding lacks forged owners, inactive/copy shapes, copied binding inspection,
  additional scalar types and proof that repeated independent Project bindings do
  not consume aggregate authority.

## Remaining P1 lifecycle evidence tiers

These are not new v7 correctness findings, but they prevent parity/lifecycle
completion:

1. Exact 64 MiB and 64 MiB+1 file cases in isolated memory-bounded workers.
2. Exact 1 GiB and 1 GiB+1 aggregate-byte cases with checked arithmetic,
   reject-before-proportional-allocation and zero-authority/retention proof.
3. ResizableArrayBuffer behavior on hosts that support it.
4. Governed Windows, macOS and Linux fresh-process parity, including locale and
   timezone variants.
5. Proxy trap/reentrancy classification and authentic publication inventory,
   platform-hash and Project-lock snapshot authorities.
6. The still-failed full-load 25 ms performance gate and peak-memory evidence.

The aggregate canonical 16 MiB branch may be unreachable under present row/path
ceilings; require a conservative arithmetic reachability proof rather than a
synthetic claim.

## Disposition

Attempt 0009 closes attempt 0008's shared-wrong-outcome P1 and substantially
strengthens accepted projection, fixture independence, golden and activation
evidence. No new internal P1 was found in the directed corpus. The explicit
resource, every-getter, platform, authority and performance tiers remain required,
and several P2 oracle categories need strengthening. Attempt 0009 remains
**research-only and insufficient for lifecycle advancement**. No approval claim
is made.
