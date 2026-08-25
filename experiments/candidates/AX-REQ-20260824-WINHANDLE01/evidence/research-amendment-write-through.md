# WINHANDLE01 research amendment: write-through staged handle

This evidence is append-only and does not replace `research.md` or `contract.md`.

Microsoft's CreateFile documentation states that `FILE_FLAG_WRITE_THROUGH` causes NTFS to flush metadata changes, including rename operations, resulting from requests processed on that handle. The experiment therefore opens the staged file with `FILE_FLAG_WRITE_THROUGH` and performs `SetFileInformationByHandle(FileRenameInfo)` on that same still-open handle after `FlushFileBuffers`.

This strengthens the Windows/NTFS design but is not evidence of survival across power interruption. Filesystem type, device caches, hardware behavior, and directory-entry persistence remain subject to destructive crash/restart verification. The experiment must report `write-through-handle-observed-not-power-loss-proven`; strict durable-publication consumers still decline it.

Primary source: https://learn.microsoft.com/windows/win32/api/fileapi/nf-fileapi-createfilew
