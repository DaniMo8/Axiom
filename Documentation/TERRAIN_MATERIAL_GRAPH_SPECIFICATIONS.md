# Terrain material graph specifications

Status: APPROVED production integration.

The World > Terrain panel owns a visible material graph canvas and native controls
for tint, roughness, metallic, normal strength, bake resolution and terrain LOD.
The same `requestTerrainMaterialBake` command used by the Bake button is public to
automation. It rejects concurrent requests and returns a frozen receipt containing
the effective resolution, LOD, pixel count, total byte count and PBR factors.

`compileProceduralTerrainMaterial` (AX-TER-041) validates an immutable material
candidate before any output changes. `bakeProceduralTerrainMaterial` (AX-TER-042)
writes independent base-color, occlusion/roughness/metallic and tangent-normal
RGBA channels. Effective resolution is selected explicitly by the UI from the
base-resolution/LOD pair; invalid or non-power-of-two products fail before writes.
Callers own every output buffer. AX-TER-043/044 copy and release authority exactly.

`commitWorkspaceTerrainMaterial` (AX-PRJ-111) journals the accepted definition as
the unique `axiom.terrain-material`/`AXTERMAT1` World entry. AX-PRJ-112 validates
and independently restores it after Open. Production restores both visible fields
and the active renderer material, while a successful bake publishes the journaled
definition and then applies its tint, metallic and roughness to the live renderer.
Normal-map bytes remain a caller-owned baking product for export or future texture
residency; their presence is reported, not represented as a resident GPU texture.

Failures preserve the prior project entry. Closing the panel command owner removes
its listener, clears its publisher and canvas, and makes later requests fail.
