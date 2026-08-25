# PUBINV dependency contract adjudication — 2026-08-25

Status: recovery-safe proposal; no lifecycle or approval authority

This adjudication compares RELSET01 and IMMBYTE1 attempts 0004 with their
governed requests, research, contracts, and independent reviews. The mandatory
catalog gate remains blocked by the recorded AX-AST-135 formatter incident.
Accordingly these are normative amendments proposed for later governed contract
publication, not edits to a contract, candidate, catalog, or Project lock.

## Shared rule

An owner receipt is evidence only when its canonical hash binds the complete
bounded state needed to reproduce the transition. Counts, caller-supplied labels,
or separately sampled diagnostics cannot stand in for identities, states,
generations, byte ownership, or the rejected operation. Every refusal and
terminal outcome has one stable code, one exact subject, one before state, one
after state, and an explicit retry classification.

## RELSET01 amendment proposal

1. Replace count-only ledger projections with a canonical, ordinal projection of
   every admitted identity and operation cell: identity kind and stable ID,
   issuance generation/epoch, active/settled/tombstoned state, reserved cleanup
   slots, terminal subject hash, and reconciliation status. Bind configured
   ceilings and the next monotonic occurrence to the same ledger hash.
2. A capacity refusal is an operation in its own right. Pre-admit a bounded
   refusal cell before inspecting mutable authority and bind request occurrence,
   exact subject, sampled generation/epoch, before/after ledger hashes, refusal
   code, and retry class. A diagnostic sampled after rejection is not a receipt.
3. Contract `EVIDENCE_CAPACITY_EXHAUSTED` as terminal for that factory and
   non-retryable on that factory. It may recommend creating a replacement factory
   but must not imply continuity. Archive/rollover is a separate governed
   capability that verifies the complete terminal ledger, produces an immutable
   archive receipt, and creates a successor bound to predecessor hash and final
   occurrence. Until that capability exists, continuity is explicitly absent.
4. Enumerate stable outcomes at minimum: committed, cancelled-before-terminal,
   rolled-back, terminal-ambiguous, stale-generation-owner,
   duplicate-occurrence, evidence-capacity-exhausted, and authentic-authority-
   unavailable. Each outcome specifies whether reconciliation or retry is legal.
5. Authentic aggregate-journal issuance and independent terminal-record/hash
   verification remain mandatory adapters. Raw structural issuers can test the
   state machine but can never satisfy integration or approval evidence.

## IMMBYTE1 amendment proposal

1. Use one contract identity and factory format throughout the public surface;
   candidate-local `Attempt3`, `v3`, structural issuer, and zero-handle fields
   must not masquerade as contracted authority. Every lease/settlement receipt
   binds factory ID, immutable package generation, release/target ID, source span,
   byte length/hash, occurrence, before/after owner state, and backing-release
   result.
2. Replace the diagnostic ring with a bounded reconciliation authority. Cells are
   pre-admitted, immutable after scalar activation, queryable by exact occurrence,
   and distinguish active lease, committed release, retryable precommit failure,
   quarantine-required cleanup, recovered cleanup, and terminal ambiguity.
   Eviction is forbidden while a cell can affect ownership or recovery.
3. Quarantine is either real or absent. A counter with no retained resource,
   platform cleanup operation, recovery handle, or receipt must report
   `quarantine-unavailable`; it cannot claim quarantined or recovered state.
   Native cleanup must be injected behind a governed adapter with failpoints
   before/after close, unlink, quarantine move, durability, and receipt commit.
4. Arithmetic boundary tests remain preflight evidence only. Physical acceptance
   requires owned copy/hash/settlement at 64 MiB and a separately resource-
   qualified 1 GiB run with peak/high-water memory and cleanup evidence. The +1
   cases must reject before copying. Repeated views do not prove a 1 GiB accepted
   owner.
5. Approval additionally requires an authentic beneath-root opened-object or
   immutable package-generation adapter, path substitution/race tests, dependency
   and license review, native/browser fallback behavior, and integrated
   PUBINV01/AGGEVID1 evidence at the unchanged 25 ms P95 budget.

## Sequencing

After lawful catalog recovery: publish reviewed contract amendments; create new
append-only candidates; independently verify hostile and boundary suites; add
authentic adapters; run isolated then integrated benchmarks; only then consider
experimental/verified transitions. Approval never retries or mutates the blocked
Project automatically; adoption remains a separate revision-fenced creator
operation.
