# Scene assembly

- Blender may author reusable prefab/source hierarchy, sockets, source cameras/lights and presentation markers. Axiom owns Scene placement, gameplay components, authoritative physics, navigation policy, AI, triggers and Data.
- Preserve stable node IDs through rename, reorder, parenting and duplication. Assign new IDs only through the task's approved allocator.
- Validate complete animated bounds and intentional camera framing, not only static origins.
- Export supported punctual lights and cameras explicitly. Verify their real Axiom rendering; Blender viewport appearance is not runtime evidence.
- Navigation meshes, walkable areas and off-mesh links are reviewed Scene data. Blender geometry/markers may be source input, but baking and publication remain Axiom commands.
- Particle, geometry-node and simulation output requires an approved portable representation. Otherwise bake a reviewed supported product or report that the effect is source-only.
- Publishing a prefab Asset and placing it in a Scene are separate reviewed operations.
