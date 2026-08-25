# Bridge architecture and research baseline

The target bridge consists of installation discovery, exact compatibility negotiation, immutable task planning, a durable job store, bounded worker launch, authenticated result verification, semantic Asset diff, ordinary Asset transaction publication, and restart reconciliation.

Initial qualification should focus on maintained Blender LTS lanes actually tested by Axiom. Blender Extensions require a manifest and explicit permission reasons. The glTF exporter supports extras, cameras, punctual lights, skins, morphs and animation, but option interactions and animation behavior vary by version. Treat exporter recipes and compatibility matrices as versioned Axiom data.

The Phase 5 target lanes are Blender 4.5 LTS and 5.2 LTS. Other detected versions remain degraded or untested until their own real matrix passes. See `Documentation/BLENDER_COMPATIBILITY_MATRIX.md`.

Primary references:

- Blender Extension creation: https://docs.blender.org/manual/en/4.5/advanced/extensions/getting_started.html
- Blender Extension command line: https://docs.blender.org/manual/en/4.5/advanced/command_line/extension_arguments.html
- Blender Python API: https://docs.blender.org/api/current/
- Blender glTF exporter: https://docs.blender.org/manual/en/5.1/addons/import_export/scene_gltf2.html
- Blender release cycle: https://developer.blender.org/docs/handbook/release_process/release_cycle/
- Blender LTS policy: https://developer.blender.org/docs/handbook/release_process/lts/

Repository design evidence:

- `Research/R9_BLENDER_CONTENT_PIPELINE_PROGRAMMER_AUDIT_2026-08-24.md`
- `Research/R9_BLENDER_CONTENT_PIPELINE_UX_DESIGN_2026-08-24.md`
- `Research/BLENDER_STAGED_PULL_AUTHORITY_RESEARCH_2026-08-24.md`
- `Documentation/AXIOM_BLENDER_BRIDGE_SPECIFICATION.md`
