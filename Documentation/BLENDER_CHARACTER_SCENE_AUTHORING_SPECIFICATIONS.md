# Blender character and scene authoring

Status: production — `axiom.blender-scene/1`

The pool and downhill prototypes established that successful GLB decoding is not enough: a scene can load while its camera points away from content, animation names can be unusable, character rigs can be incompatible, decoded textures can exhaust the browser budget, and invalid cosmetic particles can hide an otherwise healthy world.

## Production workflow

1. Start from Axiom's empty ground-level reference grid. Weather and models remain opt-in.
2. In Blender, work in metres and Z-up. Export through the bridge to glTF Y-up and preserve stable `axiom.*` entity IDs.
3. For characters, validate skin weights and skeleton signatures first. Map required semantic roles such as idle, walk, jump, dive, swim and get-out across the whole selection with `compileCharacterAnimationRoleMap`. A missing, ambiguous or incompatible mapping blocks atomic publication.
4. Run `assessBlenderSceneReadiness` before importing or patching. Errors include stable identity gaps, unsupported axes, absent skins/clips/cameras, degenerate bounds, decoded-image overflow and invalid particle definitions. Each finding includes a corrective action.
5. Preview the real Axiom runtime at the supported aspect ratios. The camera must frame complete animated bounds rather than a static mesh origin. Only then commit the digest- and revision-fenced Blender patch.

## Character animation rules

- Gameplay refers to semantic roles, never exporter-generated action names.
- Multi-character publication is atomic: every selected asset resolves every required role.
- Equal skeleton signatures are required for shared role-map publication. Retarget incompatible rigs into owned derived assets before retrying.
- Root motion, loops, transition blends and events remain authored in Axiom's animation override/state-graph layers; Blender remains the deformation and source-animation authority.
- Animation acceptance uses visible start/mid/end poses and runtime transitions. Clip counts or labels alone are insufficient.

## Scene creation rules

- An intentional empty scene is valid and contains only the reference grid.
- A complete playable scene must have visible non-degenerate bounds and an authored camera. Authored lighting is recommended; fallback lighting produces a warning rather than hiding the world.
- Decoded image pixels are budgeted before upload. Reuse and resize textures instead of relying only on compressed file size.
- Particle definitions are validated independently of the world so a cosmetic error cannot silently erase scene presentation.
- Stable IDs, Blender revision, prior/current GLB digests and changed-object receipts remain the round-trip identity boundary.
