# Axiom Blender bridge

## Availability and connection

Blender is optional. Axiom must not report it as connected merely because add-on files exist. Confirm Blender 4.3 or newer, install and enable the packaged extension, then use the authenticated bridge on port 9876. A connection failure, version mismatch, disabled add-on or rejected task is a visible Asset Problem and leaves the last accepted Asset generation unchanged.

Every task binds one stable Asset ID, expected Asset generation, one-use task ID, requested operation and workspace-owned output path. Preview the returned receipt and GLB before adoption. Commit creates a new derived generation; it never replaces the Asset ID or silently mutates prior source bytes.

Connected work covers mesh export, scene assembly, rigging, skinning and authored animation. If Blender is unavailable, use direct GLB/glTF import, Axiom primitives/blockouts, material overrides, collider generation, rig mapping and animation clip metadata. These fallbacks do not provide sculpting, weight painting, production rig creation or full keyframe authoring.

The Axiom Workbench add-on at `tools/blender/axiom_workbench_addon.py` is the
authoring boundary for `axiom.blender-scene/1`. Install it through Blender's
Add-ons preferences or execute it through the connected Blender MCP server.
The ready-to-install extension is
`assets/workbench/axiom_workbench_blender_addon.zip`; its Blender 4.3+ manifest,
version, enable/disable lifecycle and compatibility declaration are packaged by
`tools/blender/package_axiom_workbench_addon.py`.

The sidebar provides scene validation, stable entity IDs, Frame Selected, explicit
dry/water navigation links, a reusable water/refraction/caustics preset, budget and
unweighted-vertex diagnostics, and selection-only GLB patch export. Every export
writes an adjacent receipt containing the prior/current GLB digest, Blender revision,
changed stable IDs, object/triangle/texture/joint/key counts and source path.
The production Axiom Assets panel consumes the same schema: **Inspect GLB** validates
three skins and all fifteen semantic clips, **Load pool in Axiom** imports the exact
GLB through the ordinary candidate-first Asset Library and scene-engine path, and
**Advance presentation** drives the live clip/camera sequence. Patch preview rejects
stale revisions, prior-digest mismatches, malformed stable IDs and mutable receipts;
commit adopts only the previously validated preview.

Generic production exports also pass `assessBlenderSceneReadiness` before publication.
This consolidates the failures uncovered by the pool and downhill prototypes into one
actionable report: axes/units, stable identity, visible bounds, authored cameras,
skins/clips, decoded-image pixels and cosmetic-particle validity. Multi-character
selections use `compileCharacterAnimationRoleMap`, so semantic roles are resolved
atomically and incompatible skeleton signatures cannot be mistaken for a shared rig.

`tools/blender/call_blender_mcp.py` gives programmers the same authenticated MCP
operations from the workspace. The bridge assumes metres, Blender Z-up, glTF Y-up
conversion, port 9876, and workspace-owned export paths.

Poly Haven supplies CC0 environment materials; it currently has no rigged models.
The pool character therefore uses Quaternius Universal Base Characters Standard,
also CC0. `prepare_quaternius_pool_character.py` maps its authentic 65-bone humanoid
to Idle, Walk, Dive, Swim and GetOut roles and exports the editable Blender source
and Axiom-ready GLB. Axiom now validates additional standard UV and colour sets
instead of rejecting otherwise valid Blender output. Axiom's joint palette, bounds,
GPU mesh and three shader paths now accept up to 96 joints, allowing this 65-bone
production rig to render without reducing or fabricating its skin.

## Pool vertical-slice evidence

- `axiom_pool_workbench.blend` is the editable 263-object production scene.
- `axiom_pool_workbench.glb` contains 459 nodes, 252 meshes, three 65-joint skins,
  fifteen semantic clips and six reused images.
- `POOL_ANIMATION_ACCEPTANCE.json` samples all fifteen actor/role combinations at
  clip start, midpoint and end and proves finite evaluated poses.
- `POOL_WORKBENCH_ACCEPTANCE.json` records 59,056 triangles, 252 draws, 48,816
  vertices, 7,386 animation keys and approximately 27.7 MB estimated GPU asset
  memory. Safe, Balanced and Showcase asset budgets all pass.
- `pool_preview.png` and `pool_character_closeup.png` provide wide and close Blender
  render evidence. The Axiom browser workflow additionally loaded all 252 draws and
  59,056 triangles with no console errors.

The pool camera uses a 4–52 metre orbit distance and broad X/Z pan bounds. The
semantic race owner covers selection, walk, dive, swim, finish, get-out and podium,
while stable off-mesh links preserve deck, starting-block, lane and pool-edge rules.
