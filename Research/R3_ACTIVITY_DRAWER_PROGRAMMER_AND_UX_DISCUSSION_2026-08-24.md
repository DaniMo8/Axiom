# R3 activity drawer programmer and UX discussion — 2026-08-24

The programmer and UI reviews establish seven fixed tabs in this order: Problems, Console, Runtime Watch, Imports, Tasks, Performance and History. Problems and Tasks are always discoverable; every other tab retains a stable position and shows an honest empty, unavailable or not-applicable state.

The drawer is a bounded projection over producer authorities. Each producer publishes an immutable Project-bound, tab-bound, epoch/generation-fenced snapshot. Atomic replacement validates and owns the complete candidate before swapping one producer segment; it cannot erase another producer. Stable row identity is Project + tab + producer + epoch + record ID. Message text, array position, DOM identity, runtime handles and display names are never authority.

Problems adapt existing approved authority without replacing it. Console is read-only redacted diagnostics. Runtime Watch is Play-session-bound observation only. Imports remain Asset-owned. Tasks describe work and cancellation boundaries but do not schedule it. Performance reports calibrated or uncalibrated evidence and cannot change budgets, baselines or approval. History points to authoritative receipts and is not an undo stack.

Every action is a validated command reference, never a callback. Row activation only opens details. Locate, Fix, cancel, retry, reconcile, Undo and restore remain explicit reviewed commands. Cancellation distinguishes available-before-publish, cancel-requested, committing, terminal and unknown outcomes; closing the drawer never cancels work.

Producer projections must already satisfy an independently governed redaction policy. The aggregate revalidates safe scalar text and rejects secrets, private absolute paths, controls, bidi spoofing, unpaired surrogates, arbitrary objects and non-finite numbers. UI, agent query and Copy Diagnostic consume the same redacted projection.

Queries are bounded, deterministic and generation-bound. Background updates may change summary text but never open the drawer, switch tabs, reorder a focused list, scroll or move focus. Bursts are coalesced; progress ticks, Console lines and samples are not live-region narration.

Required acceptance includes independent producer replacement, hostile inputs, deterministic pagination, UI/agent parity, cancellation races, redaction corpus, Play stop/crash release, uncalibrated Performance never passing, History never fabricating Undo, focus-neutral background updates, keyboard tab behavior, 320 px/400%/RTL, and stable virtualized selection.

## Concrete candidate review outcome

The adversarial programmer pass found and the candidate now closes four early authority holes: queries never reread accessor-bearing input after validation; producer removal retains a replay fence; producer epochs and authority revisions cannot roll back; and empty producers cannot grow without a global bound. The aggregate pins one redaction-policy identity and requires omitted rows to use a fixed non-actionable placeholder. Runtime Watch producers must be explicitly released before the observed Play receipt can change.

The UX pass identified an important split between the newest aggregate and the creator's interaction snapshot. While focus or pointer interaction is inside the tab panel, a DOM adapter must retain the newest view without inserting, removing or reordering rows. It shows a quiet, non-live “Updates available” control and applies the coalesced view explicitly or after interaction leaves. Selection remains keyed by `stableKey`; removed selections become tombstones and filtered selections explain the filter instead of silently selecting a neighbor.

The aggregate remains an experiment, not approved production code. Remaining work includes producer registration rather than a candidate-wide policy constant, richer tab availability and diagnostic path contracts, complete tab/state/action matrices, structured Copy Diagnostic payloads, cancellation preview/receipt handling, a focus-neutral DOM adapter, browser/accessibility evidence and calibrated performance budgets.

## First UI evidence

The isolated semantic adapter now keeps `rendered` and `latest` views separately, coalesces focused updates behind an explicitly activated, non-live Updates available control, preserves selection by stable key and turns a removed selection into an unavailable details tombstone. It renders seven persistent tabs, one labelled tab panel, ordinary row buttons and explicit command-reference action buttons. Row activation only opens details.

Twelve aggregate/UI tests pass. A real in-app-browser run confirmed the seven named tabs and labelled panel, clean console, explicit Locate intent containing the stable key and rendered generation, and no intent from row activation. At a 320 CSS-pixel viewport with the fixture's 400% text-scale stress and RTL direction, document/body scroll width remained exactly 320 pixels, the tab strip scrolled internally, all tab controls measured 49 pixels high with a 44-pixel minimum, and RTL ArrowRight moved focus from Problems to History. This is candidate evidence, not approval or a full assistive-technology corpus.

## Governed request and performance feedback

Approved catalog searches found only specialized worker, authored-event, transform and Asset-import cancellation boundaries plus a runtime-document receipt composer. None can lawfully compose the cross-authority Activity projection. Axiom's own contribution workflow therefore published `AX-REQ-20260824-ACTDRAW01` with catalog/composition evidence and append-only researched, contracted and experimental receipts. The candidate remains non-production and unapproved.

The first 30-sample maximum-retained benchmark was intentionally preserved as failed evidence: replacement measured 49.9062 ms P95 against the provisional 100 ms budget, but query materialization/sort measured 280.0489 ms P95 against 50 ms. Replacing full row materialization with a scan plus bounded top-window heap kept exact deterministic pagination and reduced the second query run to 7.4864 ms P95; replacement measured 60.0962 ms P95. Both runs are recorded in the candidate evidence. The second result is only a provisional single-host pass and does not authorize verification, approval, publication or adoption.

## Cancellation authority discussion — 2026-08-25

The programmer and UX specialists agree that Request cancellation is not a terminal result. Queued/running work may offer it only before the producer's publication boundary. Cancel requested has no second Cancel; committing explains that the boundary has passed; cancelled requires terminal proof; unknown exposes Reconcile only; stale exposes Refresh; and failed/cancelled work may offer Review and try again only through a fresh validated preview. The UI now opens a before-publication review and emits one generation-fenced request without changing the row optimistically.

Approved AX-WRK-008 and AX-WRK-015 are scheduler-specific adapter foundations. Their true result can prove their documented cancellation tombstone; false is ambiguous and must normalize to unknown unless a separate task ledger proves a terminal outcome. AX-APP-335 is not a lawful generic Asset-import adapter: it invalidates a UI operation token but cannot prove that manager commit or activation effects did not occur. A future Asset adapter needs stable operation/task identity, exact phases, committed-Asset receipt, limitations and reconciliation.

Because no approved function provides preview, single dispatch, normalized receipt and read-only reconcile across these authorities, `AX-REQ-20260825-TASKCAN01` records the reusable coordinator gap. Its public values must contain only stable scalar projections. Private engine wiring pins approved adapter IDs/versions to owners; consumed preview tombstones prevent a second dispatch; adapter false/void/throw or owner closure never becomes Cancelled; reconcile never invokes cancellation again. The isolated `AXTASKOBS1` → `AXTASKPROJECTION1` experiment is projection evidence only, not the coordinator implementation or approval.
