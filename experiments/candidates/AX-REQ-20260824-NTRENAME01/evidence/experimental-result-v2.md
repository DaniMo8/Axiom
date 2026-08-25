# NTRENAME01 hardened v2 experimental result

The isolated Windows x64 experiment passes seven focused tests. It proves exact ABI and NTSTATUS classification
oracles, bounded schema and handshake binding, fixed local NTFS/root reparse probes, staged and prior relative opens,
retained-prior class-65 replacement, create-new class-10 publication, one-use/replay and duplicate-operation refusal,
staged-race detection, hardlink refusal, expiry, correlated errors, shutdown, and complete final/prior/staged-link
reconciliation.

Two disposable locked restores followed by `build --no-restore` produced identical DLL SHA-256
`355546d09d9cc2ded8f66a3ebcc8631f6ef9ed5790f0538021ef4187bf5cbffa`. All build directories were outside the
candidate and removed.

The repeated full-adapter benchmark alternated create and retained-prior replacement. Across three repeats of 300
measured samples after 50 warmups each, worst P95 was 8.7248 ms against the unchanged 5 ms budget. P50/P95/P99/max are
preserved in `benchmark-v2.json`.

Result: useful experimental evidence only. Verification is blocked by the failed performance budget and absence of a
strict power-loss durability proof. The host claims observed write-through only.
