# AGGEVID1 attempt 0011 programmer decision — 2026-08-25

Status: design discussion only. No implementation, approval, publication, adoption,
or lifecycle transition is claimed.

## Decision

Choose **C: abandon worker verification for this authority and optimize the host
verifier**. Keep any future worker path outside the authority boundary as an
optional diagnostic/A-B experiment until it both beats the complete cold budget
and is backed by a separately approved worker-session authority.

Attempt 0007 measured the full 256-release/4,096-row host path at 57.491 ms P95 in
30 fresh processes, while the governed candidate benchmark records 16.6257 ms for
the contracted metric. Attempt 0010's smaller warm 64-release/256-row fixture
measured 20.6262 ms with zero workers, 25.0567 ms with one, and 34.9193 ms with two;
worker startup was 64.1227/115.3787 ms. On the evidence available, structured
clone, dispatch, duplicated validation and merge make workers slower, not a route
to the unchanged 25 ms full-operation budget.

## Alternatives

### A — host independently re-verifies all v7 semantics

Authority can be correct if the host performs complete preflight before copying,
then independently verifies every byte/hash/canonical/evidence/path/collision and
Project-binding obligation before minting the owner. Worker output may be compared
for diagnostics but cannot remove host work. This is effectively C plus clone,
dispatch, worker compute, result validation and merge overhead. It is the smallest
safe fallback if workers must remain observable, but should not be the selected
performance architecture.

### B — authenticated worker-image/session authority

This can make a worker result authoritative only through a new nominal platform
owner: exact opened worker artifact/image identity, approved code hash and protocol,
private session nonce, exact input digest and partition membership, bounded result,
one terminal consume, replay tombstone, timeout/crash/late-message settlement and
verified output digest. Browser/Node `Worker` construction plus message fields does
not establish those facts.

The existing Windows authenticated native-worker research proposes explicit
handle inheritance, retained image/root handles and kill-on-close process ownership,
but it is unapproved, Windows-specific research and carries its own cold-launch
cost. Selecting B would create a separate platform capability request and portability
fallback; it must not be smuggled into AGGEVID1. It also cannot presently establish
the unchanged cross-platform 25 ms cold budget.

## Minimal authority-correct 0011 contract

Candidate: `createAggregateEvidenceReleaseOwnerV8` (isolated experiment name only).

Input is one complete nominal batch authority, not a caller-selected subset. Before
any proportional allocation it descriptor-scans exact frozen dense containers and
ordinary records, validates all counts/lengths/storage classes, performs checked
aggregate byte arithmetic, validates scalar grammar/order/uniqueness/portable paths,
and establishes Project/release/source fences. No getter, iterator, species method,
Proxy callback or caller hashing adapter is invoked.

After preflight, one host-owned pass copies each byte span at most once while
incrementally verifying exact hashes and canonical evidence. It builds rows into
preallocated private arrays and private O(N) buckets, rejects semantic output-path
conflicts, deduplicates only contract-permitted identical shared outputs, and derives
the exact aggregate digest. The public projection retains frozen scalar metadata and
digests only; it exposes no mutable bytes, fixtures, maps or construction tokens.

Consumption is failure-atomic: input authority remains live until every fallible
validation, copy, hash, allocation and registry insertion succeeds. The inactive
output owner and complete projection are registered before the terminal consume/
activate tail. The terminal tail contains only proven no-throw private scalar state
flips. Failure returns no owner and permits explicit caller retry against the same
unchanged input; success consumes exactly once. There is no automatic retry.

Limits remain exact: at most 256 releases, 4,096 aggregate output rows, 64 MiB per
file, and checked aggregate retained/copied-byte ceilings from the governing
contract. Reject count and byte overflow before copying. Cancellation remains
explicitly unsupported unless a separate approved scheduler contract supplies a
real phase machine and terminal receipt.

## Required gates

- Run the complete attempt-0009 directed accept/reject differential corpus, every
  nested getter/accessor field at count zero, detached/SAB/subclassed views, Unicode
  and path grammar, semantic collisions, digest/canonical mismatch and Project fence
  permutations.
- Add allocation failpoints before and after every preallocated structure and prove
  no input consumption or inactive-owner escape.
- Prove one-copy byte accounting, zero retained source/evidence bytes, defensive
  O(1) queries and deterministic output under release/resource permutations.
- Benchmark the complete operation in at least 30 fresh processes at exactly 256
  releases and 4,096 aggregate rows. Report parse/preflight, copy/hash, index/digest,
  activation, full P50/P95/P99/max, peak RSS/heap/array-buffer bytes and exact hashes
  of source, fixture and harness. The unchanged full-operation P95 is 25 ms; do not
  exclude prerequisite verification or relabel a warm/smaller tier as the gate.
- Compare against both the current governed 16.6257 ms result and the stable prior
  host implementation. Any baseline update requires separate governance.

## Can workers satisfy 25 ms without new native/platform authority?

They may eventually accelerate a non-authoritative computation on a particular
runtime, but they cannot safely replace host proof under the present approved
boundaries. If the host independently verifies, duplicated work makes the current
measurements unfavorable. If the host trusts the result, worker identity/session/
input/output binding becomes new authority and requires an approved platform
capability. Therefore no current evidence supports workers satisfying the unchanged
25 ms authority gate without either redundant host verification or an unapproved
native/platform boundary. The honest next optimization target is the single-pass
host verifier, not the worker broker.
