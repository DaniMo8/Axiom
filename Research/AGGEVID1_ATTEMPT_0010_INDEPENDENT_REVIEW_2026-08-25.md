# AGGEVID1 attempt 0010 independent review — 2026-08-25

Status: independent review of stable experiment files. The experiment was not
edited. No approval, publication, adoption or lifecycle advancement is claimed.

## Pinned files

- `aggregate-evidence-worker-broker-v10.ts`:
  `e63d1d435df641765ab1dc5b1b67455ab344bbd85640c73614a02e45499fc17c`
- `aggregate-evidence-worker-broker-v10.test.ts`:
  `46f622b954d9061412a15ee6bab8583902007244ed0e9e82c8274616ca7a4507`
- `worker.mjs`:
  `96b0bdcd007eebb3dc2a4e080ebc36658262bfe9294c22ca211e5dadb8f3e2ec`
- `benchmark.mjs`:
  `a200d7237a8eeda2e4f70fd0cd41a6f41177f74af0d69f54e4dc8c2dec291bb9`
- `benchmark-results.json`:
  `fe256fdafa4a877eba1b8ae6c54b5ca66903a7d68b010d4daaa7df92abf34efc`
- `README.md`:
  `3d80b24bb09e1912c935980cfe78684861387cae55b6ceed94cd917d7e4b214e`
- `evidence.json`:
  `86f8364a85c525cd2baa4c09c074bc5516987227c690768750dcba450afb36ae`

## Reproduced focused gates

- Focused suite: **5/5 passed**, 0 failed, 685.2772 ms reported duration.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed (`active-benchmark: 89`,
  `test-oracle: 123`, `browser-fixture: 69`, `rejected-candidate: 6`,
  `retired-evidence: 2`).
- `npm run governance`: passed (`1902` contracted exports; production imports
  approved).

The benchmark was inspected rather than executed because its script overwrites
the checked-in `benchmark-results.json`. Re-running it would modify the stable
experiment and violate the review instruction. A governed benchmark runner should
emit append-only external evidence rather than rewrite the attempt directory.

## Useful behavior confirmed

- Root/release/reference arrays and records are descriptor-scanned as exact frozen
  ordinary containers. The focused root getter is not invoked.
- Caller byte views are copied on the host and never transferred. The caller-
  mutation test demonstrates snapshot isolation after the synchronous preflight.
- Releases are deterministically partitioned by original index. Host validation
  compares returned row order and metadata to the partition snapshot; merge sorts
  by ordinal contract ID, recomputes row/unique counts, checks cross-partition path
  conflicts and hashes the final canonical aggregate.
- Honest workers in zero/one/two modes reproduce one small v7 projection and digest.
  Reversed two-worker completion does not alter output.
- Result owner state retains metadata rows only. No source/evidence bytes appear in
  the owner projection.
- `destroy()` is labelled teardown, is idempotent in the tested idle case and no
  Cancel API is exposed. The explicit `cancellation:"unsupported"` avoids a fake
  cancellation claim.

These are useful experiment properties, but the real trust boundary is not yet
safe.

## P1 — proportional byte copying precedes complete preflight

`snapshotInput` copies P-final and P-template bytes, then every output, then
evidence bytes while incrementally checking the aggregate ledger. It does not
first validate all scalar identities, paths, hash forms, release ordering,
collisions, evidence canonical lengths or the complete aggregate byte total.
`snapshotReference` casts path/hash without validating either and copies the full
payload immediately.

A hostile later row can therefore cause nearly 1 GiB of host copying before a
basic invalid path/hash/order/evidence or aggregate-overflow rejection. Structured
clone then creates another worker copy. This violates reject-before-proportional-
allocation. Perform a complete descriptor/metadata/typed-view/length/count and
safe aggregate arithmetic pass before the first byte slice or `postMessage`.

## P1 — the host does not independently establish verified semantics

The README describes worker rows as untrusted, but host acceptance compares them
only with metadata copied from the unvalidated caller snapshot. The host does not
validate portable paths, exact claimed hashes against copied bytes, evidence
canonical bytes/digest, release ID/contract ordering before dispatch, or the full
v7 semantic matrix. A malicious/defective worker can simply echo the expected
metadata without hashing or validating any bytes. `validateRows` and the final
merge will then mint a nominal aggregate owner for invalid input.

The final aggregate digest authenticates the echoed metadata, not proof that bytes
were checked. Worker computation cannot be authority by message assertion.
Smallest safe designs are either:

1. host-preverify every immutable metadata/byte obligation and use workers only as
   an optimization whose result is independently checked; or
2. have the host recompute complete verification from an authenticated compact
   proof sufficient to establish every v7 invariant—which currently does not
   exist.

At minimum, inject a hostile worker that returns exact expected rows without
verification and prove the host rejects it. The current implementation will not.

## P1 — worker session and failure lifecycle are not authority-grade

Messages bind only predictable operation counter, constant generation `1` and
partition index. There is no protocol version, pool/session nonce, worker-image
attestation, partition input digest, sequence, result byte ceiling or accepted-
result tombstone. Wrong messages are ignored, but a stale or compromised dedicated
worker able to predict the next counter can forge the current response.

Startup has no timeout: a worker that neither sends `ready` nor errors hangs broker
creation indefinitely. Operation listeners do not handle worker `exit`; termination
or exit without an error can leave the request pending until the ten-second timer.
After cleanup there is no persistent worker error listener, so a later `error`
event may be process-fatal. Dead workers are retained without restart or explicit
unavailable settlement.

Destroy-during-operation, timeout/late result, duplicate result, wrong nonce/
operation/generation/partition, crash and startup failure are untested. These are
explicit non-claims, but remain P1 blockers for any worker authority.

## Partition, merge and validation details

For an honest worker, each partition's returned array length/order and every
metadata field are compared to the expected partition; final row count must equal
snapshot releases. Cross-partition conflicts and canonical merge order are
rechecked. This closes ordinary completion-order nondeterminism.

However, membership is not bound by an input digest or immutable partition owner,
and host validation uses enumerable `Object.keys` plus direct reads rather than a
general hostile descriptor boundary. Structured clone normally yields ordinary
data objects, but this is not a substitute for session authenticity. The worker
also accepts excess envelope fields and an unbounded caller-provided `delayMs`
from its private host protocol.

No worker result or partition byte/count ceiling is checked before clone/result
allocation. Exact rows are small in the intended protocol, but an untrusted worker
can send an oversized result that reaches host allocation before rejection.

## Parity-test support and omissions

The parity test covers one three-release/five-row valid fixture in 0/1/2 modes and
reverse completion. It compares complete rows to v7 for that fixture. It does not
run the directed attempt-0009 accepted/rejected corpus through worker modes, inject
malformed worker results, test collision/limit failures across partitions, or prove
independent host rejection of a lying worker.

Consequently `canonicalDigestParity:true` is supported only for the small honest-
worker fixture and benchmark fixture, not for the v3/v7 hostile and limit matrix.

## Benchmark evidence audit

The harness uses 64 releases with four outputs each—256 output rows—not the
contracted 256 releases/4,096 total rows. It uses approximately 8 KiB payloads and
3,205,184 copied input bytes. Thirty samples per mode run in one process with one
prewarmed broker, so the full operation measurement is warm. Startup is reported
separately. The README is honest that it is not a cold-load result.

Therefore none of its timings can pass the unchanged contracted full-load tier.
They are diagnostic only. The checked evidence appropriately says worker modes
fail, but even a small-tier warm pass would not satisfy the contract.

The corrected broker receipt now exposes `hostValidationMs`, and the refreshed
benchmark harness records `hostValidationP95Ms`. The checked results and summary
evidence agree on the refreshed warm P95 and startup values; the earlier review's
claim that this field was absent was caused by a concurrent edit and is withdrawn.
Remaining evidence-governance limitations are:

- The JSON files do not contain source, worker, harness and fixture hashes or an
  append-only run receipt that cryptographically binds the reported values to
  this exact pinned file set.
- The harness overwrites the checked result file and timestamp rather than writing
  an append-only attempt/run artifact.
- Endpoint memory after 30 retained receipt/owner samples is not per-operation or
  peak memory. Structured-clone duplication and worker heap peaks are not measured.

The refreshed files are internally consistent, and their qualitative conclusion—
worker modes do not meet the unchanged budget—is conservative. They still do not
prove the contracted cold/full-size gate, and the mutable, unbound run artifact is
not sufficient lifecycle evidence.

## Remaining P2/research gaps

- Host preflight and worker result exact-shape matrices cover only root getter and
  ordinary valid results, not every nested field, storage class, aggregate limit,
  allocation failpoint or Proxy trap.
- Busy rejects concurrent verification, but no bounded queue/receipt semantics are
  defined.
- No progress contract, partition ledger, peak memory, copied/clone byte accounting
  per worker, or owner release/destroy operation exists.
- Zero-worker mode performs host snapshot copies and then v7 copies again, adding
  avoidable duplicate work.
- Authentic publication inventory, immutable byte leases, platform hashing and
  Project-lock snapshot authority remain absent.

## Disposition

Attempt 0010 demonstrates that warm worker execution can preserve one honest v7
projection and reduce measured main-thread spans. It does not yet implement an
untrusted-worker authority: preflight allocation ordering, independent host proof,
session/lifecycle fencing and benchmark provenance contain P1 defects. The
experiment remains **research-only and not lifecycle-eligible**. No approval claim
is made.
