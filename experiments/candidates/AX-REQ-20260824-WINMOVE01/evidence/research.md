# Windows durable atomic replace research

## Catalog and composition result

Catalog refresh was attempted first and stopped on the existing AX-AST-135 stale-evidence incident. Searches of the
last valid catalog and approved registry found no Windows native write-through move, replace, or namespace durability
adapter. The recorded discovery returned no approved near match. AX-TOOL-CAP-026–028 own lifecycle intent/result
journals, not platform filesystem semantics; AX-TOOL-FMT-001's atomic replacement does not expose or prove a
write-through Windows move. Pure Node composition therefore cannot satisfy the requested effect and budget.

## Primary sources

- Microsoft documents `MoveFileExW`/`MoveFileExA` with `MOVEFILE_WRITE_THROUGH` (`0x8`) as not returning until the
  file is actually moved on disk; for copy/delete moves the flush occurs after copying. `MOVEFILE_REPLACE_EXISTING`
  (`0x1`) permits file replacement subject to ACL requirements. Source:
  https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-movefileexa
- Microsoft documents `ReplaceFileW` as preserving replacement identity and metadata behavior, but explicitly marks
  `REPLACEFILE_WRITE_THROUGH` unsupported. It cannot be the durability primitive. Source:
  https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-replacefilew
- Microsoft documents `FlushFileBuffers` as writing all buffered information for a writable file handle to the
  device, while warning that frequent calls can be inefficient. Source:
  https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-flushfilebuffers
- Node documents `fsPromises.rename(oldPath,newPath)` with only two path arguments and no flags/options, while its
  file-writing APIs separately expose fsync/flush behavior. The public API cannot request `MOVEFILE_WRITE_THROUGH`.
  Source: https://nodejs.org/api/fs.html#fspromisesrenameoldpath-newpath

## Conclusions and cautions

The research supports a future governed Windows native-host adapter around `FlushFileBuffers` plus same-volume
`MoveFileExW(MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH)`. It does not prove that every filesystem, storage
device, remote share, filter driver, or hardware cache honors identical persistence semantics. ReplaceFile's
unsupported write-through flag must not be represented as supported. A power-interruption matrix and exact native
supply-chain review are mandatory before verification.

No native dependency was selected or installed. The current pure-Node EVIDAUTH1 path remains performance-gate-failed.
