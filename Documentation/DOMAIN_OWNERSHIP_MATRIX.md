# Axiom domain ownership matrix

Status: Rewrite design authority  
Version: 1.0.0

The ownership test is: **reusable content is Asset; placed instances and spatial intent are Scene; cross-scene behavior and player rules are Game; structured durable values are Data**. Project coordinates transactions but does not become a fifth authoring domain.

| Capability | Game owns | Scene owns | Asset owns | Data owns |
|---|---|---|---|---|
| Particles and VFX | Trigger policy, authoritative versus cosmetic contract, accessibility/quality policy | Placed emitters, transform, bounds, overrides, weather instances | Reusable effect, emitter, material, texture/flipbook and mesh definitions | Optional typed tuning curves and effect tables |
| Physics | Fixed-step/gravity policy, collision matrix, controller and simulation rules | Bodies, colliders, joints, triggers, static collision placement | Collision meshes/hulls, cooked products and physical materials | Optional damage and surface-response tables |
| Cameras | Follow/FPS/orbit logic, player binding, blends and cinematic activation | Camera entities, projection, transform, clipping and default placement | Reusable rig presets, LUTs and overlays where appropriate | Optional shake/tuning curves |
| Lighting | Gameplay/time/weather behavior and quality policy | Light entities, environment lighting, probes, fog and authored shadow settings | HDRIs, cookies, profiles, lightmaps and derived bake products | Day/night curves, palettes and weather tables |
| Navigation | Agent profiles, abilities, path requests, following, avoidance and AI goals | Walkable intent, surfaces, areas, modifiers, links, obstacles and tile provenance | Derived nav blobs as immutable bytes; optional reusable agent resources | Area costs and unit/faction traversal modifiers |

## Important separations

- Cosmetic GPU particles never produce gameplay hits. An authoritative Game or physics receipt may trigger VFX, never the reverse.
- Physical material defaults belong to Assets, instance overrides belong to Scenes, and global solver policy belongs to Game. Runtime dense handles are never persisted.
- Cinematic sequencing belongs to Game; the cameras it activates belong to Scenes.
- Renderer quality may reduce shadow work without rewriting authored light values.
- Walkable paint and volumes are authored Scene truth. A navmesh is a derived product tied to the Scene revision, geometry/physics hashes, and agent profile.

## Dependency and transaction direction

Assets and Data are independent roots. Scenes reference Assets and Data through stable typed IDs. Game references Scenes, Assets, and Data through stable typed IDs. No domain imports another domain's mutable store.

Cross-domain changes use the project coordinator: prepare candidates in their owning domains, validate the complete reference snapshot, then publish atomically with rollback. Creation publishes Assets/Data before Scene before Game. Deletion checks dependants in reverse and requires an explicit repair plan; it never silently cascades.

The runtime compiler is an internal composition layer. It resolves immutable snapshots from all four domains into dense runtime handles and owns teardown. It is not exposed as a fifth workspace.

