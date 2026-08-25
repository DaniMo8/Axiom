# WINMOVE01 independent review blockers

Status: failed experiment; not eligible for verification.

## Fundamental race

The candidate verifies the staged file through a handle, closes that handle, then calls path-based `MoveFileExW`.
Another actor can replace the staged pathname between close and `MoveFileExW`. Post-state hashing can detect some
substitutions only after consequential mutation; it cannot prove that the verified identity was the object moved.
The current Win32 path call therefore cannot satisfy the contract's race-resistant identity fence. This is not
solved by additional prechecks, hashes, receipts, or benchmarks.

## Protocol and authority gaps

- The JSON-line protocol is not exact-shape, version-negotiated, size-bounded, or root-scoped.
- Operation IDs are not durably one-use, and errors do not always correlate to the requested operation.
- Same drive-letter/path root is not authoritative volume identity and does not exclude mounted folders, UNC paths,
  remote filesystems, or volume substitution.
- Successful post-state proves bytes but does not publish the destination's final file identity.
- There is no explicit read-only `reconcile` command returning exactly `prior`, `published`, or `foreign`.
- Malformed/oversize frames, replay, termination, ACL/sharing violations, hard links, mounted volumes, swaps, and
  destination replacement are not comprehensively tested.
- A resident JSON-line worker contradicts the contracted allocation policy of “no resident worker”. Changing that
  contract after the request reached experimental cannot be done by silently editing request bytes or evidence.

## Required lawful next decision

The governed lifecycle has no `experimental -> contracted` transition. A replacement request or another explicitly
governed contract-amendment authority must decide whether a bounded resident worker is permitted and must select a
Windows primitive/protocol capable of preserving verified object identity through namespace publication. Until then,
WINMOVE01 remains experimental failure evidence. No further candidate transition is justified.

Generated `.dotnet`, `bin`, and `obj` outputs were moved out of candidate authority to
`Archive/2026-08-24/WINMOVE01-generated-build-outputs`. They are recoverable but non-authoritative.
