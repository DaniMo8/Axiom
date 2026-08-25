# AGGEVID1 attempt 0003 independent review — 2026-08-25

Status: independent research review of stable files. No attempt file was edited.
This document makes no approval, publication, adoption or lifecycle claim.

## Exact file hashes

- `aggregate-evidence-release-owner-v3.ts`:
  `7e921dd2fc9b33d28cb7ce425e68b2694753728f447520118f650c673442fd4e`
- `aggregate-evidence-release-owner-v3.test.ts`:
  `553f26d0d658b18b820d207c6150ac70e598fd41a8b5dc6f9a86733d87de67ac`
- `benchmark-worker.mjs`:
  `a16a8225674797e4138d4a83c3838734f64d646f6959118147258fd42270f437`
- `benchmark.mjs`:
  `9dcd4052dfa4fe9c823beab4bb6f9ba38c99bd37613e47018ab80838141cef08`
- `README.md`:
  `bcfb3af07954680c782d8fccac6e09a58b7b7b079fed908f3772d4b12dbc40c2`
- `evidence.json`:
  `39e5f449f973155c0072cecb36d41b37b179a71e1dd5c51fb15f04abe07c37d3`

## Reproduced tests and gates

- Focused suite: **7/7 passed**, 0 failed, 240.1096 ms reported duration.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports; production imports
  approved).
- The 30-fresh-process benchmark completed with one deterministic digest. This
  run measured median 56.3254 ms, P95 63.0340 ms, P95 RSS endpoint delta
  10,903,552 bytes and P95 heap endpoint delta 5,494,056 bytes. It truthfully
  returned `honest-fail` against the unchanged 25 ms P95 research budget.

The checked-in evidence records an earlier P95 of 95.1206 ms. The reproduced
machine result is faster but still fails by a wide margin. Neither run supports
baseline recalibration.

## Prior P1 correction audit

### Preflight before source-byte copy/hash — corrected

The first pass descriptor-scans exact frozen records and dense frozen arrays,
validates paths/digests/byte-view classes, captures byte lengths, checks the 4096
aggregate row ceiling, detects cross-release output conflicts and performs safe
aggregate byte arithmetic. No source `Uint8Array` is sliced or hashed until that
complete pass succeeds. Thus a count/aggregate-byte failure does not first copy
the proportional payload. Preflight necessarily allocates bounded metadata arrays
and Maps, not proportional file-byte copies.

The later compact canonical strings are allocated after copying/hashing. Under the
current 4096-row, 1024-code-unit-path and 256-release bounds, the 16 MiB canonical
ceiling is not realistically reachable by accepted metadata; nevertheless a
future limits change must preflight encoded canonical size rather than weakening
the ordering proof.

### Zero retained source/evidence bytes — corrected

Successful WeakMap state contains only release ID, aggregate digest, frozen rows
of path/hash metadata and counts. Temporary P-final, P-template, output and evidence
copies are not installed in owner state. Public and inspected
`retainedSourceBytes: 0` therefore matches the retained owner graph. This is a
retention claim, not a peak-transient-allocation claim.

### Aggregate collision semantics — corrected

One preflight path map rejects a repeated output path with a different hash before
payload copying. Identical path+hash rows across releases are explicitly permitted;
`outputRowCount` counts release obligations while `uniqueOutputCount` counts the
publishable path set. Both rows remain in their release-specific exact inventories
and aggregate digest. The policy is coherent and the tests cover both branches.

### Existing pretty-JSON plus LF compatibility — corrected, evidence incomplete

Evidence and aggregate bytes use explicit property-construction order with
two-space `JSON.stringify` and exactly one trailing LF, matching the existing
candidate convention. This corrects attempt 0002's compact-canonical split.

The named golden test computes its expected digest with another local
`JSON.stringify` expression rather than pinning literal canonical bytes and a
hard-coded independent digest. It detects many ordering/newline changes but is not
an independent byte oracle. This is a P2 evidence gap: add literal evidence and
aggregate golden byte fixtures plus hashes produced by an independent oracle.

### Portable paths — materially corrected

The grammar requires NFC relative forward-slash paths and rejects colon/drive/URI
forms, backslash, leading slash, empty/dot segments, C0/C1 controls, listed bidi
controls, BOM, invalid surrogate pairs, Unicode noncharacters, Windows reserved
components and trailing dot/space. The prior `C:/...`, controls/non-NFC and Windows
materialization findings are addressed.

Residual P2 policy work remains for other invisible/default-ignorable characters
such as zero-width space/join controls/word joiner and for an explicit
case-collision policy on case-insensitive publication targets. Code-unit identity
is deterministic, but portability policy should state whether these are allowed.

### 4096 aggregate output rows — corrected

The cumulative row total is checked immediately after each bounded dense-array
descriptor copy and before output reference processing or byte copying. Exactly
4096 passes and 4097 rejects in the focused suite. Per-release and aggregate use
the same ceiling, and row versus unique counts remain distinct.

### Mutable descriptor issue — corrected within the stated Proxy limitation

All public aggregate, release, reference and array containers must be frozen in
addition to exact descriptor scans. Accessors, adornments, symbols and mutable
ordinary containers reject. Non-empty typed-array payload bytes remain mutable by
platform design, but the second-pass owned copy and digest comparison catches
mutation before authority issuance, and no byte alias is retained. Transparent
Proxy traps/reentrancy remain explicitly unproven and prevent treating this as a
general hostile-JavaScript authority boundary.

## Remaining findings

### P1

No remaining candidate-internal P1 defect was demonstrated within attempt 0003's
explicit frozen-ordinary-object, non-Proxy experiment boundary. The five prior P1
findings and mutable-container issue are materially corrected.

This does not remove lifecycle blockers: transparent Proxy trap/reentrancy
containment, authentic platform-hash authority, and the lawful resolution of the
repository's stale AX-AST-135 catalog evidence are outside this attempt.

### P2

- The canonical compatibility test needs an independent literal byte/digest oracle.
- Path policy needs an explicit decision for remaining default-ignorables and
  case-fold collisions on case-insensitive output targets.
- Limits have only narrow 4096/4097 coverage. Aggregate byte, per-file, release,
  canonical, safe-arithmetic and allocation/hash failpoints lack exact-max and
  max-plus-one tests and peak-memory evidence.
- The Project binding is still a nominal non-mutating handoff over caller-supplied
  Project ID/revision. It neither observes nor consumes current Project-lock
  authority; the eventual Project command must authenticate and recheck it.
- Node SHA-256 is experiment mechanics, not an adopted platform digest owner.

## Benchmark-harness audit

The worker builds exactly 256 sorted contract rows and 16 unique outputs per row
for 4096 aggregate rows. The timed region covers only owner issuance; fixture
construction is outside it. Each of 30 samples runs in a fresh Node process. The
controller rejects differing digests and computes nearest-rank median/P95. Its
budget and decision are explicit, and the miss remains a miss.

The harness is an honest cold-issuer diagnostic, not validation evidence. It has
no baseline/control, warmup policy, CPU/load capture, calibrated governed machine,
peak-memory measurement or cross-platform series. Endpoint RSS/heap deltas exclude
fixture construction and can miss transient copy peaks. The measured P95 failure
means the requested performance gate remains failed.

## Disposition

Attempt 0003 is a substantial correctness improvement and no new internal P1 was
found inside its declared experiment boundary. P2 evidence/policy gaps, external
authority gaps and an honestly failed performance budget remain. It is
**research-only and not lifecycle-eligible**. No approval claim is made.
