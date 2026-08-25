# R4 Asset import task creator workflow — 2026-08-25

This workflow defines truthful creator-facing Asset import tasks across Activity and the Asset Library. It is research and candidate guidance, not an approval or production contract.

## Three separate truths

An import has three independently reported outcomes:

1. **Project publication:** the Asset record and imported products become durable Project authority. This is the irreversible boundary.
2. **Manager registration:** the Asset manager/index recognizes the already-published Asset. Manager commit does not create the Asset. If Project publication succeeded but manager registration is missing, the Asset remains published and requires a reviewed manager rebuild.
3. **Preparation for use:** previews and editor/runtime-ready derivatives are activated. Failure here does not undo publication or manager registration.

The UI must never relabel a Project-published Asset as “not imported,” “cancelled,” or a pre-publication failure. It must never invite a second import when reconciliation or manager rebuild is required.

## Creator-visible phases

| Authority phase | Label | Honest supporting copy | Progress |
|---|---|---|---|
| Reading | Reading source | “Reading {filename} without changing the original file.” | Authentic bytes only when total bytes are known; otherwise indeterminate |
| Validating | Checking Asset | “Checking format, limits, dependencies, rights and import settings.” | Authentic fixed item count only; otherwise indeterminate |
| Prepared | Ready to import | “Checks passed. Review the Asset and settings before publishing.” | Ready, with no fabricated near-complete percentage |
| Project publishing | Saving Asset to Project | “Publishing the Asset to the Project. This can no longer be cancelled.” | Indeterminate unless publication exposes meaningful monotonic units |
| Project published, manager missing | Asset saved; registration required | “Asset {Asset ID} is saved in the Project, but the Asset manager has not registered it.” | Publication complete; registration needs attention |
| Manager committing | Registering Asset | “Registering saved Asset {Asset ID} with the Asset manager.” | Separate registration progress, usually indeterminate |
| Manager committed | Asset registered | “Asset {Asset ID} is saved and registered. Axiom is preparing it for use.” | Publication and registration complete; preparation is separate |
| Activating | Preparing for use | “Building previews and editor/runtime-ready products. The saved Asset is safe.” | Product count only when the plan has a fixed total; otherwise indeterminate |
| Succeeded | Ready to use | “Asset {Asset ID} is saved, registered and ready.” | Complete |
| Failed before publication | Import failed | “The Asset was not saved.” only when non-publication is proven | Failed; never 100% |
| Failed after publication, before manager commit | Asset saved; registration failed | “Asset {Asset ID} is saved in the Project, but registration failed.” | Publication complete; registration failed |
| Failed during activation | Asset imported; preparation failed | “Asset {Asset ID} is saved and registered, but {product} could not be prepared.” | Publication/registration complete; preparation failed |
| Cancelled before publication | Import cancelled | “The Asset was not saved. The source file was not changed.” only when both facts are authoritative | Cancelled |
| Outcome unknown before publication is resolved | Import outcome unknown | “Axiom cannot confirm whether the Asset was saved. Check status before importing again.” | Unknown |
| Published, preparation unknown | Asset saved; preparation status unknown | “Asset {Asset ID} is saved. Axiom cannot confirm whether preparation finished.” | Publication complete; preparation unknown |

Do not synthesize one percentage across phases with different authorities and unpredictable costs. Show the phase and its authentic local measure. Project publication can be complete while registration or preparation is not. Percentages do not regress when a later phase begins, because each phase is shown separately. Uncalibrated remaining-time estimates are prohibited. Progress ticks and Console lines are not live-region narration.

## Cancellation

Cancellation is a request before Project publication, never a promise.

- **Reading and Validating:** show **Request cancellation** only when an enabled governed command exists.
- **Prepared:** prefer **Discard prepared import**. No Asset has yet been published.
- **Project publishing and every later phase:** import cancellation is unavailable because publication may have begun or is complete.
- **Activating:** a separately governed interruption may be labelled **Stop preparation**, never **Cancel import**; the published Asset remains.
- **Terminal or unknown:** do not show Cancel.

Pre-publication confirmation:

> Request cancellation of “{filename}”? The import will stop only if the Asset has not begun publishing. The source file will not be changed.

Prepared confirmation:

> Discard this prepared import? No Asset has been saved. Your source file remains unchanged.

Publication boundary explanation:

> The Asset is being published to the Project and can no longer be cancelled.

After publication:

> Asset {Asset ID} is already saved in the Project, so the import cannot be cancelled.

Optional preparation interruption:

> Stop preparing this Asset for use? Asset {Asset ID} will remain saved. Missing previews or runtime products can be prepared later.

A click does not optimistically change task state. “Cancellation requested” and “Cancelled” appear only from authoritative projections. Closing the drawer, changing tabs, leaving Assets, stopping Play or destroying the UI never cancels work.

## Asset ID and receipts

The stable, copyable Asset ID appears as soon as authoritative Project publication establishes it, even when manager registration is absent. At that point Activity and Asset Library expose:

- creator-facing name and stable Asset ID;
- **Copy Asset ID** and **Open Asset**;
- **Open publication receipt**;
- registration and preparation status;
- a safe source/import-recipe summary where available.

The publication receipt is immutable authority binding the Project, Asset ID, operation, recipe/revision, committed products and publication outcome. A separate manager receipt records registration or rebuild. Preparation evidence records derived outcomes without rewriting either receipt.

Rename, manager rebuild, preparation recovery and reimport preserve Asset identity. Activation failure never hides or deletes the Asset. If receipts and live projections disagree, show a Problem and reconcile; do not infer an outcome. Clearing Activity history does not remove the Asset record or receipt authority.

## Recovery and reconciliation

Before publication, failed or cancelled work may offer **Review and try again**. This creates a fresh preview against current source evidence, settings, dependencies, rights, capacity and Project generation. It never replays an old prepared operation.

After publication:

- never offer **Restart import**, because that may duplicate the Asset;
- Project-published/manager-missing offers **Review manager rebuild**;
- a manager rebuild registers the existing Asset ID from Project authority and must not republish bytes or create a new Asset;
- preparation failure offers **Prepare missing products** or a product-specific reviewed recovery action;
- reimport is a distinct, reviewed Asset-preserving workflow and clearly targets the existing Asset ID.

Unknown publication outcome permits only **Check status** or **Reconcile** as its primary action. Until reconciliation completes, do not offer Import again, Retry, Reimport, Delete or Cancel. If reconciliation finds a publication receipt, reveal the existing Asset and continue with manager rebuild or preparation recovery. If it proves no publication occurred, allow a fresh reviewed attempt. If it remains unknown, preserve duplicate protection and make no mutation.

## Surface ownership

**Activity** owns the operation narrative: phases, authentic progress, cancellation boundary, receipts, reconciliation and recovery commands. Row activation opens details only. Unknown publication and receipt/projection disagreement also surface in Problems.

**Asset Library** owns the durable Asset presentation. It does not create a durable Asset row during Reading, Validating or Prepared, though a separate Imports area may show temporary work. At Project publication it shows the real Asset immediately, including its Asset ID and a status such as Registration required, Registering, Preparing, Ready, Needs preparation or Preparation unknown. Locating from Activity selects by stable ID, never display name.

Both surfaces consume the same generation-fenced projection. Background updates may change stage text and badges but never open a surface, switch tabs, move focus, scroll, select the Asset or reorder a focused list. Reordering waits behind an explicit quiet “Updates available” control or until interaction leaves. A selected record remains keyed by stable identity; disappearance produces an unavailable tombstone rather than selecting a neighbour.

## Accessibility

State is always expressed in text as well as colour or icon. Asset IDs and diagnostic codes remain left-to-right and copyable inside RTL layouts. Disabled actions expose visible, programmatically associated reasons. Determinate progress uses an authentic `<progress>` value and textual measure; unknown work is indeterminate. Creator-triggered cancellation, reconciliation and recovery yield one concise polite announcement; polling, Console lines and progress samples yield none. At 320 CSS px, 400% zoom and RTL, phase, Asset ID, receipt, reason and actions remain readable, wrap safely, have 44 by 44 CSS pixel targets and remain keyboard reachable. Reduced-motion and forced-colour modes retain clear focus and state distinctions.

## Acceptance tests

1. Reading with a known total shows authentic byte progress.
2. Reading without a known total is indeterminate and shows no percentage.
3. Validation shows a count only with a fixed authoritative denominator.
4. Prepared renders Ready rather than a fabricated near-complete percentage.
5. Project publishing disables or omits Cancel and explains the irreversible boundary.
6. Project publication immediately exposes the stable copyable Asset ID and publication receipt.
7. Asset Library creates the durable Asset row only when Project publication is authoritative.
8. Project-published/manager-missing shows Registration required without implying the Asset is absent.
9. Reviewed manager rebuild registers the existing Asset ID without republishing or creating a duplicate.
10. Manager commit changes registration state without changing Asset ID or publication receipt.
11. Manager-committed Asset shows Preparing without implying that it is unsaved.
12. Activation success changes Preparing to Ready without changing Asset ID.
13. Activation failure says “Asset imported; preparation failed,” never “Import failed.”
14. Activation failure preserves Open Asset, Copy Asset ID and receipt actions.
15. Pre-publication failure says “Asset was not saved” only with non-publication evidence.
16. Unknown publication exposes Reconcile and no restart or import-again action.
17. Reconciliation finding a publication receipt reveals the existing Asset instead of importing again.
18. Reconciliation finding publication but missing manager registration offers reviewed manager rebuild.
19. Reconciliation proving no publication occurred enables only a fresh reviewed attempt.
20. Reconciliation remaining unknown makes no mutation and preserves duplicate protection.
21. Reading and Validating expose cancellation only with an enabled governed command.
22. Prepared uses Discard prepared import and leaves no durable Asset row.
23. Cancellation racing with Project publication fails stale and never claims cancellation.
24. Cancellation after Project publication is unavailable and explains that the Asset is saved.
25. Optional activation interruption is labelled Stop preparation, not Cancel import.
26. Stopping preparation leaves the durable Asset and publication receipt visible.
27. Cancelled copy claims unchanged source and no saved Asset only when both are authoritative.
28. Review and try again creates a fresh preview against current revisions rather than replaying old work.
29. Post-publication manager recovery uses Review manager rebuild, never Restart import.
30. Post-registration preparation recovery uses Prepare missing products, never Restart import.
31. Reimport explicitly targets and preserves the existing Asset ID.
32. Activity Locate selects the Asset by stable ID even when another Asset has the same name.
33. Activity and Asset Library derive publication, registration and preparation from the same generation-fenced projection.
34. Receipt/projection disagreement creates a visible reconciliation Problem and no inferred outcome.
35. Background updates do not move focus, switch tabs, scroll, select the Asset or reorder a focused list.
36. Creator-triggered cancellation or recovery produces one concise polite announcement; progress ticks produce none.
37. At 320 px, 400% zoom and RTL, stage, Asset ID, reasons, receipts and actions remain readable and keyboard reachable.
38. Clearing Activity history or destroying its UI does not remove the Asset or cancel import/preparation.
39. Late failure, cancellation or stale progress events cannot overwrite a Project-published state or regress Ready to Preparing.
40. Duplicate manager/preparation completion is idempotent, preserves the same Asset ID and cannot fabricate a second receipt.

The governing creator promise is simple: once Project publication exists, the Asset exists. Manager registration and preparation may still require truthful, reviewed recovery, but neither may erase, duplicate or misdescribe the published Asset.
