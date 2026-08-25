# NTRENAME01 V3 experimental hardening result

V3 remains an isolated native recovery oracle. It is not a publication capability and carries no mutation authority.
The candidate has no authenticated governed launch-envelope mechanism. Candidate/tool hashes are therefore explicitly
`Claimed*` observations, the root probe is an unauthenticated preflight observation, and all session, permit, and receipt
shapes return `MutationAuthority: none-experimental-oracle` and `ProductionEligible: false`.

`NtOpenFile` now preserves exact returned NTSTATUS and IO status. Only `STATUS_NO_SUCH_FILE` (`0xC000000F`),
`STATUS_OBJECT_NAME_NOT_FOUND` (`0xC0000034`), and `STATUS_OBJECT_PATH_NOT_FOUND` (`0xC000003A`) mean absence. Every other
failure refuses acquisition or makes reconciliation foreign. The staged relative open uses native
`FILE_WRITE_THROUGH` (`0x2`), independently exposed by the ABI oracle. Consumed operation IDs remain in their session
for its lifetime. Dispatch reaps expired permits and sessions in deterministic permit-before-session order.

Root filesystem and serial information comes from the retained root handle through `GetVolumeInformationByHandleW`.
The full handle-derived 64-bit volume identity is compared as a decimal string, avoiding JSON precision and 32/64-bit
serial truncation. The exact root file ID is also compared. Because the supplied expected values are not authenticated,
these checks are TOCTOU/identity fences only and do not grant authority.

Eight focused hostile tests pass. Two locked disposable builds produced identical DLL SHA-256
`0de0129a142b502675d96ca3af0d3ff714cde2628b583f9312aa4d324f2e6de6`; full SDK, runtime, OS, command, source,
project, and lock provenance is in `build-receipt-v3.json`.

The unchanged performance budget still fails. Three repeats produced worst P95 7.6164 ms against 5 ms. Strict
power-loss durability is unproven. No verification, approval, adoption, production publication, or fresh lifecycle
transition is warranted.
