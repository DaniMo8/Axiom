# AGGEVID1 attempt 0011 independent review — 2026-08-25

Status: independent review of the stable isolated attempt. Experiment files were
not edited and the benchmark was not rerun. No approval, publication, adoption or
lifecycle advancement is claimed.

## Pinned files

- `aggregate-evidence-release-owner-v8.ts` —
  `f54ee30bbf13dddae8c84ed76b6135abbdeb6347283d26230a719f487c5f5d1e`
- `aggregate-evidence-release-owner-v8.test.ts` —
  `b8166b2d71cd301510a54e93d39a5e0307634fe949a9b5324f82ab0361594c77`
- `v3-v8-directed-differential-corpus.test.ts` —
  `dd8784e084b841ed0ad82d50c50fbcfa57de788ab95ceb504f17c139edd43629`
- `benchmark-worker.mjs` —
  `4f85815dfbf90be34cf2f44741758caa62cca14d860e49a97810f735c3bae039`
- `benchmark.mjs` —
  `4f7408c81265edf4983a6553375030afbbdb3926711baa8792ca1c1b1e22960c`
- `benchmark-run-2026-08-25T0528Z.json` —
  `e41bddb25b804437563b5e1a710927b0df9ead800f7340f4a760b55411aa4aee`
- `evidence.json` —
  `ffb4d1a1090497783ec6289eec9c05d14fed8e2d5ad45f7e7aeef22a0a2a6ce6`
- `README.md` —
  `b485a7779f6c1f8d6a7fe71ed14a58f190581d31dd7cd63333ebdbfdbd7cd6fe`

## Reproduced gates

- Focused Node suite: **17/17 passed**, 0 failed, 361.4256 ms.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports).

The append-only benchmark receipt was inspected, not rerun as instructed.

## What is established

The public batch and aggregate objects are nominal WeakMap-issued owners. The
aggregate is fully constructed and registered inactive before the batch is
returned. Activation checks the batch nominally, then performs two private boolean
assignments and returns the pre-existing aggregate. Those assignments address only
ordinary private objects and the tail performs no allocation, callback, await,
Map insertion or caller property access. A forged/spread batch cannot activate,
and the authentic complete batch consumes once.

The accepted/rejected corpus gives useful v3/v8 parity for exact shapes, ordering,
portable paths and Unicode, shared/conflicting outputs, canonical pretty+LF
evidence, byte mutation/detachment/storage, the 256/4,096 count boundaries, getter-
zero root/array cases and Project-binding scalar behavior. The external literal
golden prevents the two implementations merely agreeing on a newly changed digest.
It is representative semantic evidence, not an exhaustive hostile-boundary proof.

## P1 — preflight is not complete enough to guarantee reject-before-copy

`completePreflight` does validate exact descriptor presence, scalar grammar, local
ordering, typed-view lengths, aggregate row count and the 1 GiB byte ledger before
the first byte copy. It does **not** establish cross-release path/hash conflicts,
evidence canonical expected length, or evidence-to-metadata compatibility.

Cross-release conflict indexing is performed in the second pass and finishes for
all releases before the copy loop, so conflicts currently reject before byte copy.
That preserves the important allocation ordering, but it means the function named
`completePreflight` is not itself the complete semantic preflight.

More importantly, expected canonical evidence is not built or length-checked until
after P-final, P-template and every output in that release have been copied and
hashed. A hostile release with a metadata-detectable evidence-length mismatch can
therefore cause up to its bounded proportional artifact copying before rejection.
This does not satisfy the programmer contract's reject-before-proportional-copy
rule. Precompute frozen metadata rows and each expected canonical evidence byte
length (plus every global collision/count/byte check) before the first `copy`.

The README's narrower wording—descriptor/scalar/count/path/byte-ceiling preflight
before proportional **candidate rows** or caller-byte copies—is mostly literal:
the first scan retains no candidate rows and `scanRecord` returns the caller record.
It still allocates proportional property-name/index arrays during scanning, and the
second pass then creates proportional `pre`, per-release output arrays and the
collision Map. Thus it should not be read as reject-before-all-proportional-
allocation, nor as complete semantic preflight.

## P1 — hostile Proxy callbacks cross the claimed intrinsic boundary

Both scan passes use `Object.getPrototypeOf`, `Object.isFrozen`, own-key/descriptor
reflection and later direct reads on caller objects. A Proxy around a frozen
ordinary target therefore runs caller traps. A local probe of the root boundary
observed **10 Proxy trap calls** before rejection. The getter-zero tests do not
cover this.

This permits reentrancy and mutation during validation and contradicts a no-caller-
callback hostile boundary. Either reject Proxies through a separately authenticated
ordinary-record decoder/nominal input owner, or cross from canonical bytes. ECMAScript
reflection cannot generally prove an object is not a Proxy.

## P1 authority dependency still absent from the isolated fixture API

`issueVerifiedReleaseBatchOwnerV8(value: unknown)` accepts raw caller-created
records and itself issues the authority. It does not consume nominal complete-batch
owners from AX-TOOL-CAP-015/publication inventory/Project snapshot authorities, nor
bind authentic artifact/evidence provenance. Its byte and semantic validation is
useful, but arbitrary matching bytes can be self-asserted by the caller.

This is an explicit integration/dependency gap rather than a regression from the
v3 fixture oracle. It remains a P1 lifecycle blocker: production composition must
consume the complete authentic subordinate owner once, not expose this fixture
factory as publication authority.

## Double scan and performance

V8 does not yet optimize v7. It performs a full descriptor/scalar/length scan,
then repeats exact/dense/path/digest/count/ledger work while constructing `pre`,
then copies/hashes and constructs final rows. That deliberately fixes the earlier
copy-before-preflight defect but adds work rather than fusing the safe metadata pass
with preallocated retained descriptors.

The benchmark honestly confirms the consequence: 30 fresh processes at exactly
256 releases and 4,096 rows report **72.6185 ms full P95**, versus 57.491 ms P95 in
attempt 0007 and the unchanged 25 ms budget. Activation is 0.0954 ms P95. This is
an honest performance failure, not a provisional pass.

Smallest optimization direction: one descriptor-only pass should validate and
retain bounded scalar/view descriptors into preallocated arrays while completing
global collision, canonical-size and byte-ledger checks; then one copy/hash/
canonical pass. Avoid `Object.fromEntries`, sorted duplicate field-name arrays,
`Array.from`, `.map` and repeated metadata objects in the hot path where fixed
descriptor comparisons and indexed preallocation suffice.

## Benchmark provenance

The run is append-only and internally coherent. Its pinned source, worker and
harness hashes exactly match the reviewed files; the worker hash also binds the
fixture generator. The deterministic digest matches prior full-size evidence.
The process model, sample count, exact 256/4,096 shape, unchanged budget,
uncalibrated status and endpoint-only memory limitation are explicit.

Remaining P2 provenance gaps:

- `evidence.json` names the run but does not record its SHA-256, so the summary is
  not cryptographically bound to the append-only receipt.
- The receipt does not bind the test corpus, runtime executable/version, OS/CPU or
  repository/commit identity.
- Memory is endpoint delta only; it does not measure peak allocation during the
  duplicated scans, byte copies and canonical encodes.
- The fixture shape is bound indirectly through the worker hash but its exact byte
  totals/distribution are not projected in the receipt.

## Remaining P2 correctness/evidence gaps

- No allocation/failpoint matrix proves failure atomicity at every pre-array, Map,
  canonical encode, hash, WeakMap registration and batch registration boundary.
- Getter-zero coverage is only root and releases-array elements, not every nested
  record field/output array index. Proxy/reentrancy is absent entirely.
- Inspection deep-copies all rows on every call; it is defensive but O(N), not the
  requested precomputed O(1) query surface. Recursive `deep` also lacks an explicit
  depth/allocation contract, though current row depth is bounded.
- Binding owners are repeatable projections from one active aggregate and do not
  consume a Project transaction/revision authority. That must be supplied by the
  composition root.
- Source/evidence bytes are not retained in public/private owner state after
  issuance, but no peak or failpoint evidence proves transient cleanup under
  allocation failure.

## Disposition

Attempt 0011 materially improves the 0010 trust model: no worker assertion is
authority, byte ceilings and basic metadata are scanned before copy, the complete
inactive aggregate is nominally registered, and activation is a credible no-throw
private tail. However, metadata-detectable canonical evidence failure can still
occur after proportional copies, hostile Proxies invoke caller code, authentic
subordinate authority composition remains external, and the unchanged performance
gate fails by a wide margin. It remains **research-only and not lifecycle-eligible**.
No approval claim is made.
