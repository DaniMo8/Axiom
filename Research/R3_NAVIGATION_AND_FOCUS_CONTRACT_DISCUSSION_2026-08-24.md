# R3 navigation and focus contract discussion — 2026-08-24

Status: programmer and UI-design review complete; implementation remains an isolated candidate until the governed capability lifecycle can lawfully publish it.

## Decision

Route, selection, reveal and keyboard focus are independent effects. Selecting an authored resource does not implicitly open a document, move a camera, reveal a row or move keyboard focus. Browser, viewport, graph, table, Inspector, Problems, breadcrumbs, receipts, palette, deep links and agents must use one DOM-free preview/commit boundary.

The candidate formats are AXNAVPREVIEW1 and AXNAVRECEIPT1. A request carries authentic request identity; Project, document, route-registry and selection-generation fences; an exact typed target or bounded same-context multi-selection; navigation mode; requested effects; semantic focus intent; history intent; and an optional stable return trail. Preview is non-mutating and digests every authority-bearing field. Commit accepts only an authentic unused preview, rechecks every fence and asks one Project coordinator to publish route, selection and navigation history atomically.

The authoritative receipt reports route, selection and requested semantic focus separately. It never claims that a DOM element received focus. A UI adapter may enact focus only after a successful receipt and reports device-local focus failure separately. Agents default to non-focus-stealing activity with a **Show** action; an agent and UI executing the same governed request receive equivalent semantic outcomes.

## Creator behavior

- Browser click selects while focus stays on the row; explicit Open may activate the document.
- Viewport click selects while focus and camera stay unchanged; Frame Selection is separate.
- Graph and table selection retain graph/grid focus and stable-ID anchors across filtering or sorting.
- Inspector Locate and Problems Locate explicitly open/reveal an exact typed owner, then focus the exact field when it still exists or the nearest stable heading when it does not.
- Problems Locate never fixes. Closing a drawer restores focus through a session-only invoker token or a stable owning-heading fallback.
- Primary selection is the Inspector target; anchor is only the range-extension reference. Neither depends on sorted storage order.
- Cross-domain or incompatible-context selections are not merged. Overflow above 4,096 preserves the prior selection.

## Unavailable targets

Unloaded, missing and forbidden resources retain exact typed identity and a safe visible reason. Locate may show the owning unavailable-resource shell but cannot pretend the target was revealed. Loading is a separate governed command and completion offers **Show**; it never resumes stale navigation. Missing targets expose permitted recovery such as Copy ID, Find usages or Open Problems without name-based rebinding. Forbidden targets reveal no unauthorized metadata.

Every failure says what was requested, why it failed, what prior route/selection was preserved and what explicit next action is available. Stale generation or revision offers refresh/re-preview; it never retries automatically.

## Required candidate tests

Test UI/agent parity; every origin resolving the same stable target; all revision and generation fences; route-guard atomicity; preview authenticity and single use; missing/unloaded/forbidden identity retention; one and 4,096 targets plus overflow; primary/anchor rules; focus-policy matrix and fallback; return trail; loop suppression; deactivated hosts; coordinator unknown-outcome recovery; hostile accessors/proxies/sparse/Unicode/alias inputs; and DOM focus only after successful navigation.

Provisional measurement targets, pending calibration, are prepare P95 at or below 0.50 ms for up to 64 selections and 2 ms at 4,096, commit/reconcile CPU P95 at or below 0.50 ms excluding mount/I/O, indexed lookup without Project scans, bounded acknowledgement subscribers, and retained preview below 256 KiB at maximum selection.

## Implementation cautions

Selection generation belongs to the atomic selection snapshot, not independently advanced members. Structured IDs and paths remain authority; concatenated selection keys are display/cache keys only. Cross-platform ordering must use an explicit code-unit comparator, not locale-dependent collation. Process-local nominal ownership cannot cross a worker boundary; serialized inputs must be reconstructed through validation. Creator-facing reason text needs a stable reason code or diagnostic ID for localization and agent parity.
