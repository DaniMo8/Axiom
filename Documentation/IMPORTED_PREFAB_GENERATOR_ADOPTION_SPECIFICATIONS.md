# Imported prefab generator adoption specifications

Status: APPROVED  
Version: 1.1.0  
Updated: 2026-08-07

Research: `../Research/IMPORTED_PREFAB_GENERATOR_ADOPTION_RESEARCH.md`.

## Revised AX-APP-066 — `initializeIndoorGeneratorIntegration`

Adds optional `IndoorPrefabSourceProvider: () => Promise<Readonly<{sourceKey:string,
displayName:string,scene:DecodedGltfScene}> | null>`. The returned wrapper must be
frozen; source key is lowercase 32-hex and display name is valid bounded Unicode. The
provider transfers exclusive decoded-scene/image ownership on fulfillment. Null
selects the blockout fallback. Integration closes every transferred image if source
planning rejects before ownership adoption.

Prefab Preview exclusively executes AX-AST-011/AX-GEN-024/018/012/025/026 with
candidate-first cleanup. The preview publisher receives final renderer ownership.
Integration retains semantic/assigned/compiled owners only after successful publish.
Repeated preview releases the previous compiled owner only after replacement succeeds.

Prefab Save executes AX-GEN-021 and AX-PRJ-031 using the retained exact source key,
compiled owner, fresh UUIDv7 scene/command IDs, and current workspace. Blockout Save
continues AX-GEN-017. A mismatched/missing/reimported durable source rejects rather
than silently substituting geometry.

## Acceptance

The production vertex and selection-outline shaders already transform normals by
the inverse transpose of the complete model-skin matrix. Consequently rigid,
instanced, and skinned affine nodes may contain finite positive, negative, or
non-uniform scale. Singular matrices remain governed by the existing glTF node and
matrix validation rules; no CPU normal matrix or per-instance allocation is added.

All research gates plus full suite, governance, real-browser pixels/context restore,
standalone direct-file load, and documentation are mandatory before approval.

## Verification evidence

Focused hostile and integration tests cover candidate replacement, publisher
failure, transferred-image closure, exact save payloads, and negative non-uniform
renderer transforms. In Chromium, `material-fixture.glb` produced 128 prefab rooms,
768 nodes, 640 primitive instances, 361 visible instances, two decoded images, and
23,873 non-background pixels in 332.8 ms including an intentional WebGL context
loss and successful restoration. The full repository and standalone gates remain
the final release check for this revision.
