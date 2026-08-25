# Asset Library QoL Specifications

Status: approved implementation contract.

The Asset library filters records by case-folded whitespace-separated terms across
display name, durable ID, dependency IDs and editor tags. Filtering does not mutate
project asset ownership. Selection remains stable when visible or moves
deterministically to the first matching record.

`setAssetLibraryTags` (AX-APP-333) accepts an existing 32-hex asset ID and a frozen
array of 0..32 unique tags. Tags normalize to NFC lowercase, are 1..32 characters,
and match `[a-z0-9][a-z0-9._-]*`. It owns and sorts the result atomically. Tags are
editor metadata and are cleared when the import manager is replaced or UI closes;
project persistence remains an explicit follow-up.

`copyAssetLibrarySelectionDetails` (AX-APP-334) returns null without selection or
an independently frozen selected ID, tag list and declared dependency ID list.
The UI renders dependencies and a three-stage import progress bar: read,
validate/commit and activate. Completion or failure resets progress to zero.

The projectless Model Viewer publishes a bounded text-safe diagnostic overlay after
candidate adoption: root and first 128 hierarchy records, primitive/vertex/index
counts, material/image/sampler counts, maximum primitive radius and primitives with
normal-capable vertex layouts. Closing clears the overlay with the renderer owner.

`cancelAssetLibraryImport` (AX-APP-335) invalidates the active operation token,
clears file intent/progress and restores controls. Browser file reads cannot be
physically aborted, but late read/validation/activation completion cannot publish.
`copyAssetLibrarySourceName` (AX-APP-336) returns the last successfully imported or
reimported normalized browser filename for an asset, or null. Source names are
editor-session provenance and clear with import-manager replacement or teardown.

`importAssetLibraryFiles` (AX-APP-341) processes a frozen batch of 1..64 browser
files sequentially through the ordinary candidate-first import path and returns an
owned ordered receipt per file. Reimport requires exactly one file. Individual
failure does not discard prior successes or prevent later independent candidates.

`copyAssetViewerDiagnostics` (AX-APP-337) returns null before a model is active or
an independently frozen summary and warnings. Current warnings cover blend-mode
materials, missing normal-image references, zero-duration clips and clips without
channels. The parser remains authoritative for malformed-data rejection.

The Viewer timeline seeks the active clip over normalized 0..1 input using its
validated duration. Material-slot selection reports metallic, roughness and alpha
mode through text-safe output. Controls disable and clear when no corresponding
clip/material or when Viewer ownership closes.

AX-APP-344/345 publish tags and source provenance through canonical AX-PRJ-089/090
ProjectWorkspace Save/Open. AX-APP-346 renders a generation-bound selected-asset
dependency preview; AX-APP-347 consumes the separate unblocked confirmation,
releases source/tag ownership and refreshes selection. Selection changes invalidate
the pending confirmation.

`repairAssetLibraryDependency` (AX-APP-350) accepts a live Asset Library UI and
two distinct 32-lowercase-hex dependency IDs: one currently declared by the
selected asset and one existing replacement asset. It snapshots the import
generation, retains the selected source bytes, delegates topology and duplicate
validation to AX-ADB-055, and publishes only that candidate result. It rejects
missing selection, busy/closed UI, stale generations, unknown replacements,
non-dependencies, duplicate/cyclic topology and invalid IDs. Failure preserves
the prior catalog, source lease, selection, metadata and deletion preview.
Success invalidates any deletion preview, retains selection, refreshes dependency
details, and returns the committed generation as an integer in `[1, 2^53-1]`.
The operation performs one source digest/import candidate and allocates in
proportion to the selected asset source and its bounded dependency list.
