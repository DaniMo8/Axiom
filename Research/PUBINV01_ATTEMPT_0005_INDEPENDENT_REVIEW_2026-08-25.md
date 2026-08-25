# PUBINV01 attempt 0005 independent review — 2026-08-25

## Scope and immutable pins

Independent review of immutable `experiments/candidates/AX-REQ-20260825-PUBINV01/attempts/0005` against `CONTRACT.md` and the attempt-0004 independent review. Candidate and lifecycle files were not edited.

- `IMPLEMENTATION.md`: `6895bbbc66406ca2b2fdc4c561b6685df4ef88059a61bd86e698a5bc28e7ec05`
- `README.md`: `3d862e79e684ab4f5eff1b3027463668b6244ebc47f6471edff79f90667f2308`
- source: `bcddec3ceaf4db35df6ebb11cd9b0fbc26f45c3ecab6f771a268c5a98222935a`
- tests: `4e43bb7fc286f6268c073819ddc1ee3997c6ea647f3782e44fa63def82872c21`

## Reproduced gates

- Focused Node suite: **15/15 pass**.
- `npm run typecheck:experiments`: **pass**.
- `npm run experiments:verify`: **pass** (`89` active benchmarks, `123` test oracles, `69` browser fixtures, `6` rejected candidates, `2` retired evidence records).
- `npm run governance`: **pass** (`1902` contracted exports; production imports approved).

No benchmark was rerun or claimed. Green experimental gates are not approval or lifecycle evidence.

## Corrections independently established

1. **The attempt-0004 terminal-order P1 is corrected for the modeled operations.** Receipts/results/cleared arrays, checked ledger projections and subordinate/session/owner registrations are completed before activation. From inactive-entry activation through terminal status and counter settlement, the reviewed paths use owned scalar/data assignments only. Acquisition commit, cancel, subordinate teardown, abandonment, reader release and reconciliation have no later map insertion, deletion, hashing, result construction or callback. The session registry deliberately retains tombstones, eliminating a post-settlement deletion.
2. **Inactive staging is externally safe in the modeled process.** Receipt owners are registered before they become live. A staged entry is excluded by both receipt queries until its `active` scalar flips. Failpoints after every new registration boundary preserve prior observable authority, and deterministic retry activates only the completed event. Private unreachable owner registrations may remain after a failed pre-tail attempt, but no nominal authority or ledger count escapes.
3. **Composition rollback evidence is prebuilt and occurrence-bound.** A checked monotonic ordinal produces a distinct composition operation ID before reservation. The frozen failure receipt binds the exact ordered four private subordinate identities through a length-framed SHA-256 digest and contains equal frozen before/after ledger projections. Rollback validates the whole reservation before its owned scalar restoration and activates the prebuilt entry afterward.
4. **Acquisition/subordinate binding is improved.** Acquisition IDs are factory/generation/ordinal-bound. Four private subordinate identities derive from the acquisition and produce one reproducible ordered set digest used by acquisition commit and inventory/session settlement. Cancellation now uses the acquisition ID rather than the factory ID.
5. **Failure followed by cancellation remains observable.** Active history is returned in occurrence order, frozen as a new array, and the latest active receipt query returns cancellation without erasing the earlier failure. Exact private-map lookup makes the query nominal for covered owner tokens and rejects wrappers without Proxy traps.
6. **Ledger evidence is internally reproducible.** Settlement and acquisition receipts freeze exact before/after scalar projections and hashes; the new failpoint/retry cases conserve reservation, lease and byte counters in the tested paths.

## Remaining P1 findings

### P1 — receipt occurrence identities are not universally unique

The append-only history can contain repeated acquisition failures with the same `operationId` (`sha256(acquisitionId|failure|acquisition)`). A caller can trigger a pre-tail failpoint, retry, and fail again; each active failure is a distinct occurrence but has the same identity. Generic settlement IDs are also derived from generation, operation, a sometimes-generic identity, and ledger projections rather than a reserved operation ordinal. In particular, subordinate teardown passes the counter-kind string (`manifestOwners`, etc.) as `identity`, not the exact subordinate identity stored in the slot. This weakens audit/replay correlation and does not satisfy a universal unique operation/acquisition/subordinate/factory identity contract.

Every attempted terminal occurrence should reserve a checked factory/generation ordinal before staging, and its receipt should carry both that operation ID and the exact subject identity (acquisition, subordinate, inventory or session). Failure and later retry must necessarily have different operation IDs while retaining the common subject ID.

### P1 — append-only histories and session tombstones have no governed growth ceiling

`stageReceipt` always pushes before a failpoint. Repeated failed retries accumulate inactive entries; acquisition failures also accumulate active entries. `readReceiptHistory` filters/maps the entire private history and allocates a proportional result. The factory session registry retains every settled session tombstone indefinitely. None has a count/byte ceiling, admission check, compaction rule or durable drain protocol. A holder of nominal acquisition/factory authority can therefore grow retained memory without reaching the existing publication row/byte ceilings.

This is both an allocation-authority and denial-of-service gap. Add explicit per-owner and per-factory receipt/tombstone limits checked before allocation, a bounded operation ledger or governed archival/drain owner, and O(1) latest-receipt access. Tests must cover `limit-1`, `limit`, `limit+1`, repeated inactive retry entries, active failure sequences, session creation/settlement churn and deterministic behavior when evidence capacity is exhausted. The currently assigned `terminalReceipts` WeakMap is not used by the public latest query and does not bound history.

## P2 findings and explicit limitations

1. **Activation precedes all settlement scalars.** This is a valid no-throw-tail design under the stated single-threaded JavaScript owned-data assumption, but process termination between assignments is not durable atomicity. The README correctly keeps crash recovery outside the claim.
2. **Successful composition has no composition-commit receipt.** Rollback is occurrence-identified, while success returns only the inventory owner. A complete transaction ledger should define whether the reserved composition operation becomes a success receipt and how it is queried without retaining consumed subordinate authority merely for evidence.
3. **Raw fixture authority remains external.** Descriptor reflection over raw Proxy inputs can execute traps; authentic canonical-byte issuers, registry provenance, durable storage and platform allocation behavior remain prerequisites. The nominal owner APIs themselves retain private-map, getter-zero behavior.
4. **Receipt hash framing is source-private rather than a named canonical contract.** Ledger hash reproduction relies on the fixed insertion order of the current projection. Before adoption, publish/version the exact byte grammar and independently oracle-test every receipt class.

## Readiness for storage/limit testing and benchmark

Attempt 0005 is a sounder base for the next experiment, but it should **not yet enter the exhaustive payload storage/limit matrix unchanged**, because the evidence ledger itself currently has no limits. First add unique occurrence/subject identities and bounded receipt/session evidence retention. Then run one combined hostile matrix covering:

- receipt/tombstone ceilings and retry exhaustion;
- publication row, release, path and aggregate-byte boundaries;
- detached, resizable, shared, subclassed and offset typed-array storage;
- copy/hash failure before admission and every registration/activation boundary;
- exact ledger conservation and receipt order after every reject, cancel, rollback, release and reconcile;
- authentic owner adapters and canonical-byte provenance.

It remains **not benchmark-ready**. Performance work is meaningful only after these authority limits and authentic adapters exist; the integrated benchmark must include admission, exact validation, copy/hash, inventory construction, evidence staging/query costs and settlement.

## Disposition

Attempt 0005 materially closes attempt 0004's post-terminal fallibility and composition rollback-identity defects in the covered in-memory model. It remains experimental and ineligible for approval or lifecycle advancement because receipt occurrences are not universally unique and its append-only histories/session tombstones are unbounded. No approval claim is made.
