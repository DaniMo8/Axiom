# IMMBYTE1 attempt 0004 independent review — 2026-08-25

Status: independent review of frozen isolated attempt 0004. Candidate, prior
attempts, lifecycle and production files were not edited. No approval,
verification, publication, adoption or performance claim is made.

## Pinned inputs

- governed request input — `80e037c1c299d3fc57edeb3e9b05b9dd17128c3fe92f5006c2d6ca54e8ef4193`
- research — `f7a077479158e2a2537822031e175ca983b123ff8232564bd5e02c13391fb9e7`
- contract — `7551a7762e811f6162ab9d83ccae3da8f170a5a560f2b7c961d7bd5bf813c7b9`
- candidate descriptor — `41c8310ccdb6e9e5b0e2c00ac2a8e5a0ccac87cc06036883f62663140c60970f`
- attempt README — `0b05db441412f0abd1078bf00334089f6434bcdcac16efff0662195219c930c1`
- attempt source — `da704b33d4c6e38f517d9207f77d3e0810a1a6d6f864bf25ca5bb611b075499b`
- attempt tests — `c9b916481b4a3cc471a50e1e255a4afaa8ce2be247610f6f14f4ccedb483fd1b`

## Mandatory gate disposition

The first required command, `npm run catalog:validated:verify`, failed before
candidate execution because `AX-AST-135` evidence is stale at
`src/assets/asset-package-rights-evidence.ts`. The repository runbook classifies
this as a governance/recovery problem and explicitly requires work to stop rather
than regenerating the catalog as setup. Consequently this review did not run the
focused suite, `typecheck:experiments`, `experiments:verify`, or `governance` after
that failure. Those gates are **not reproduced** by this review. This result must
not be combined with another run to imply one clean governed gate sequence.

## Attempt 0003 correction

The documented attempt-0003 format correction is acknowledged. Its current source
and test hashes are respectively
`ef6a850b0b82dc0090fabcac330edb16d4a5b082fedb5ed0eb61e469d8c9c773`
and `773b71cf3232ef3dc6bbb709e97cff597a102d01e1b923488585ab27c6634389`.
They differ from attempt 0004, so the correction record's statement that the files
were replaced with formatted attempt-0004 bytes is not, by itself, a current exact-
byte equality claim. The correction also expressly requires rehashing and rerunning
all gates before reliance; the catalog hard stop prevents establishing that here.

## Static findings on frozen attempt 0004

Attempt 0004 materially addresses several attempt-0002 findings. The source owner,
lease and settlement projections now expose release-set identity, logical byte
length, target count, target digest and the contracted closing status. Package and
target backing references are dropped at terminal settlement rather than merely
zero-filled. Diagnostic failure receipts are bounded to 64. Metadata preflight
enforces 256 distinct releases, 4,096 targets, 64 MiB per target, 1 GiB aggregate,
checked span ends and package bounds before package issuance/copying. Tests name the
exact count/size arithmetic edges and pre-commit failpoints. These are static code
observations only because the executable gates could not lawfully proceed.

### P1 — physical platform backing remains absent

The public-looking issuers still accept structural fixtures and caller-owned
`Uint8Array` bytes. There is no approved native beneath-root editor authority,
already-open file handle, no-follow traversal, regular-file/stat-read-stat fence,
replacement/in-place mutation corpus, restrictive Windows share policy, handle
batching, or close-error implementation. The package path is a private JavaScript
copy rather than an approved immutable Blob/package-generation owner. Browser,
offline standalone, package-replacement and editor/standalone import-separation
evidence remain absent. The README accurately admits these blockers.

### P1 — atomicity is simulated only before commits

The newly named acquisition failpoints all fire before the ledger/state commit
sequence. After them, acquisition performs three ledger increments, registers the
source, consumes both authorities, drops package bytes and performs three ledger
decrements without rollback or quarantine. Likewise terminal settlement clears
target backing and performs several decrements as one unguarded sequence. The local
ledger helpers normally make these mutations predictable, but this is not evidence
for authentic handle close, mapping release, package reservation release, partial
platform failure, cleanup-error accumulation or recovery. `quarantines` exists as
a counter, but no code changes it and no recovery operation exists. Thus exact
platform atomicity, quarantine and recovery required by the contract remain P1.

### P1 — bounded receipts are incomplete at the failure boundary

The in-memory failure history is correctly capped at 64 scalar records. It is an
inspection diagnostic, not a returned immutable cancellation/reconciliation
receipt binding authority identities, source identity, generation, ledger delta,
cleanup/quarantine resources and retry/settle authority. `recordFailure` can record
`quarantined`, but all current callers use `retry`. Release-lease returns no receipt.
Closing receipts are newly created snapshots rather than a revisioned lifecycle
record. Contract-grade bounded receipts for authentic platform failures and exact
recovery authority are therefore still missing.

### P1 — boundary tests establish arithmetic, not accepted physical payloads

The metadata tests cover exact 256/257 release, 4,096/4,097 target, 64 MiB/+1 and
1 GiB/+1 arithmetic without allocating the declared bytes. That is valuable
preflight evidence, but it does not establish exact 64 MiB accepted copying or a
resource-qualified exact 1 GiB acquisition. The aggregate fixture uses synthetic
zero digests and metadata issuance only. Package-end equality, full-size digesting,
allocation failure, peak heap/external/RSS, descriptor peak and cancellation
latency remain unproved.

### P1 — contract/API drift remains

The exported factory is still named `createImmutablePublicationByteAttempt3Factory`
inside attempt 0004, and identity serialization is tagged `AX_IMMBYTE1/v3`. More
substantively, acquisition does not consume either contracted approved platform
authority. Receipt counts always report zero handles because handles do not exist.
The contract requires release-set and platform-owner semantics plus authentic
settlement; matching projection field names does not resolve that semantic drift.
The original request's bare-array signature was refined by the contract to a
nominal lease owner, but lifecycle evidence has not yet bound that refinement.

### P1 — native package, quarantine, recovery and performance gates block promotion

There is no native package dependency or separately reviewed platform adapter,
license/security evidence for one, platform resource quarantine/recovery, integrated
PUBINV01/AGGEVID1 composition, benchmark harness, raw samples, environment binding,
cold/warm phase matrix, exact full-payload run or combined 25 ms P95 result. No
performance conclusion can be drawn from a focused unit-test duration. These are
explicit contract and README exclusions and remain promotion blockers.

## Disposition

Attempt 0004 is a useful structural experiment that statically repairs the most
visible attempt-0002 projection, backing-reference, diagnostic-bound and arithmetic-
preflight defects. It does not supply the requested physical editor/standalone byte
authority, platform failure atomicity, quarantine/recovery, accepted full-boundary
resource evidence, integrated composition or blocking performance proof. In
addition, the mandatory catalog gate currently prevents a valid reproduced review
sequence. Attempt 0004 must remain **isolated experimental and not lifecycle-
eligible**.
