# AGGEVID1 attempt 0002 independent review — 2026-08-25

Status: independent research review only. Attempt files were treated as stable.
This review does not approve, publish, adopt or advance the candidate.

## Pinned files

- implementation `aggregate-evidence-release-owner-v2.ts`:
  `674fe1b827bd92415a48f6fb3e35c43f3e51ac84606cebede994d7e0d9c8013d`
- tests `aggregate-evidence-release-owner-v2.test.ts`:
  `bf26135106a0b67013a1ed4e1051b58002d114526db62283f6208506367c40b0`
- `README.md`:
  `d0f196b06987d6bf60a01d9325269b93e8371e678fafa47fe4ae21dfdafe860f`
- `evidence.json`:
  `23410b3ec758d4d2c6b1659c6ba2f1aa4677f4b5c27a7dacdae528f70fd03bc1`

## Reproduced gates

- Focused Node suite: **7/7 passed**, 0 failed, 148.4385 ms reported duration.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed; summary was `active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`.
- `npm run governance`: passed (`1902` contracted exports; production imports
  approved).
- `npm run catalog:validated:verify`: failed on the pre-existing governed
  incident `AX-AST-135 evidence is stale:
  src/assets/asset-package-rights-evidence.ts`. No recovery or governed file was
  changed by this review.

An ad-hoc standalone `tsc` invocation without the repository experiment config
could not resolve Node type declarations and disallowed `.ts` imports. The
governed `typecheck:experiments` command is the relevant typecheck and passed.

## Corrections and useful evidence confirmed

- Release and Project-binding values are authentic only through private WeakMap
  identity; copied digest-shaped objects reject.
- The issuer descriptor-scans exact ordinary records and dense arrays, rejects
  symbols/extra fields/accessors, and does not invoke the tested getters.
- P-final, P-template, every output and evidence bytes are privately copied.
  Claimed SHA-256 values are recomputed from those copies, and evidence bytes
  must equal the candidate's exact compact canonical encoding before issuance.
  Caller mutation after issuance does not change inspection.
- Contract IDs and per-release output paths use explicit ordinal code-unit
  ordering. Per-release duplicate or unsorted output paths reject. Revision
  increment excludes overflow.
- File, release, per-release output, aggregate output, canonical-byte and
  aggregate-file-byte constants exist. These are ceilings, not proof of safe
  allocation ordering.

## P1 findings

### P1 — aggregate ceilings are checked after proportional copying

`reference()` copies and hashes the complete bytes before `retainBytes()` updates
the aggregate byte counter. An entire output row is copied before aggregate output
count is updated, and all earlier releases remain retained while later rows are
processed. A hostile input can therefore force cumulative copying and hashing up
to approximately the 1 GiB aggregate ceiling (and can copy the row that crosses a
count/byte ceiling) before rejection. The canonical serializer likewise creates
the complete string and UTF-8 copy before checking its 16 MiB length.

This violates the contracted reject-before-proportional-allocation rule. Exact
descriptor byte lengths, safe aggregate arithmetic, counts and path metadata must
be preflighted before copying any file payload. The implementation also needs an
allocation failpoint corpus proving no nominal owner and no retained partial state
after every preflight/copy/hash step.

### P1 — retained source bytes contradict the capability allocation contract

The request permits owned bounded canonical hashes, IDs, inventory rows and frozen
handoffs and explicitly says to retain no source bytes. `ReleaseState` instead
retains every copied P-final, P-template and output `Uint8Array`, potentially near
1 GiB, for the owner's lifetime even though inspection exposes only paths and
hashes. Verification may require temporary owned copies, but successful issuance
must discard them unless a separately governed byte owner is part of the contract.

### P1 — portable path validation accepts unsafe/noncanonical names

The validator rejects leading slash, backslash, NUL and dot segments, but accepts
Windows drive-qualified or drive-relative forms such as `C:/escape` and
`C:escape`. It also accepts C0/C1 controls other than NUL, bidi controls,
unpaired surrogates, Unicode noncharacters and non-NFC spellings. Code-unit sorting
is deterministic but does not make these paths portable or safe for a publication
inventory. A byte-exact portable path grammar must reject drive/scheme prefixes,
controls/surrogates/noncharacters and non-NFC text before hashing or retention.

### P1 — aggregate output inventory does not reconcile cross-release collisions

Uniqueness is enforced only within each release row. Two release rows may publish
the same output path with different hashes and both become one aggregate authority.
That is not one exact publishable output set and makes filesystem materialization
ambiguous. The aggregate must build one canonical path map before issuance:
conflicting hashes reject; identical shared outputs require an explicit governed
deduplication and byte/count-accounting rule. The current seven tests exercise only
intra-row duplicates and do not cover either cross-release case.

### P1 — canonical bytes are incompatible with the existing candidate/publication

Attempt 0002 hashes compact recursively code-unit-key-sorted JSON. The existing
candidate hashes two-space-indented `JSON.stringify` output plus a trailing newline.
The README discloses this honestly, but no byte-exact governed canonical version or
migration rule selects between them. Consequently attempt 0002 cannot verify or
replace existing AGGEVID1 release material and is not lifecycle-compatible.

## P2 and coverage gaps

- Node `createHash` is an experiment-local implementation, not an authentic Axiom
  platform-hash owner. Self-consistent caller bytes can mint a nominal experimental
  release; adopted publication/resolver authority is not proven by byte shape.
- The Project binding is a nominal handoff bound to caller-supplied Project ID and
  expected revision. It does not observe a current Project lock/revision or consume
  a preview. This matches the non-mutating narrow specification only if a later
  Project command authenticates and rechecks it; it is not itself adoption authority.
- Transparent Proxy traps remain an acknowledged JavaScript boundary. Coverage is
  also missing for nested record accessors, sparse/adorned nested arrays, detached,
  SharedArrayBuffer/resizable buffers, typed-array subclasses, every maximum and
  maximum-plus-one, hash/allocation failpoints, aggregate collisions and all
  portable-path hostile classes.
- The test named “recomputes every claimed file” covers one P-final mismatch and
  evidence mismatch, not P-template and output mismatch independently. Source
  inspection shows the shared `reference()` path does recompute them, but the
  matrix is incomplete.
- No benchmark demonstrates the requested cold-load P95 or peak allocation.
  Given hashing/copying and a 1 GiB retained-byte ceiling, the existing 25 ms budget
  cannot be inferred from the focused correctness suite.

## Disposition

Attempt 0002 contains meaningful nominal-owner, byte-copy, internal digest and
descriptor-hostility improvements. It still violates allocation ordering and
retention policy, admits unsafe portable paths and ambiguous cross-release output
sets, and uses a canonical form incompatible with the existing candidate. These
are P1 blockers. The experiment remains **research-only and not lifecycle-
eligible**. This review makes no approval claim.
