# Asset Lifecycle Safety Specifications

Status: approved implementation contract.

`previewImportedAssetDeletion` (AX-ADB-051) accepts a live import manager and an
existing 32-hex asset ID. It returns a frozen preview containing the exact catalog
generation and sorted direct dependents. `blocked` is true whenever deletion would
orphan a declared dependency. This tranche deliberately provides no delete commit;
callers must not infer permission from a stale preview.

`inspectAssetReimportConflict` (AX-ADB-052) accepts the expected catalog generation
and 64-hex source hash captured when editing began. It returns a frozen comparison
against the current record. Generation or source mismatch sets `conflict`; it does
not mutate or automatically overwrite either version.

`removeAssetCatalogRecord` (AX-ADB-053) removes an unreferenced record at an exact
generation. `deleteImportedAsset` (AX-ADB-054) consumes a frozen, unblocked current
preview, removes the catalog record and releases its retained source lease. Stale,
referenced, foreign, or missing-source candidates reject without partial deletion.

`repairImportedAssetDependency` (AX-ADB-055) replaces exactly one declared edge at
an expected generation, requires both the old edge and replacement asset, rejects a
duplicate edge, and reimports from the retained owned source. The ordinary import
candidate recomputes dependency artifact keys and topology before atomic adoption;
cycle, capacity, digest or generation failure preserves the prior record/source.
