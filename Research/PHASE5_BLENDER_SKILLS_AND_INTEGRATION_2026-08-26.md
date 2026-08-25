# Phase 5 Blender skills and integration research

Status: accepted design baseline

## Decision

Axiom will ship two agent skills, not a separate skill for every Blender discipline:

1. `axiom-blender-authoring` handles ordinary game-content work. It routes to focused references for model production, rig/animation, and scene assembly while enforcing one shared connection, stable-identity, fallback, staged-review and publication boundary.
2. `axiom-blender-bridge-development` handles engine work on discovery, compatibility, the Blender Extension, task/result packages, workers, diffs, recovery and Asset publication.

This split prevents two common routing failures: ordinary content agents accidentally entering engine governance, and specialist modeling/animation skills omitting the same Asset identity and publication rules.

## Capability ownership

| Capability | Blender owns | Axiom owns |
|---|---|---|
| Model/UV/material source | topology, UVs, source material graph, authored textures | Asset ID, supported runtime material, validation and publication |
| Rig/animation | bones, weights, deformation and source curves | semantic roles, overrides, state flow, runtime verification |
| Prefab source | reusable hierarchy, sockets, source cameras/lights | Scene placement, components, references and undo |
| Collision | authored collision geometry | body policy, layers, material behavior and Scene binding |
| Navigation | source geometry and optional markers | walkable policy, bake, links and runtime navigation |
| VFX/simulation | source setup or baked product | supported runtime emitter/product and performance policy |
| LOD/bake | source operation | recipe identity, derived generation, budgets and stale state |

## Primary-source findings

- Blender's Extension system requires a manifest, semantic version, supported Blender range and explicit reasons for permissions. Legacy add-ons are deprecated; Axiom should package a self-contained Extension and request file access only when needed.
- Blender aims for three stable releases per year, including one two-year LTS. LTS backports are intended not to change Python API, blend compatibility or output. Axiom should therefore qualify tested major/minor LTS lanes rather than accept every future release.
- The glTF exporter carries custom properties as extras and supports cameras, punctual lights, meshes, materials, skins, morphs and animation. Export options remain part of the task recipe because behavior changes across animation modes and Blender versions.
- Blender 4.4 introduced slotted actions and changed glTF animation grouping behavior. Agents and the Extension must handle action slots explicitly.
- Portable glTF animation covers object transforms, pose bones and shape-key values. Material, light and physics animation requires an Axiom representation or an honest source-only/baked fallback.

Official references:

- https://docs.blender.org/manual/en/4.5/advanced/extensions/getting_started.html
- https://docs.blender.org/manual/en/4.5/advanced/command_line/extension_arguments.html
- https://docs.blender.org/manual/en/5.1/addons/import_export/scene_gltf2.html
- https://docs.blender.org/api/current/
- https://developer.blender.org/docs/handbook/release_process/release_cycle/
- https://developer.blender.org/docs/handbook/release_process/lts/

## Integration sequence

Implement Phase 5 in dependency order: skills and facade vocabulary; exact compatibility discovery; Extension packaging and identity coverage; authenticated task/result and durable worker queue; semantic diff and Asset transaction adapter; focused creator UI; Blender-version and failure-injection acceptance matrix.

MCP remains useful for interactive inspection and bounded authoring commands. It does not authenticate Axiom publication, and generic code execution must never receive unrestricted filesystem, network or Project authority.
