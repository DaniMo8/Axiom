# Asset budget analysis specifications

## AX-ADB-056 — `analyzeAssetSceneBudget`

Input is a validated decoded glTF scene. Output is a frozen exact accounting of
retained typed CPU bytes, estimated uploaded geometry plus RGBA8 texture bytes,
draw calls, vertices, triangles, decoded texture pixels, animation keyframes and
skin joints. Every sum remains a non-negative safe integer; malformed ownership
or overflow rejects without publication. GPU bytes deliberately exclude driver
overhead and mip generation and are labelled estimated.

## AX-ADB-057 — `evaluateAssetSceneBudget`

Inputs are a frozen AX-ADB-056 report and positive safe-integer target ceilings.
Output is a frozen ordered list of stable human-readable violated dimensions and
an exact `withinBudget` boolean. Inputs are copied by value and never retained.

## AX-ADB-058 — `analyzeAssetArtifactBudget`

Inputs add exact positive source bytes, zero to sixteen strictly decreasing LOD
triangle counts, and an optional positive collision triangle count. Output owns
the AX-ADB-056 report, copied LOD counts, smallest-LOD coverage in integer
permille, collision complexity and stable missing/over-complex findings. A chain
with fewer than two levels and absent collision are findings, never silently
treated as successful zero-cost products.
