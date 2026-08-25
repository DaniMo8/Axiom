# Workbench operation fence specifications

Status: **APPROVED FOR IMPLEMENTATION**  
Date: 2026-08-14

## AX-APP-308–311

The editor owns one shared asynchronous-operation fence. AX-APP-308 creates it with
zero active leases. AX-APP-309 acquires a unique monotonically increasing lease for
a stable operation ID and returns null when another operation owns the fence.
AX-APP-310 releases the exact live lease and publishes an immutable receipt. Stale,
foreign or duplicate release rejects without unlocking another operation.
AX-APP-311 destroys only an idle fence. Subscribers receive busy/idle snapshots and
are explicitly released by their returned unsubscribe callback.

Project New/Open/Save and template Create/Play consult the same fence. Controls are
disabled while any lease exists. This coordinates authorities without inspecting
labels or DOM status text. `tests/workbench-operation-fence.test.ts` covers mutual
exclusion, monotonic receipts, stale release and subscription teardown.
