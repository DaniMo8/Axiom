---
name: axiom-blender-authoring
description: Create or revise Axiom game assets in Blender, including models, materials, rigs, animation, scene assemblies, collision, LODs, cameras, lights, and VFX source content. Use for Blender content work that must preserve Axiom stable IDs and return through staged Asset review; do not use for changing the bridge implementation.
---

# Axiom Blender authoring

Blender is an external authoring worker. Axiom remains the authority for Asset identity, validation, references, publication, Scene placement, Play, and Build.

## Start

1. Read `AGENTS.md` and query Axiom for the current Project, Asset ID, generation, usages, and Problems.
2. Read [references/connection-and-roundtrip.md](references/connection-and-roundtrip.md).
3. Select only the reference needed for the task:
   - Models, materials, UVs, collision, LODs, baking: [references/model-production.md](references/model-production.md)
   - Rigs, skinning, actions, clips, shape keys: [references/rig-animation.md](references/rig-animation.md)
   - Prefab source, cameras, lights, markers, navigation and VFX source: [references/scene-assembly.md](references/scene-assembly.md)

## Required boundary

- Reuse the selected Asset ID. Never invent a replacement ID for an existing Asset.
- Preserve Axiom custom properties and subresource IDs. Names are editable labels, not identity.
- Work in metres and Blender Z-up; use the reviewed glTF Y-up export conversion.
- Inspect before changing. Make the smallest scoped change and validate in Blender.
- Export to the Axiom-owned job/output path with the task's explicit exporter recipe.
- Return a candidate only. Inspect the actual GLB, semantic diff, affected references, performance, and Problems in Axiom before explicit publication.
- Never edit `.axiom2`, generated standalone output, Axiom runtime state, or published Asset bytes directly.
- Never treat a successful Blender save/export or MCP response as an Axiom publication receipt.

Prefer the governed bridge. MCP may help inspect or execute Blender operations, but it is not publication authority. Do not send Project secrets or unrestricted host paths through Blender code. Do not use third-party asset generation or downloads unless the user requested them and provenance/license review is in scope.

## When Blender is unavailable

Continue with Axiom's direct GLB/glTF import, primitives/blockouts, material overrides, collider generation, rig mapping, clip metadata, prefab assembly, preview, and validation. State plainly that these fallbacks do not provide sculpting, topology/UV editing, weight painting, full rig creation, full keyframe authoring, or arbitrary baking.

If required behavior is absent, request a new Axiom capability. Do not bypass the validated command boundary with ad-hoc Blender or Project mutation.
