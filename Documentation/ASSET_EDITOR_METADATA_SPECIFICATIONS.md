# Asset Editor Metadata Specifications

Status: approved implementation contract.

Asset editor metadata is portable project-side authoring data, separate from source
bytes and derived artifacts. A record contains an existing 32-hex asset ID, sorted
unique editor tags and a nullable normalized source filename. It never grants file
system access or claims the source still exists.

`encodeAssetEditorMetadata` (AX-PRJ-087) accepts a frozen sorted array of 0..4095
records. Tags are 0..32 canonical lowercase values accepted by the Asset library;
source names are null or NFC strings of 1..255 code points without controls. It
returns canonical UTF-8 bytes bounded to 2 MiB.

`decodeAssetEditorMetadata` (AX-PRJ-088) defensively decodes exactly format
`AXASSETMETA1`, validates all capacities and returns independently frozen records.
Unknown, duplicate, unsorted or malformed fields reject without partial output.

AX-PRJ-089 commits the canonical metadata as the single
`axiom.asset-editor-metadata` Data entry through a revisioned checkpoint-first
workspace command with exact inverse. AX-PRJ-090 returns null when absent or an
independently decoded entry ID and records. Save/Open therefore uses ordinary
project authority rather than browser editor preferences.
