# Event runtime row UI specifications

Status: APPROVED  
Updated: 2026-08-14

The visible selected-node runtime row and automation agents share one candidate
publication boundary. Rows are ordinary authored Event data, never a genre branch.

AX-APP-411 `applyEventRuntimeRowDraft` accepts a live Event Runtime Row UI and one
frozen `EventNodeRuntimeRecord`. The record passes the ordinary runtime-authority
compiler before mutation and must target the currently selected stable node. Success
replaces only that node's row and returns a frozen receipt with node ID, due tick,
condition count, effect count and total row count. Invalid or foreign drafts preserve
all prior rows. The visible Validate action constructs a candidate and calls this
same function; agents do not scrape input values or synthesize clicks.
