# Material override artifact specifications

## AX-ADB-060/061

`encodeMaterialOverrideArtifact` accepts a frozen normalized 1–255 scalar source
name and zero to 4,096 strictly increasing material-slot records. RGBA and
metallic/roughness use 0–1; emissive RGB uses 0–100. It returns canonical
AXMATOVR1 bytes within 1 MiB. `decodeMaterialOverrideArtifact` copies hostile
bytes, enforces the exact envelope/record fields and domains, and returns an
independently owned deeply frozen artifact. Invalid or unordered records publish
nothing.
