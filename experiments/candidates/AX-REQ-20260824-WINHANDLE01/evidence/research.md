# WINHANDLE01 handle-relative rename research

This request replaces, but does not erase, `AX-REQ-20260824-WINMOVE01`. WINMOVE01 proved that closing a verified
source handle before path-based `MoveFileExW` leaves a pathname/object substitution race. Its evidence remains intact.

Microsoft documents `FILE_RENAME_INFO` as the rename input used with `SetFileInformationByHandle`. The structure
contains `ReplaceIfExists`, a `RootDirectory` handle used when the new name is relative, a byte length, and the UTF-16
name. Source: https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_rename_info

Microsoft documents `SetFileInformationByHandle(FileRenameInfo)` as changing information for the file identified by
the supplied handle and requiring appropriate access. The API documentation exposes no write-through option and no
statement that rename namespace metadata has reached persistent media when it returns. Source:
https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-setfileinformationbyhandle

Microsoft documents comparing volume serial number and file index returned from handle information to determine
whether two paths identify the same target. This supports handle-derived file and volume fences rather than drive-letter
comparison. Source: https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-getfileinformationbyhandle

Conclusion: keeping the staged handle open and resolving one relative leaf beneath a verified directory handle can
address WINMOVE01's path substitution race. Primary documentation does not establish write-through rename durability.
`FlushFileBuffers` can establish staged-data durability before rename, but no reviewed source found in this pass proves
that it flushes subsequent namespace metadata for `SetFileInformationByHandle`. Strict power-loss durability therefore
remains unproven and must not be claimed.
