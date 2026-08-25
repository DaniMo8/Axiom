# RELSET01 attempt 0004 independent review — 2026-08-25

Status: independent diagnostic review of frozen append-only attempt 0004 against
the governed request, research, contract, attempt-0003 review and attempt README.
Candidate and lifecycle records were not edited. No verification, approval,
publication, adoption or lifecycle advancement is claimed.

## Immutable pins

- request input — `351c3bc24e093cefc5e353d0a3ec0d9bd35141e4db248273300ce19001972a15`
- research — `48a5368bcdf97331a9abdb6923501439ea91f9bdd8bc1bac3560571c39817772`
- contract — `3354987d3cfc49ad13b162324d1b27d288d215c8c175b831affbc1f4f76f049a`
- candidate descriptor — `8d8c433088e0f1d2384e39e3daaf9c180b1002301738890180a1744f7d697232`
- attempt 0003 review — `9d5369439290e9150d404767752300c8f0171968b710648dcc393a486d1e26b7`
- attempt 0004 README — `b540bf09d217a97a4dd5b01e4d05acb091e2d953b65d51f4d450fd92745248a2`
- attempt 0004 source — `b901aadbff87aa61fe201272127d6d5434420ac371c389a96dd99c0067d1feb4`
- attempt 0004 tests — `840563c93002a78a224e660c03fcbf2587d0edf309fbad4a9c98b5fa4b18497e`

## Reproduced checks

- Mandatory catalog verification: **failed before candidate diagnostics** with
  `RangeError: AX-AST-135 evidence is stale: src/assets/asset-package-rights-evidence.ts`.
  This is a pre-existing documented external gate. It was not refreshed or
  bypassed, and this review makes no catalog-clean eligibility claim.
- Focused Node suite: **11/11 passed**, 0 failed, 280.1112 ms.
- `npm run typecheck:experiments`: passed.
- `npm run experiments:verify`: passed with 89 active benchmarks, 123 test
  oracles, 69 browser fixtures, 6 rejected candidates and 2 retired evidence rows.
- `npm run governance`: passed with 1,902 contracted exports and approved
  production imports.

No attempt-0004 benchmark exists and none was run. The initial immutable failed
50.6737 ms P95 diagnostic remains the latest performance evidence.

## Corrections established

Attempt 0004 meaningfully corrects three attempt-0003 findings within its isolated
in-memory model:

1. Ledger projections now include reserved operation count, identity and operation
   registry counts, and configured limits. Tests independently reconstruct the
   published hash framing and compare normal and recovery ledgers with live state.
2. Publication-generation owner bindings capture generation and epoch. Advancement
   consumes the old binding, and the focused stale-owner test proves it cannot
   resolve generation 2.
3. Capacity exhaustion has a stable `EVIDENCE_CAPACITY_EXHAUSTED` code and a frozen
   diagnostic projection which truthfully says recovery requires governed archive
   or replacement-factory authority. The candidate does not delete tombstones.
4. The raw stand-in now distinguishes planned/nonterminal, rolled-back and
   ambiguous outcomes with the corresponding contracted codes.

These are useful corrections, but they do not close the following approval-grade
gaps.

## P1 — ledger hashes bind cardinality, not registry identity or state

The versioned ledger encoder hashes scalar counts and limits only. It does not hash
the identity registry keys, operation IDs, per-identity state and reservation,
operation subject/outcome, recovery mode, or issuer/generation-owner liveness.
Consequently two factories with different acquisition tombstones, operation
receipts or active identity states can publish the same ledger hash whenever their
counts match.

Adding counts corrects the attempt-0003 omission but does not establish a complete,
reproducible authority ledger. A receipt's subject fields identify that operation;
they do not authenticate the rest of the registry represented by its before and
after hashes. Approval-grade evidence needs a canonical registry/state digest, or
an authenticated append-only evidence root plus separately bound live-state root.

## P1 — capacity refusal projection is not bound to the failed attempt

`issueExperimentalCommittedTerminal` throws only a code. The caller must later call
`inspectExperimentalCapacityRefusal`, which creates a snapshot of whatever the
factory state is at inspection time. The projection contains no refusal ID,
attempted acquisition/operation identity, timestamp/sequence, before-ledger hash,
reason dimension, or binding to the specific thrown failure. Concurrent state
change or a later caller can therefore make the separately inspected projection
indistinguishable from the original refusal evidence.

The projection is frozen as an object, but it is not an immutable refusal receipt
issued atomically with admission failure. This matters because permanent exhaustion
is the candidate's declared normal terminal outcome. A governed refusal needs to be
created and retained at the failure boundary, subject-bound, replay-safe and
capacity-accounted without requiring an otherwise unavailable operation slot.

## P1 — permanent exhaustion remains an unresolved lifecycle boundary

Attempt 0004 now describes exhaustion honestly rather than pretending the bounded
maps remain reusable. It still becomes permanently unusable after at most 64
identities or 256 operations, with no archive owner, authenticated rollover,
replacement-factory continuity, durable export, or replay authority across that
replacement. This is an explicit external blocker, not a correction of the
underlying lifecycle requirement.

`EVIDENCE_CAPACITY_EXHAUSTED` and `AXRELSETCAPACITYREFUSAL1` also do not appear in
the frozen CONTRACT failure list or output signature. They are reasonable
experimental discoveries, but adopting them requires contract revision/review;
attempt code and README cannot silently extend the public failure/outcome contract.

## P1 — authentic adapter and independent terminal verification remain absent

The issuer still reflects over caller-supplied records, computes terminal bytes and
their hash itself, and remains live across generation advancement. It does not read
an approved durable editor journal or immutable packaged standalone terminal,
authenticate P-final authority, or sample an external adapter epoch around the
resolution. The resolver trusts the stand-in snapshot and never independently
rehashes authentic retained terminal bytes or verifies externally authoritative
ordering, membership and count facts.

Thus `TERMINAL_HASH_MISMATCH`, authentic `GENERATION_ADVANCED`, durable rollback and
ambiguous-journal semantics remain unimplemented at the real boundary. Editor and
standalone adapters, parity, unsupported-adapter fallback, crash/recovery evidence,
portability/security/license review and PUBINV01 integration are still external P1
blockers.

## Failure and receipt stability

The three raw outcome distinctions are improved, but the contracted stable failure
surface remains incomplete. `TERMINAL_HASH_MISMATCH`, `GENERATION_ADVANCED`,
`EMPTY_SET`, `DUPLICATE_TARGET` and `UNSUPPORTED_ADAPTER` are not demonstrated as
authentic resolver-boundary outcomes. Several malformed journal conditions still
collapse to `INVALID_AUTHORITY`, and empty arrays fail through `LIMIT_EXCEEDED`
rather than the contract's `EMPTY_SET`.

Operation receipts now bind journal lineage, terminal hash, release-set ID,
publication ID and membership digest. They still omit factory ID, adapter identity,
adapter epoch, receipt schema/version, settlement receipt identity, and an
authenticated registry root. Reconciliation settlement continues to return the
original reconciliation record rather than a distinct settlement receipt.

## Boundedness and adversarial coverage

The implementation retains the 256-release/4,096-target preflight, 64 MiB per
target and 256 GiB aggregate metadata bounds, scalar reader surface, frozen copied
rows, bytewise UTF-8 ordering and NFC relative-path policy. Live proportional
metadata is bounded and cleanup reservation prevents a successfully admitted
acquisition from being stranded solely by operation capacity.

Remaining P2 evidence gaps include exact/minus-one/plus-one limit tests, aggregate
overflow and SemVer-component boundaries, canonical membership and terminal golden
vectors, full hostile Unicode path coverage, Proxy/getter trap policy, and the full
registration/pre-activation failpoint matrix for all five terminal stages. Issuer
and generation-owner acquisition/release remain unreceipted and absent from the
ledger hash.

## Performance readiness

Attempt 0004 adds hashing fields and capacity diagnostics but supplies no immutable
benchmark, retained-memory measurement or hostile preflight profile. The unchanged
cold-resolution budget is 10 ms P95 at 256 releases and 4,096 targets, while the
only retained diagnostic is the initial failed 50.6737 ms P95 result. There are no
30 fresh-process attempt-0004 samples, fixture/source/test/harness binding,
median/P95/max, peak-memory evidence, warm indexed-read profile, or authentic I/O
separation. Focused test duration is not performance evidence.

## Disposition

Attempt 0004 is a meaningful internal correction: focused tests, experiment
typechecking, experiment evidence and governance pass; cleanup/capacity counts are
now hash-bound; generation-owner staleness is enforced; and raw outcome codes are
more faithful.

It remains **isolated experimental and not lifecycle-eligible**. The catalog gate
is externally stale; ledger hashes do not authenticate registry contents; capacity
refusals are separately sampled rather than atomically subject-bound; governed
archive/replacement continuity does not exist; authentic editor/standalone adapters
and independent terminal verification are absent; failure semantics and receipts
remain incomplete; and the immutable performance gate still fails. No approval or
transition claim is made.
