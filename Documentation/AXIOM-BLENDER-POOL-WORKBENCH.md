# Axiom + Blender pool workbench

This is an integration reference, not a home-screen demo or game. It proves that two unrigged source humanoids can become a detailed, semantically annotated pool scene that Axiom can decode and validate.

## Rebuild and outputs

Keep Blender MCP connected and execute `tools/blender/build_axiom_pool_workbench.py` inside Blender. It creates a separate `Axiom_Pool_Workbench` scene and does not replace unrelated open scenes. Outputs are the editable `assets/workbench/axiom_pool_workbench.blend` source of truth and regenerated `assets/workbench/axiom_pool_workbench.glb` interchange artifact.

The original `game1.glb` and `game2.glb` prototype inputs have been retired. The governed outputs in `assets/workbench/` preserve the accepted workbench and character evidence. The prototype supplied deterministic spatial weights and a compact semantic skeleton, then authored Idle, Walk, Dive, Swim and GetOut clips; its generated weights and poses still require an animator's deformation review before production use.

## Axiom contract and conventions

`src/integration/blender-pool-workbench.ts` describes the dry-deck → starting-block → swim-lane → pool-edge journey. It validates two skins, all ten actor/clip combinations, and required environment/navigation markers. A label alone is insufficient evidence. Custom properties use `axiom.*` glTF extras; names are stable semantic handles; dimensions use metres and Z-up; dry and swimming navigation are separate surfaces joined by explicit links; GLB is regenerated rather than hand-edited.

## Programmer feedback

1. Add an Axiom Blender panel with Validate, Preview in Axiom and Export changed selection, with errors linked to Blender objects.
2. Define versioned `axiom.blender-scene/1` extras for identity, components, collision, navigation and animation roles.
3. Add round-trip identity and bidirectional selection so changes update entities instead of duplicating them.
4. Add clip-role mapping and preview for loops, root motion, transition poses, missing tracks and rig compatibility.
5. Add rig diagnostics: unweighted vertices, excessive influences, deformation heatmaps and a test-pose carousel.
6. Add water/deck navigation surfaces with dive, ladder and climb-out link gizmos and Axiom path preview.
7. Support incremental patches instead of full GLB reloads after small edits.
8. Show decoded-image, triangle, joint, animation-key and CPU/GPU memory budgets before export.
9. Generate weight-preserving LOD/decimation; these source characters are much denser than this scene needs.
10. Bind animation state templates to semantic roles rather than exporter-generated names.
11. Show Blender revision, GLB digest, Axiom import receipt and validation status together.
12. Add a non-technical MCP/units/axes/export-path round-trip onboarding wizard.
