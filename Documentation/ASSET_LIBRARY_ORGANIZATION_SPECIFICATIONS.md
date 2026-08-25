# Asset library organization specifications

## Revised AX-PRJ-087/088 metadata format

AXASSETMETA2 adds a nullable normalized folder path, favorite boolean, and trashed
boolean to every stable asset ID. Folder paths contain one to four 1–64 scalar
segments separated by `/`; control characters, padding and empty traversal
segments reject. The decoder accepts AXASSETMETA1 and supplies null/false/false,
so existing projects migrate without an eager rewrite. Encoding always emits v2.

## AX-APP-387 — `setAssetLibraryOrganization`

Inputs are a live Asset Library owner, existing 32-hex asset ID, nullable valid
folder, favorite boolean, and trashed boolean. Validation completes before the
maps/sets change. Output is void; the visible filtered selection is refreshed.
Trash is recoverable editor metadata and does not remove source/catalog ownership.
The ordinary AX-APP-344 → AX-PRJ-089 Save path persists every field.

## AX-ADB-059 — `findDuplicateAssetSources`

Inputs are a live import manager, 1–268,435,456 caller bytes and SHA-256 adapter.
The function hashes an owned copy, rejects catalog generation drift during the
await, and returns a frozen sorted list of catalog IDs with the exact source hash.
It never reserves a source or mutates the catalog. The visible import path rejects
matches unless the user explicitly enables the reviewed duplicate control;
reimport of the selected stable ID remains exempt.
