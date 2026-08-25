# NTRENAME01 isolated experimental result

Status: functional experiment; performance gate failed; not verification or publication evidence.

The disposable x64 .NET host successfully called `NtSetInformationFile(FileRenameInformation=10)` on the retained
staged handle with `FILE_RENAME_INFORMATION.RootDirectory` set to the retained destination-directory handle. The valid
case returned `NTSTATUS=0x00000000` and `IO_STATUS_BLOCK.Status=0x00000000`. Handle-relative reconciliation through
`NtOpenFile` proved the final file ID and SHA-256 equal to the staged object and proved the staged leaf absent.

The host uses a two-step in-memory authority. Acquire opens and retains the root plus staged write-through/delete handle,
fences volume, file ID, hash, and single-link state, and returns an opaque random authority ID. Publish atomically removes
that one-use ID before validation or mutation, then uses only retained root authority for prior/final relative opens.

Focused tests passed 5/5: valid publication, invalid-leaf consumption and replay refusal, stale-prior preservation,
ancestor substitution attempt, and hardlinked staged refusal. The ancestor directory rename was refused by Windows while
the directory handle was retained on this host; the test also supports a successful swap on hosts that permit it and
would verify mutation remains under the retained directory authority.

The full adapter benchmark includes both IPC requests, acquire/open/identity/hash, staged flush/revalidation, native
rename, and final reconciliation. After 50 warmups, 300 samples produced P95 6.2958 ms against the contracted 5 ms
budget. The benchmark therefore failed. The budget is not loosened and this candidate cannot advance to verified.

All `dotnet` intermediate and output paths were redirected beneath disposable OS temporary directories. The candidate
contains source, tests, benchmark runner, and evidence only. No strict power-loss durability is claimed or tested.
