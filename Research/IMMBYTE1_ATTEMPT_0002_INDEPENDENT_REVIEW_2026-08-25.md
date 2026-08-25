# IMMBYTE1 attempt 0002 independent review — 2026-08-25

Status: independent review of append-only isolated attempt 0002 against the
contract and initial candidate review. Candidate, prior attempt, lifecycle and
production files were not edited. No approval, verification, publication,
adoption or performance claim is made.

## Pinned files

- research — `f7a077479158e2a2537822031e175ca983b123ff8232564bd5e02c13391fb9e7`
- contract — `7551a7762e811f6162ab9d83ccae3da8f170a5a560f2b7c961d7bd5bf813c7b9`
- candidate descriptor — `41c8310ccdb6e9e5b0e2c00ac2a8e5a0ccac87cc06036883f62663140c60970f`
- attempt README — `83f48542cbd2572d30c858fd1fc5fceeac85b6ca93ea054b5019e842663eccd7`
- attempt source — `0bbcbf887df1d3d6ff131eb74d27a4b21ad3cd155bb2f022bcf5c87ce9fcfb58`
- attempt tests — `4cb8be99cccd2c804c5e4e72c6e8fb433071854613624d987ebbb3954660473d`

## Reproduced checks

- Focused Node suite: **8/8 passed**, 0 failed, 334.8513 ms process duration.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed with 89 active benchmarks, 123 test
  oracles, 69 browser fixtures, 6 rejected candidates and 2 retired evidence rows.
- `npm run governance`: passed with 1,902 contracted exports.

The repository's required catalog verification remains independently known to be
blocked by stale AX-AST-135 evidence; this review did not regenerate or modify
approval-bound catalog evidence.

## Corrections genuinely established

Attempt 0002 preserves the experimental issuer disclaimer while strengthening
nominal lineage. Release, package, source and lease tokens are factory-local
WeakMap identities. A package token from another factory, a forged Proxy and a
consumed pair reject before caller-token reflection; the Proxy test observes zero
traps. Package ID, factory generation, full package length and full package digest
are now bound by the release fixture and checked against the private package copy
before target acquisition.

Target rows carry canonical ordinal, release ID, target ID, path, offset, length,
digest and optional alias group. Ordinals must be dense in supplied order; target
IDs and paths are unique. Spans are sorted privately before overlap validation, so
overlap detection is no longer dependent on caller order. Identical-boundary aliases
require one equal declared group, length and digest. Offset plus length and aggregate
length use checked safe-integer arithmetic, each span must end within the declared
package, and acquisition copies from the exact declared offset. The focused offset
test proves a nonzero subrange copy end to end.

The ledger now distinguishes release authorities, package authorities, package
reservations, sources, leases, authority bytes, retained bytes, copy bytes and
quarantines. Unused nominal inputs have explicit settlement operations. Generation
advancement rejects until every counter is zero, and the test proves advancement
only after both unused inputs settle.

Lease token and registration failpoints occur before `target.leased` and the lease
counter commit. Closing and terminal receipt failpoints occur before their tested
state mutations. A failed last-lease terminal receipt leaves the authentic lease
live and retryable. Copy bytes are charged before copy/failpoint work and removed in
`finally`. Source token/registration and target-digest failures retain the exact
nominal inputs for explicit retry or settlement; privately created target copies are
zeroed. These changes correct the initial candidate's demonstrated negative/stranded
lease and common receipt-ordering defects.

The README accurately states that this is not a native editor adapter, browser Blob
owner, full-payload result, integrated benchmark or approval candidate.

## P1 — nominal issuers remain experimental structural stand-ins

`issueCompleteReleaseSet` accepts a raw `ReleaseSetFixture`; it does not consume an
authentic complete release-set owner. `issueImmutablePackage` accepts a caller
`Uint8Array`; it does not consume an approved immutable package-generation owner.
Both issuers directly read, spread and iterate caller graphs. Exact frozen shapes,
accessor/Proxy/reentrancy hostility, storage generation provenance and an authentic
publication/package index remain absent.

The improvement is valid lineage inside one experimental factory, not provenance
from PUBINV01, a release-set resolver or standalone build authority. The adapter
must continue to be described as a stand-in and cannot be adopted by production or
standalone code.

## P1 — attempt API and receipts no longer satisfy the contracted projection

The contracted source owner exposes `sourceId`, `releaseSetId`, generation,
`targetCount`, logical `byteLength` and closed state. Attempt 0002 omits release-set
ID and logical byte length. Its lease owner omits contracted byte length and digest.
Its settlement receipt omits release-set ID, target count, released handle count and
released package-reservation count, and uses status `closing` instead of the
contracted `closing-leases-outstanding`.

The terminal receipt's `releasedBytes` does not distinguish retained byte release
from package reservation/handle settlement. Explicit `settleRelease` and
`settlePackage` return no immutable receipt binding factory, generation, authority,
prior state, released bytes or resulting ledger. Failed acquisition leaves inputs
live and manually reconcilable, but emits no bounded failure/reconciliation receipt
that proves whether retry or terminal settlement is authorized.

These are contract mismatches rather than presentation details. Either attempt 0003
must restore the contracted fields/statuses and issue exact cancellation/
reconciliation receipts, or an append-only contract amendment must precede further
lifecycle work.

## P1 — terminal zero accounting does not release backing allocations

`settlePackage` calls `state.bytes.fill(0)` but retains the same full-size typed
array in `PackageState`. `makeTerminal` fills every target array with zero but retains
the arrays and target Map in `SourceState`. As long as authentic public tokens remain
reachable, their WeakMap states retain those backing `ArrayBuffer` allocations.

The ledger subtracts `authorityBytes` and `retainedBytes` and receipts report
released bytes even though memory remains allocated and reachable. Zeroization is
not allocation release. At 64 MiB or 1 GiB scale this makes the zero ledger and
`releasedBytes` materially false as resource accounting. Terminal paths must drop
the byte references and clear target containers after any required receipt metadata
is precomputed; tests must use reachability/memory evidence appropriate to the
runtime rather than equating `fill(0)` with release.

## P1 — release-count and complete evidence bounds are not enforced

The contract limits releases to 1..256. Attempt 0002 has no release-count field or
unique release-count validation. Up to 4,096 target rows may each name a distinct
release ID and be accepted. Release IDs are not required to occur in a canonical
release grouping/order beyond target ordinal.

The attempt enforces target count, per-target declared length and aggregate declared
length, but its eight tests contain only the two-target fixture. They do not exercise
4,096 rows, 257 releases, exact 64 MiB acceptance, 64 MiB plus one rejection, exact
1 GiB acceptance, 1 GiB plus one rejection, package-end equality, unsafe package
length, or a resource-qualified full acquisition.

`issueImmutablePackage` privately copies and hashes the entire supplied package
before any release-set match. It has no independent package-size ceiling. A package
may be much larger than the 1 GiB logical target budget, causing unbounded work and
retention before acquisition rejects a length mismatch or the caller reconciles the
authority.

## P1 — native editor and immutable standalone adapters remain missing

There is no editor code in attempt 0002. It therefore proves no already-open root,
beneath-root/no-link traversal, regular-file/opened identity, stat/read/stat,
replacement/in-place mutation, hard-link identity, handle batching, close failure
or quarantine behavior. `ledger.quarantines` is present but never changes.

The standalone source is a defensive copy of caller bytes, not an approved Blob,
package store or immutable package-generation owner. There is no package replacement
operation, retained-generation revocation rule, browser implementation, package
index authority, independently runnable offline build or editor/standalone static-
import separation evidence.

## Commit ordering and remaining failpoint gaps

The named lease and receipt failpoints are correctly placed for the tested paths.
However source publication registers `sourceStates` and then performs three ledger
adds followed by four consumption/subtraction mutations. There are no failpoints or
rollback around that commit sequence. The bounded arithmetic makes ordinary
overflow unlikely for honest state, but the contract requires tested failure
atomicity at registration, reservation and ledger boundaries rather than an
assumption that internal commits cannot fail.

`makeTerminal` stores `source.settled` before zeroing retained bytes and subtracting
three ledger resources. Any unexpected cleanup/accounting failure can therefore
leave an authoritative `settled` receipt with live or miscounted resources. There is
no quarantine transition. `releaseLease` deliberately invokes terminal settlement
before marking the last lease released, which makes the injected terminal failure
retryable; nevertheless the success commit still spans several untested mutations.

Closing receipts are cached. With multiple live leases, releasing one and querying
the parent again returns the original receipt's stale `outstandingLeases` count.
The receipt is stable but no longer describes current state, and it carries no state
revision explaining snapshot semantics.

Package/release issuer allocation failure, private copy failure, digest failure,
WeakMap insertion, each ledger add/subtract, package zeroization, target-container
clear, generation overflow and quarantine recovery have no failpoints. The contract's
cleanup-error accumulation and no-false-settlement rule remain unproved.

## Span, alias, path and storage gaps

Private span sorting plus adjacent interval comparison is sufficient to detect an
ordinary overlap in the sorted interval set, and identical aliases are checked for
equal boundaries/length/hash. Missing evidence includes three-or-more alias groups,
transitive conflicts, non-adjacent hostile permutations, zero-length aliases at
same/different offsets, package gaps/alignment policy and an authentic canonical
package-index binding.

The path grammar now adds a 4,096-byte UTF-8 ceiling and common Windows device-name
checks, but remains an ASCII-only experimental grammar rather than the full
contracted portable grammar. Its trailing-dot/space lookahead can be bypassed by
segments containing punctuation before the suffix, such as `name_.` or
`name.txt `. There is no focused C0/C1, bidi, BOM, surrogate/noncharacter, NFC,
drive/URI, reserved-name extension or exact path-length corpus.

Caller byte copies reject a nonordinary `Uint8Array` prototype and shared backing,
but resizable/growable and detached storage have no explicit policy or tests. Raw
fixture Proxies/accessors, Buffer/subclass inputs, cross-factory source/lease tokens
and nominal method reentrancy remain incomplete.

## Offset copy and defensive ownership

The new lease copy API correctly validates nonnegative safe offset, default or
explicit length, checked end and target bounds. It uses `slice`, returns a private
ordinary typed array, and removes in-flight copy accounting in `finally` for the
injected pre-copy failure. The representative `beta.slice(2, 6)` oracle confirms the
requested offset is not accidentally applied twice or ignored.

It does not rehash the returned slice, which is acceptable only because the retained
target copy was hash-bound at acquisition and cannot be mutated through public APIs.
The retained-state release defect above must be fixed before that immutability and
lifetime claim is complete.

## Performance and integration disposition

There is no benchmark harness or receipt. No measured sample binds runtime, OS, CPU,
source/test hashes, warmups, raw samples, peak descriptor/heap/external/RSS,
cancellation latency or event-loop impact. No payload throughput matrix, exact
64 MiB success, resource-qualified exact 1 GiB success, native editor acquisition,
browser package acquisition, PUBINV01/AGGEVID1 integration or unchanged 25 ms gate
has run.

The focused suite's process duration is test-runner evidence only and cannot support
a performance conclusion. Attempt 0002 is not performance-ready.

## Disposition

Attempt 0002 materially corrects the initial experiment's subordinate replay,
package-lineage, supplied-order overlap, lease pre-registration, common receipt
failpoint, copy-offset and zero-ledger generation mechanics. All eight focused tests
and requested repository gates reproduce.

It remains blocked by structural stand-in provenance, contracted API/receipt
mismatches, false byte-release accounting through retained zero-filled allocations,
missing 256-release/full-bound evidence, incomplete commit/quarantine failpoints and
the explicitly absent native editor/approved standalone adapters and integrated
performance gate. These are P1 verification blockers. Attempt 0002 must remain
**isolated experimental and not lifecycle-eligible**. No approval claim is made.
