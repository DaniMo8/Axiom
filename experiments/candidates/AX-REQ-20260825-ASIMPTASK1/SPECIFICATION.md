# Asset import task authority candidate contract

Request: `AX-REQ-20260825-ASIMPTASK1`

Status: contracted design candidate only. Nothing in this directory is production-importable, verified, approved, published or adopted.

## Responsibility and authority boundaries

This authority gives one Asset import a stable, Project-bound task identity from source reading through editor/runtime preparation. It coordinates existing approved prepare, inspect, commit and abort boundaries; it does not replace the Asset import manager, parse formats, own source bytes, mutate imported source files, fabricate Asset IDs, publish partial transactions or make editor activation part of durable import success.

Engine-private adapters own source reading, validation, prepared-manager handles, manager commit and activation. UI, agents, Project documents and serialized inputs may submit only bounded scalar descriptions and stable typed IDs. They cannot register callbacks, bytes, `File`, DOM values, paths, exceptions or manager handles.

The prohibited publication boundary is the successful Project workspace commit. It durably publishes the authored Asset/blob/checkpoint before the synchronous import-manager commit completes. Before that boundary, the authority may prove that no Asset was published. At and after that boundary, authored Project content exists: manager reconstruction failure, activation failure, cancellation acknowledgement, UI destruction or late events can never relabel the import as failed or cancelled.

## Stable identity and generations

Every task binds:

- Project ID and exact Project revision;
- task ID and operation incarnation;
- import-intent ID and source generation;
- import recipe ID and revision;
- manager capability and generation;
- optional target Asset ID for a separately reviewed reimport;
- monotonically increasing task revision.

Display names, filenames, row positions, promise identity, UI tokens and runtime handles are not authority. Asset ID is absent until a successful manager commit receipt establishes it. Rename and reviewed reimport preserve an existing Asset ID.

## State machine

The public phase is one of:

`created | reading-source | source-ready | checking-duplicate | preparing-manager | prepared | committing-project | project-committed | committing-manager | manager-committed | activating | succeeded | cancelled-before-publication | failed-before-publication | published-manager-rebuild-required | preparation-failed | unknown | stale`.

Cancellation request is an orthogonal flag over the underlying phase; it does not erase which authority currently owns work.

Transitions are monotonic across the manager-commit boundary. Duplicate and late events are idempotent or rejected as stale. In particular:

- reading-source acquires private source bytes without changing the source;
- source-ready/checking-duplicate establish private source evidence and reject known duplicates;
- preparing-manager checks policy, dependencies and settings and invokes the approved manager preparation boundary;
- prepared means checks passed and no Asset has been saved;
- committing-project begins the last potentially interruptible workspace publication call;
- project-committed records durable authored publication and makes import cancellation unavailable;
- committing-manager synchronously publishes the prepared manager record and candidate lease without a user-visible yield;
- manager-committed records the immutable commit receipt and stable Asset ID immediately;
- activating prepares previews and editor/runtime products for the already-saved Asset;
- preparation-failed means the Asset remains saved but preparation needs recovery;
- failed-before-publication is allowed only when Project non-publication is authoritative;
- published-manager-rebuild-required preserves Project publication when the manager projection could not complete;
- unknown preserves duplicate-submission protection until read-only reconciliation resolves it;
- stale requires a fresh observation and performs no effect.

The projection reports Project publication, manager availability and preparation outcome separately. `project-committed`, `committing-manager`, `manager-committed`, `activating`, `preparation-failed` and `succeeded` all report the authored Asset as published. No synthetic combined percentage spans phases. Progress is determinate only when its phase supplies an authoritative fixed denominator.

## Commit receipt

The authority appends immutable normalized receipts at Project publication and manager commit. They bind Project, task and incarnation, stable Project Asset ID and source-key Asset ID, import intent, recipe/revision, source generation/evidence digest, Project before/result revision, command/checkpoint/blob references, manager before/result generation, committed product IDs, manager receipt reference, outcomes and limitations. Public projections contain bounded safe scalars only.

Activity and Asset Library derive publication/manager/preparation state from the same generation-fenced receipt projection. The Asset Library may show temporary import work separately before Project publication and normally exposes its managed Asset entry at manager commit. If Project publication succeeded but manager commit failed, Activity and Problems must reveal the published Asset ID and offer a separate reviewed manager-rebuild recovery; they may not offer Import again. Clearing Activity history cannot delete Project truth, receipts or Asset records.

## Cancellation

Cancellation is a reviewed request, never an optimistic terminal state.

- During reading-source, checking-duplicate and preparing-manager, an enabled command may request cancellation. A logical token fence is checked after each awaited private operation.
- In prepared, `Discard prepared import` invokes the exact prepared transaction abort and may become cancelled only when abort/non-publication is proven.
- During committing-project, the task may dispatch its owned abort signal once, but cancelled is proven only by authoritative workspace failure, unchanged publication evidence and successful prepared-manager abort. If publication wins the race, the task advances to project-committed.
- At project-committed or later, import cancellation is unavailable. Manager commit runs immediately without a user-visible yield. A racing stale preview produces no cancellation call and no rollback claim.
- At manager-committed or activating, `Cancel import` is never offered. A future separately governed activation interruption must be labelled `Stop preparation` and preserve Project publication, the Asset and receipts.
- UI adapter destruction releases UI references only and never cancels work.

A cancelled receipt may say the Asset was not saved only with authoritative Project non-publication proof and prepared-owner cleanup. It may say the source was unchanged only because the adapter contract is read-only with respect to source bytes. Ambiguous callback failure, adapter closure, timeout after possible invocation or contradictory evidence becomes unknown.

## Failure and reconciliation

Private exception text, paths and source details are mapped to bounded reason codes. A failure before Project commit may become `failed-before-publication` only when workspace evidence proves non-publication and the prepared manager transaction is authoritatively aborted. Project success followed by manager failure becomes `published-manager-rebuild-required`. Failure after the manager receipt becomes `preparation-failed` and retains `Open Asset`, `Copy Asset ID`, `Open import receipt` and `Prepare missing products` actions.

Reconciliation accepts an exact request/receipt/task generation and performs read-only ledger/manager observation. It never imports, commits, aborts, activates, retries or cancels. Results append a new immutable reconciliation receipt:

- matching Project command/Asset/blob evidence proves authored publication; matching manager evidence proves the managed record, while Project yes/manager no requires reviewed reconstruction;
- manager yes/Project no is inconsistent/unknown and is never repaired by automatic deletion;
- proven Project non-publication plus retained abort proof resolves to the appropriate pre-publication terminal state and permits only a fresh reviewed preview;
- unresolved or contradictory evidence remains unknown and continues to block duplicate submission.

Before Project publication, `Review and try again` creates a fresh preview against current source, recipe, dependency, rights, capacity and Project generations; it never replays an old prepared handle. After publication, the authority never offers `Restart import`. Manager reconstruction and preparation recovery are distinct reviewed commands. Reimport is a distinct Asset-preserving workflow targeting the existing Asset ID and requires fresh source evidence.

## Public commands and privacy

The candidate surface is:

`createAssetImportTaskAuthority(projectId, limits, privateBroker): { create(input), run(taskId), observe(taskId), previewCancel(taskId), cancel(preview), reconcile(requestId), readReceipt(receiptId), destroy() }`.

Public inputs and outputs are frozen, nominal, accessor-free bounded scalar records. Public normalization rejects accessors and symbols without invoking getters. Source bytes and prepared handles remain private and are released at terminal outcome. Raw filename may be retained only as bounded creator-facing display text; paths, `File`, byte buffers, DOM nodes, callbacks and exception text never enter projections, diagnostics or receipts.

At most 4,096 tasks, 1,024 live cancellation previews and 64 reconciliation receipts per task are retained. Capacity and generation exhaustion fail before mutation. A bounded checksummed local recovery ledger may retain transient editor task evidence, but transient phases, source provenance, bytes, prepared owners and cancellation requests never enter authored `.axiom2` content. Recovery-ledger loss becomes unknown. Standalone games exclude this authority. Destroying the authority releases private references but does not infer cancellation or roll back published content.

## Required evidence

Tests must cover exact phase progression, authentic and indeterminate progress, hostile/accessor input, task-incarnation replay, failpoints before/after every await, prepared abort, cancellation racing with Project publication, AbortSignal ignored/late, Project success followed by manager failure, synchronous manager-commit ordering, activation success/failure, duplicate/late events, receipt-write interruption, unknown reconciliation, restart recovery, add/reimport collisions, stable Asset ID preservation, privacy/non-retention, bounded ledgers, destruction neutrality and UI/agent parity.

The local observe, preview, receipt and reconciliation paths target 5 ms P95 with 4,096 retained tasks. External file reading, parsing, manager work and activation latency are measured separately. Adoption additionally requires Project round-trip, Activity/Asset Library integration, Play isolation, standalone exclusion, accessibility/browser acceptance, independent review and the full governed gate set.
