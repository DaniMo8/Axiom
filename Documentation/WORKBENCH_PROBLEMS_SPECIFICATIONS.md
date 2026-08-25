# Workbench Problems specifications

Status: **APPROVED FOR IMPLEMENTATION**  
Date: 2026-08-14

## Decision

Statuses are useful narration but are not a diagnostic protocol. Axiom therefore
uses a distinct retained Problems authority whose records have stable codes,
severity, domain and optional object/property context. Records carry plain help and
optional focus/fix action IDs from the Workbench action catalogue. The authority
never parses status text and the UI never executes a suggested action implicitly.

## Contracts

### AX-APP-276 `compileWorkbenchProblems`

- Input: frozen array of 0–1,024 frozen problem records. Code matches
  `AXP-[A-Z][A-Z0-9]{2,15}-[0-9]{3,6}` and is unique. Severity is `error`,
  `warning` or `info`; domain is `project`, `world`, `assets`, `game`, `data` or
  `runtime`; message/help are visible strings of 1–240/400 characters; optional
  object/property/action IDs are bounded stable identifiers.
- Output: authentic frozen owner with independently owned, stable input-order
  records and severity counts.
- Errors: malformed/duplicate/budget-exceeding candidate rejects atomically.

### AX-APP-277 `readWorkbenchProblems`

- Input: live authentic owner; optional domain or `all`; integer offset `[0,1024]`
  and limit `[1,100]`.
- Output: immutable window with total matching count and independent frozen records.
- Errors: foreign/closed owner or invalid window rejects.

### AX-APP-278 `replaceWorkbenchProblems`

- Input: live owner and candidate accepted by AX-APP-276.
- Output: void; active records/counts change together after complete validation.
- Errors: invalid candidate preserves prior authority exactly.

### AX-APP-279 `copyWorkbenchProblemSummary`

- Input: live authentic owner.
- Output: frozen `{total,error,warning,info}` snapshot.
- Errors: foreign/closed owner rejects.

### AX-APP-280 `destroyWorkbenchProblems`

- Input: authentic owner.
- Output: void, idempotently releasing retained records.

### AX-APP-281–283 Problems UI lifecycle

Initialization requires connected drawer, summary, list and filter ports, live
Problems owner, Workbench action catalogue and nullable focus publisher. Refresh
renders a bounded 100-record text-only window with severity/code/context/help and
explicit **Focus**/**Fix** buttons. Fix invokes only the exact referenced catalogue
action after user activation. Destroy releases listeners and borrowed references.

### AX-APP-390 `invokeWorkbenchProblemAction`

Agents and visible buttons share one command boundary. Input is a live Problems UI,
stable problem code, and exact `focus` or `fix` kind. The referenced catalogue
action must exist. Focus additionally publishes the typed domain/object/property
target before the action runs. Success returns a frozen receipt containing code,
kind, action ID and the exact target. Unknown problems, absent action kinds and
closed owners reject without running any action.

AX-APP-391 `invokeWorkbenchActionCatalog` gives agents the same generic command
catalogue used by command search and Problems. It accepts an authentic compiled
catalogue and exact stable action ID, awaits that action once, and returns a frozen
identity/label/category receipt. Foreign catalogues, malformed or unknown IDs reject
without invoking any callback.

## Evidence

`tests/workbench-problems.test.ts` covers ownership, counts, filtering/windowing,
atomic replacement, malformed records and destruction. UI source tests verify the
drawer ports and explicit-action boundary.

## Typed readiness integration

AX-APP-284 projects capability-registry findings directly into Asset-domain Problems
with stable codes and `workspace.assets` focus/fix actions. AX-APP-285 publishes the
current selected-template report immediately and after selection changes. Rendering
text is downstream of this boundary and is never parsed back into authority.
