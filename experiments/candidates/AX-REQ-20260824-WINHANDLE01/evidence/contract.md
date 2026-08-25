# WINHANDLE01 contract

Status: contract only; no native implementation is authorized.

The adapter accepts an authenticated root authority plus already-open staged-file and destination-directory handles.
All handles are local regular filesystem objects with exact volume/file IDs. The destination is one NFC relative leaf:
no slash, backslash, colon, dot segment, alternate stream, device name, UNC or absolute syntax.

The adapter verifies root/directory ancestry and volume identity from handles, staged ID/hash, optional prior destination
ID/hash, hardlink non-aliasing, reparse/mount policy, one-use operation authority, and bounded versioned protocol before
effects. It calls `FlushFileBuffers` on the staged handle, rechecks identities, and calls
`SetFileInformationByHandle(FileRenameInfo)` on that same still-open handle with `ReplaceIfExists=true`,
`RootDirectory=destinationDirectoryHandle`, and the relative leaf.

Post-state reconciliation reopens the final leaf relative to the same directory authority and reports exactly:

- `prior`: original destination identity/hash remains and staged identity retains its original link;
- `published`: final destination identity equals the staged file identity and exact staged hash;
- `foreign`: every other state, including ambiguous link counts or inaccessible identity.

No consequential retry follows `foreign`. The receipt binds protocol/native-host versions, operation/root authority,
volume/directory/staged/prior/final identities and hashes, link observations, native result/error, and timing.

Durability classification is deliberately limited to `handle-race-resistant-atomic-namespace-replacement`. Microsoft
documents no write-through flag for this API. A separately reviewed directory/volume durability policy and destructive
power-interruption evidence are required before any strict power-loss durability claim. Without them the fallback is
refusal for EVIDAUTH1 or any other strict durable-publication consumer.
