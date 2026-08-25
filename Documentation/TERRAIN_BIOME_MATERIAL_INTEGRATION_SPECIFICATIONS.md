# Terrain biome material integration specifications

Status: APPROVED production integration.

`applyTerrainChunkBiomeMaterial` (AX-TER-036) requires an open terrain product,
matching live World/chunk handle and open procedural biome graph. It copies the
chunk's integer heights, derives bounded per-sample slope from central differences
and World spacing, and bakes AX-TER-033 RGBA pixels directly into the product's
owned base-color image before renderer publication. Mismatched chunks, closed
owners or malformed image storage fail before pixel baking. Scratch memory is
O(resolution squared) and output length is exact.

`replaceOutdoorTerrainBiomeGraph` (AX-APP-385) compiles a complete graph candidate
before swapping the outdoor preview authority, destroys the prior graph, advances
the generation and marks the 3D preview for republish. Production invokes it only
after project persistence succeeds and during validated initial/Open rehydration.
Every LOD-approved terrain product applies the active graph before the publisher
receives it; the material path therefore cannot bypass collision or LOD gates.
