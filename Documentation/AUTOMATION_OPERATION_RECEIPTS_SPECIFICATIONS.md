# Automation Operation Receipts

Status: approved implementation contract.

## Project operations

`requestProjectUiSave` (AX-APP-319) starts one portable Save through the same
workspace commit and file-destination path as the visible Save control. It rejects
when the owner is closed or either local or shared external busy authority is set.
Its promise resolves to the exact frozen receipt for that operation, including a
monotonic operation number, outcome, project identity, revision and failure text.

`requestProjectUiNew` (AX-APP-320) accepts a trimmed project name of 1..128 UTF-16
code units. `requestProjectUiOpen` (AX-APP-321) accepts an independently copied
2..67,108,864 byte canonical project candidate. Both use the existing atomic
workspace/publisher rollback path and resolve with their own frozen success or
failure receipt. A rejected unavailable request does not consume an operation id.

`awaitProjectUiOperation` (AX-APP-322) returns the active operation promise, or an
independent copy of the most recent receipt, or `null` before the first operation.
This makes automation causal and removes status-text or DOM polling.

## Runtime Play correlation

`composeRuntimeDocumentPlayReceipt` (AX-APP-326) accepts operation 1..MAX_SAFE,
a 32-lowercase-hex project id, revision 0..2^32-1, a live serviced Play fork and
its frozen entry receipt. It rejects mismatched entry identity and returns a frozen
receipt correlating operation, project revision, fork entry, event type, source,
narrative presentation and tick zero. It retains no caller-owned receipt record.

`requestProjectTemplatePlay` and `copyProjectTemplatePlayReceipt` (AX-APP-329/330)
start the selected readiness-approved template through its real Play callback and
return, or independently copy, that correlated receipt. Busy, closed and unresolved
templates reject before launch; visible and callable Play share the same callback.

## Event debugger controls

`setEventDebugUiBreakpoint`, `seekEventDebugUi`, and `stepEventDebugUi`
(AX-APP-323..325) require a live UI with an authored runtime debug session.
Breakpoint and seek return frozen action receipts with stable event id and resulting
cursor. Step accepts the frozen `EventDebugContext` contract and returns an
independently frozen runtime debug receipt. Each call updates the visible status,
so human and automation paths operate the same authority.

## Compatibility and edge cases

- Busy/closed/foreign owners reject before state mutation.
- Open owns its byte candidate; later caller mutation cannot affect decoding.
- Failed New/Open restores the prior portable project after publication began.
- A Play receipt cannot be composed before its fork entry was serviced or from a
  receipt for another entry.
- Debug calls reject before binding, after teardown, and for unknown event ids.
