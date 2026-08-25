# R1 native Project schema enumeration worker progress and cancellation — 2026-08-25

Status: narrow research milestone and executable acceptance contract. It is not an implementation, capability request, approval, Project authority, performance baseline, or permission to import experiment code into production.

## Decision and scope

The next R1 milestone is a worker broker for **pure native Project-v2 schema enumeration**. It consumes one exact immutable Project/Domain reservation and one exact adopted schema-adapter registry, enumerates typed resources, references and blob uses outside the UI thread, and returns an immutable candidate owner. It does not mutate Game, Scene, Asset or Data, publish a Project head, write a checkpoint, save `.axiom2`, adopt a capability, repair a reference, start Play, or build a game.

Repository precedents to compose after governance verification are:

- AX-WRK-001–017: bounded continuations, byte ledgers, ordered settlement, authentic cancellation tombstones, zero-worker fallback, transfer ownership and stale/duplicate response rejection;
- AX-PRJ-013/016 and the Project session/checkpoint family: writer fencing and publication-last durable heads;
- AX-PRJ-136/137 and AX-PRJ-140/141: stable typed IDs and the downstream reference-closure oracle;
- the proposed schema-owned enumeration and typed closure-owner contracts in `PROJECT_V2_SCHEMA_OWNED_CLOSURE_ENUMERATOR_AUDIT_2026-08-25.md` and `TYPED_PROJECT_V2_CLOSURE_OWNER_CONTRACT_2026-08-25.md`;
- the Activity contract: immutable producer generations, explicit cancel-requested/unknown states, quiet progress and command references rather than callbacks.

The current catalog verification incident must be resolved lawfully before any checked-in approval claim is reused. This document specifies behavior only.

## Authority and operation model

`beginSchemaEnumeration` receives an authentic reservation containing:

- operation and Project IDs;
- expected Project revision and writer epoch;
- exact four Domain owner identities, revisions and index digests;
- exact blob generation/set digest;
- exact adopted registry identity, revision and artifact/evidence digest;
- bounded canonical document-section leases or owned byte copies;
- aggregate declared document/input-byte/output ceilings; and
- cancellation authority.

The reservation freezes mutation composition but does not transfer authored authority to the worker. The broker owns a new operation generation and worker nonce. A worker receives only bounded canonical bytes and declarative adapter identifiers; it never receives mutable stores, UI objects, file handles, writer tokens, callbacks, arbitrary Project JavaScript graphs or authority to publish.

The terminal candidate contains canonical compact indexes, findings, counts and one enumeration digest bound to every input identity/revision. The host validates the complete result before issuing a nominal enumeration owner. A later Project composition/command must recheck every fence and consume that owner explicitly. Enumeration success alone cannot make the Project clean or commit an edit.

## Checkpoint and fencing rules

1. Capture the Project revision, four Domain revisions/digests, blob generation/digest, registry revision/digest and writer epoch before dispatch.
2. Do not renew or acquire writer ownership inside the worker. A read-only Open may enumerate without a writer, but the result is explicitly read-only and cannot authorize mutation.
3. Recheck all captured authorities after worker result validation and immediately before candidate-owner publication. Any change makes the result stale and destroys it.
4. Project checkpoint/head publication is outside this milestone. If a later command consumes the enumeration owner, its transaction performs its own preview, fence checks, journal, checkpoint and head publication.
5. Cancelling enumeration releases its reservation and staging only. It never cancels, rolls back or labels a Project checkpoint cancelled.
6. A Project head may advance while enumeration runs; the late result is rejected by exact revision, not patched or rebound to the newer Project.
7. Closing Activity or navigating between Game, Scene, Asset and Data never cancels the operation.

## Worker, memory and transfer ownership

Use zero to two trusted workers with byte-identical zero-worker fallback. Split work at deterministic document boundaries and publish final results in canonical domain/document order, never completion order. Each message binds protocol version, pool nonce, operation ID, operation generation, chunk sequence, input digest and exact expected output ceiling.

Before transfer, the scheduler must either retain an immutable content-addressed source lease or create the bounded worker-owned copy required for deterministic fallback. Detaching a transferred buffer must never detach the only copy of authored bytes. A crashed/timed-out worker restarts only from scheduler-owned exact input, not from a partially mutated view.

Do not structured-clone millions of JavaScript objects. Transfer bounded canonical byte sections and return compact typed columns/string tables plus canonical finding records. Validate aggregate counts and safe arithmetic before allocation. Intern typed IDs, document IDs and field paths; sort compact tuples; hash output incrementally. Every input, result, fallback copy, timer and reservation appears in a byte/owner ledger and releases exactly once on success, failure, cancellation, timeout, stale result or destroy.

Provisional inherited ceilings remain research values: 128 queued jobs, 64 MiB worker-pool in-flight bytes, abort checks at least once per document and every 4,096 emitted references/blob uses, cancellation acknowledgement P95 no more than 50 ms and maximum 100 ms, main-thread stall P95 no more than 16.67 ms and maximum 50 ms. A Project larger than a worker message ceiling must use bounded chunks; the ceiling is not permission to reject an otherwise supported Project without a contracted aggregate policy.

## Progress contract

Activity shows one Tasks row with these ordered stages:

1. **Preparing Project check** — authentic reservation and bounded input inventory.
2. **Checking schemas** — registry and document schema/version matching.
3. **Checking Game content**.
4. **Checking Scene content**.
5. **Checking Asset content**.
6. **Checking Data content**.
7. **Checking IDs and links** — merge, collision and direction checks.
8. **Checking Project files** — blob-use reconciliation.
9. **Finishing Project check** — canonical sort, digest and host validation.
10. **Project check ready** — candidate owner available to the originating preview only.

Show `completed documents / fixed total documents` where the reservation provides the exact total. Within merge and blob stages show exact processed/emitted counts only when their denominator is known. Do not combine phases into a synthetic percentage, estimate remaining time, expose worker/chunk/hash vocabulary, or show 100% before host validation and fence recheck. Stage and counts are monotonic. Bursts are coalesced; background ticks do not move focus, scroll, switch tabs or enter a live region.

Problems receives durable schema findings only after a complete validated enumeration. A worker crash, timeout, stale result or verifier failure is an operation Problem when it blocks the originating action, with plain copy and **Try Project check again** or **Refresh review** as appropriate. Cancellation by the creator is History/Tasks information, not an error Problem.

## Cancellation and unknown outcome

The enabled action is **Cancel Project check** while input reservation, schema matching, enumeration, merge, blob reconciliation or final sorting is still cancellable. Confirmation is unnecessary because the operation is non-mutating. Activation changes only the command state to **Cancellation requested**; the UI must not claim cancellation until the broker publishes its tombstone.

While acknowledgement is pending, copy is: **“Cancelling Project check… Your Project has not been changed.”** Terminal copy is: **“Project check cancelled. Your Project was not changed.”** A second Cancel is absent. Cancellation destroys partial results, rejects late worker messages, releases the reservation and returns no usable owner. If the result already became a validated candidate, cancellation loses the race and the truthful terminal state is ready; this still does not mean any Project command was committed.

The pure worker operation has no irreversible external publication, so worker crash, timeout or host restart before candidate publication is **failed/interrupted**, not outcome unknown. `unknown` is permitted only if the host cannot determine whether it issued the nominal candidate owner to another live coordinator. Copy: **“Axiom cannot confirm whether this Project check was accepted. Check its status before starting another.”** Primary action: **Check status**. The broker reconciles operation ID/generation against its candidate-owner ledger. It never infers success from a worker message or retries automatically.

If a later Project transaction crosses its head-publication boundary, that transaction owns a separate unknown outcome. Activity must not collapse transaction reconciliation into the enumeration task or imply that cancelling the check can undo a committed Project revision.

## Agent command and receipts

UI and agents use the same validated command boundary and receive the same state projection. There are no worker callbacks exposed to an agent.

The immutable start receipt binds operation ID/generation, Project ID/revision, four Domain revisions/digests, blob generation/digest, registry identity/revision/digest, input bytes/document counts, worker/fallback policy, cancellation availability and request digest. Progress records bind monotonically increasing sequence, stage and exact counts but are not receipts of Project mutation.

Terminal receipt kinds are:

- `ready`: result digest/counts/findings, exact input bindings, host-validation result and candidate-owner identity;
- `cancelled`: cancellation request sequence, acknowledgement boundary, released byte/owner totals and explicit `projectPublished:false`;
- `failed`: stable reason code, failed stage, released totals and `projectPublished:false`;
- `stale`: exact changed fence category and `projectPublished:false`;
- `unknown`: reconciliation key only, with no result or mutation claim.

Receipts never contain raw authored payloads, absolute paths, secrets, arbitrary thrown text or mutable worker handles. `projectPublished:false` describes this enumeration operation only; it must not make claims about unrelated concurrent Project commands.

## Deterministic retry

There is no automatic retry. **Try Project check again** creates a new operation ID and new reservation. If every immutable input identity/digest and adopted adapter artifact is unchanged, the scheduler may reuse its exact copied bytes and the result must be byte-identical, regardless of zero/one/two workers, chunk size, worker completion order or prior cancellation point. If any Project, Domain, blob, registry or writer fence changed, the originating command returns to **Refresh review** and enumerates current authority; it is not called a retry.

Worker timeout fallback may restart a chunk internally only when the scheduler retains exact source bytes, no result was accepted for that sequence, and ordered tombstone/sequence rules prevent double publication. This implementation retry is invisible except for a bounded diagnostic and cannot cross operation cancellation.

## Executable acceptance criteria

1. A test fixture with four exact Domain owners produces byte-identical terminal output with zero, one and two workers.
2. Permuting domain input, document input, chunk size and worker completion order produces the same indexes, findings and digest.
3. The worker receives canonical bytes and adapter identifiers only; mutation stores, DOM, writer handles and callbacks are absent.
4. Transferring a buffer never detaches the only authoritative/fallback copy.
5. Input and result byte ledgers return to zero after ready, cancelled, failed, stale, timeout and destroy.
6. Aggregate counts and byte ceilings reject before proportional allocation using safe integer arithmetic.
7. Progress stages occur only in the declared order and document counts never decrease or exceed the fixed total.
8. Unknown denominators render indeterminate and no synthetic cross-stage percentage or remaining time appears.
9. No ready/100% state appears before complete host validation and post-worker fence recheck.
10. Progress bursts are coalesced and produce no repeated live-region announcements, focus movement, scrolling or tab changes.
11. Cancellation before dispatch, during every domain, during merge/blob sort and during host validation returns one authentic cancelled tombstone and no owner.
12. Cancellation checks occur at least every document and every 4,096 emitted reference/blob-use records.
13. Cancellation acknowledgement meets provisional P95 50 ms and maximum 100 ms in 30 fresh-process samples at supported tiers.
14. Cancellation requested never displays Cancelled before broker acknowledgement and a second Cancel is unavailable.
15. Late, duplicate, wrong-nonce, wrong-operation, wrong-generation and post-cancel worker results are rejected without publication.
16. A ready result winning the cancellation race remains ready but cannot imply Project publication.
17. Worker crash/timeout before candidate publication reports interrupted/failed, not unknown, and releases all staging.
18. Unknown is possible only at candidate-owner handoff ambiguity and reconciles through the broker ledger by operation identity.
19. Unknown state exposes Check status and no blind retry, cancel or Project-mutation claim.
20. Project/Domain/blob/registry/writer change during work yields stale, destroys the result and exposes Refresh review.
21. A read-only session may inspect, but its result cannot authorize a mutation or writer acquisition.
22. Cancelling, closing Activity, changing workspace or destroying the UI never changes Project revision or checkpoint head.
23. Enumeration does not write a journal, checkpoint, portable file, capability lock or Project head.
24. Start and terminal receipts bind exact input identities/digests and contain no raw payload, path, secret or worker handle.
25. Cancelled/failed/stale receipts explicitly state no publication by this operation and do not overclaim unrelated Project state.
26. Identical fresh retry inputs produce byte-identical output; a changed fence forces Refresh review and a new preview.
27. Internal timeout fallback cannot publish twice, cross a cancellation tombstone or change settlement order.
28. Missing/unknown critical schemas fail closed; supported opaque policy remains explicit and cannot be inferred as zero references.
29. Getter-bearing, sparse, prototyped, detached, malformed and excess worker messages are rejected without invoking getters or retaining bytes.
30. Main-thread dispatch/progress/result work meets provisional P95 16.67 ms and maximum 50 ms with event-loop instrumentation.
31. Activity shows plain creator stages and actions; worker, nonce, chunk, digest and fence details appear only in a redacted copied diagnostic.
32. Schema findings enter Problems only after complete validated enumeration; creator cancellation creates no error Problem.
33. UI and agent queries return the same generation-fenced state, findings and receipts.
34. Destroy is idempotent, terminates owned workers/timers, cancels pending jobs and cannot invalidate an already consumed owner.

## Explicit non-claims

This milestone does **not** establish a complete native `AXPROJECTSNAPSHOT2`, complete domain adapters, correct schema semantics, verified blob/provenance closure, Play/Build readiness, Save/Open/checkpoint/recovery integration, standalone reachability, Project transaction publication, approval, performance calibration or production adoption. It does not prove that existing generic worker kernels can execute schema adapters without a new governed capability. The one-million-edge tier remains stress research. Zero-worker fallback is required but is not permission to block the UI thread. Passing these criteria produces evidence for a worker enumeration candidate only; every later composition, validation, adoption and originating game command remains separately reviewed.
