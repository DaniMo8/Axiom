# Material factor override specifications

## AX-APP-388 — `setSceneMaterialFactorOverride`

Inputs are a live renderer, existing material slot, nullable RGBA factor in 0–1,
metallic/roughness in 0–1, and finite emissive RGB in 0–100. A null base color
clears the complete nine-float override. Output is void. Values copy into a fixed
renderer-owned Float32 table; the immutable decoded glTF material and texture
ownership are never modified. Submission selects the override atomically per
material while retaining original immutable texture/sampler references.
