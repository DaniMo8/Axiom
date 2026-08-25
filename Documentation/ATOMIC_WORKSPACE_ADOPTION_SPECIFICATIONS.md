# atomic workspace adoption specifications

Status: APPROVED AND PRODUCTION-REACHABLE — UI INVOCATION PENDING  
Version: 1.1.0  
Updated: 2026-08-07

Research: `Research/ATOMIC_WORKSPACE_ADOPTION_RESEARCH.md`.

## AX-PRJ-031 — `commitWorkspaceProjectCommand`

Signature: `async (workspace: ProjectWorkspace, next: ProjectEnvelopeV1,
command: ProjectCommandRecord, signal?: AbortSignal)
=> Promise<ProjectCheckpointReceipt | null>`.

`workspace` is a live authentic owner with no New/Open/commit operation in progress.
`next` is a canonical AX-PRJ-006-valid envelope with the same project UUID and revision
exactly current+1. `command` is an exact AX-PRJ-009-valid record whose base/result
revisions and SHA-256 hashes equal the canonical current/next project bytes.

The function synchronously acquires the private workspace operation fence, clones and
validates all caller data, hashes both projects with the workspace adapter, and detects
workspace replacement during awaits. With no persistence store it atomically publishes
the cloned in-memory project and returns `null`. With a read-only writer fence it rejects
without publication. With a writable session it calls AX-PRJ-022 and publishes the
in-memory project only after checkpoint publication/readback succeeds, returning the
frozen receipt. It releases the operation fence in `finally`.

Any foreign/closed/busy workspace, invalid/cyclic/accessor input, revision/identity/hash
divergence, command capacity, abort, storage, readback, writer-fence, or concurrent-head
failure leaves the observable workspace project unchanged. A durable-success/process-
crash interval is recovered from the published checkpoint head at next open.

Complexity O(current bytes + next bytes + command bytes), at most 67,108,864 bytes per
canonical project/command graph plus AX-PRJ-012 staging. Cold editor work only; forbidden
from frame callbacks. Compatibility: ES2022, Web Crypto adapter, IndexedDB adapter when
available.

## Modified-operation rule

AX-PRJ-027 `newWorkspaceProject` and AX-PRJ-028 `openWorkspaceProject` acquire the same
private operation fence and reject concurrent mutation. Their documented success and
failure ownership otherwise remain unchanged.

## Acceptance

- portable/no-store success and writable persisted success with exact bytes/receipt;
- read-only rejection and failure injection at hash, stage, readback, publish, abort;
- bad revision, UUID, previous/result hash, command schema/capacity, caller mutation;
- concurrent New/Open/commit rejection and fence release after every failure;
- restored checkpoint equals the committed project; full suite and Chromium evidence.

Acceptance completed 2026-08-07. Focused portable, real IndexedDB, read-only, digest
failure, concurrent-operation, close/reopen recovery, and exact-byte tests pass.
Chromium completed 30/30 commands at 0.5 ms median, 1.1 ms P95, and 1.6 ms maximum in
portable mode. The full suite contains 675 tests. The module is production-reachable so
the editor UI may adopt it, but no generated-scene button invokes it yet.
