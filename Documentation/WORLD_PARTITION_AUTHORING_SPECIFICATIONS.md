# World partition authoring specifications

Status: APPROVED production integration.

`paintWorldPartitionLayer` (AX-WLD-052) accepts a frozen partition definition,
finite focus X/Z, radius 0..1,000,000 and an enabled layer ID. It uses exact
circle-to-axis-aligned-cell distance to replace the layer of every intersecting
cell, independently owning the changed definition. Invalid inputs or a stroke
that changes no cells fail without changing the source. Complexity is O(cells).

`composeWorldPartitionPortals` (AX-WLD-053) validates 0..65,536 frozen unique
portal records between two distinct existing cells and returns frozen stable
bidirectional adjacency. Duplicate IDs, self-links and missing cells fail without
partial output. Duplicate cell-pair portals deduplicate adjacency intentionally.

`resolveWorldPartitionReferences` (AX-WLD-054) accepts unique loaded-cell and
available-entity ID lists. References owned by unloaded cells are reported as
`unloadedEntityIds`; references in loaded cells but absent from the available
authority are `missingEntityIds`. Both lists are deduplicated, sorted and frozen.
Unknown loaded cells or duplicate inputs fail before output. This prevents an
ordinary streamed-out reference from being misreported as broken content.

The visible partition panel applies AX-WLD-052 using its focus/radius and chosen
data layer before compiling and querying the preview. Portal adjacency and entity
availability remain authority outputs for later viewport and Problems consumers.
