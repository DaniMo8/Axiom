# NTRENAME01 primary-source research

Status: research evidence only. No implementation or approval authority.

## Discovery and merge lineage

The governed discovery receipt found no approved handle-relative native rename capability. This request merges the problem
lineage, not code or authority, from two retained failures:

- `AX-REQ-20260824-WINMOVE01` verified staged bytes but closed the staged handle before `MoveFileExW`; the remaining path
  lookup could not preserve object or ancestor identity.
- `AX-REQ-20260824-WINHANDLE01` retained the staged and destination-directory handles. Its disposable oracle reproduced
  Win32 error 87 only for `SetFileInformationByHandle(FileRenameInfo)` with non-null `RootDirectory`; the same ABI buffer
  succeeded with `RootDirectory=NULL` and an absolute target. That absolute control is not an acceptable fallback.

Neither predecessor is approved, imported, overwritten, or treated as a dependency.

## Primary Microsoft boundary

Microsoft documents `NtSetInformationFile` in `ntifs.h` with a file handle, `IO_STATUS_BLOCK`, information buffer,
buffer length, and `FILE_INFORMATION_CLASS`. `FileRenameInformation` is class 10 and requires DELETE access on the file
handle. The documentation explicitly says user-mode callers use the `NtSetInformationFile` name.

Microsoft's `FILE_RENAME_INFORMATION` documentation defines the union containing `ReplaceIfExists`/`Flags`, retained
`RootDirectory`, byte-counted UTF-16 `FileName`, and the relative-name case. It states that rename remains within one
volume and describes opening `RootDirectory` for traverse/read-attributes while the target open requests write-data and
synchronize. This is the material distinction from the failing Win32 wrapper experiment.

Microsoft's file-system control documentation identifies common statuses including `STATUS_INVALID_PARAMETER`,
`STATUS_ACCESS_DENIED`, `STATUS_NOT_SAME_DEVICE`, `STATUS_OBJECT_NAME_INVALID`, `STATUS_OBJECT_NAME_COLLISION`, and
`STATUS_INFO_LENGTH_MISMATCH`. The candidate must preserve the returned `NTSTATUS` and `IO_STATUS_BLOCK.Status` as the
primary result. `RtlNtStatusToDosError` may produce a diagnostic Win32 number but cannot replace or broaden that result.

Primary sources:

- https://learn.microsoft.com/windows-hardware/drivers/ddi/ntifs/nf-ntifs-ntsetinformationfile
- https://learn.microsoft.com/windows-hardware/drivers/ddi/ntifs/ns-ntifs-_file_rename_information
- https://learn.microsoft.com/windows-hardware/drivers/ifs/rename-and-hard-link-processing
- https://learn.microsoft.com/openspecs/windows_protocols/ms-fscc/1d2673a8-8fb9-4868-920a-775ccaa30cf8

## Bounded compatibility and claims

The first experiment is x64 Windows 10 version 1607 or later, dynamically confirms the `ntdll.dll` export, records the
exact OS build, and accepts local NTFS only. It proves staged/destination directory volume and file identities before the
call and final identity/hash afterward. Remote, UNC, device, ReFS/FAT, cross-volume, reparse/mount ambiguity, hardlink
aliasing, unsupported builds, and asynchronous completion are refusal cases rather than inferred compatibility.

The staged file remains open with DELETE authority and `FILE_FLAG_WRITE_THROUGH`, and `FlushFileBuffers` is observed
before rename. Primary evidence does not establish that the namespace update survives power loss merely because
`NtSetInformationFile` returns success. Therefore this request claims at most handle-relative atomic namespace mutation
and observed write-through behavior. Strict crash/power-loss durability remains unavailable without separate evidence.

