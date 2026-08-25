# atomic workspace adoption research

Status: RESEARCH COMPLETE — IMPLEMENTATION NOT STARTED  
Updated: 2026-08-07

## Existing guarantees and gap

AX-PRJ-012 already stages canonical bytes, reads them back, re-hashes them, and changes
the generation head with compare-and-swap. AX-PRJ-021/022 bind that commit to the
multi-tab writer fence. AX-GEN-008–011 already produce exact before/after bytes and a
journal-valid command. The workspace, however, has no governed operation that joins
those guarantees; assigning its in-memory project before persistence could expose a
change that storage rejected, while assigning after persistence without an operation
fence permits concurrent New/Open to replace the workspace during the await.

## Selected protocol

1. Acquire a synchronous workspace operation fence; New, Open, and command commit are
   mutually exclusive.
2. Canonically clone the proposed project and validate the command in a one-entry,
   64 MiB journal rooted at the current project digest.
3. Hash current and proposed canonical bytes and compare both command hashes and exact
   consecutive revisions.
4. If IndexedDB is unavailable, publish only the in-memory canonical project and report
   `null` persistence receipt. If a store exists but this tab is read-only, reject.
5. For a writable session, publish and read back the checkpoint first. Only after the
   durable head succeeds does the workspace expose the new project. Release the fence
   in `finally` on every path.

This ordering gives failure atomicity for the observable workspace. A crash after the
durable head changes but before the in-memory pointer changes is recovered from the new
head on restart; it does not corrupt durable state. This is preferable to an in-memory
first protocol, whose failed persistence would require a second rollback that could
also fail.

## Rejected alternatives and novel observation

- A distributed transaction across IndexedDB, editor UI, GPU scene owners, and DOM is
  impossible because the latter are not transactional resources. Axiom therefore uses
  **durability-first, publication-last** and treats later scene-owner replacement as a
  separately rollbackable generation-fenced handoff.
- Reusing the UI's `busy` flag is rejected: it is presentation state and cannot protect
  direct API callers or tests.
- Appending to a long-lived journal before checkpoint is rejected until workspace owns
  journal recovery. The command is fully validated now; durable journal retention is a
  subsequent checkpoint-cutoff milestone.

## Gates

Failure injection covers both hashes, journal validation, every checkpoint stage,
concurrent New/Open/commit, read-only and unavailable persistence, abort, exact recovery,
and operation-fence release. No application integration occurs until those pass.

