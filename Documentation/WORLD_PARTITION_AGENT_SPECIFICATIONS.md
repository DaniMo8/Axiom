# World Partition agent specifications

AX-APP-414 `applyWorldPartitionPreview` accepts a live partition UI, frozen authored
definition and frozen query. It compiles and queries the candidate before replacing
the retained preview, destroys the prior owner only after success, and returns a
frozen cell count, exact streaming cell IDs and saturation flag. Preview and Paint
controls call this boundary; invalid definitions preserve the prior preview.
