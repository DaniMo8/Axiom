import bpy
import hashlib
import importlib.util
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ.get("AXIOM_TEST_OUTPUT", Path(__file__).resolve().parent)).resolve()
OUT.mkdir(parents=True, exist_ok=True)
SOURCE = ROOT / "assets" / "Ryu.glb"
GLB = OUT / "Ryu_rigged_derivative.glb"
BLEND = OUT / "Ryu_rigged_derivative.blend"
EXTENSION = ROOT / "tools" / "blender" / "axiom_workbench_addon.py"

spec = importlib.util.spec_from_file_location("axiom_workbench_v2", EXTENSION)
axiom = importlib.util.module_from_spec(spec)
spec.loader.exec_module(axiom)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SOURCE))
meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
if len(meshes) != 1:
    raise RuntimeError(f"Expected one source mesh, found {len(meshes)}")
mesh = meshes[0]

# Minimal mechanically valid derivative: one deform root, all vertices weighted.
# It deliberately does not claim an articulated production-quality humanoid rig.
bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
armature = bpy.context.object
armature.name = "AXIOM_RyuPresentationRig"
bone = armature.data.edit_bones[0]
bone.name = "presentation_root"
bone.head = (0, 0, 0)
bone.tail = (0, 0, 2)
bpy.ops.object.mode_set(mode="OBJECT")
group = mesh.vertex_groups.new(name=bone.name)
group.add(list(range(len(mesh.data.vertices))), 1.0, "REPLACE")
modifier = mesh.modifiers.new("AXIOM_Armature", "ARMATURE")
modifier.object = armature
mesh.parent = armature
mesh.parent_type = "ARMATURE"
mesh["axiom.derived_role"] = "rigged-candidate"
armature["axiom.derived_role"] = "rigged-candidate"
armature["axiom.rig_limit"] = "single-bone presentation rig; not articulated"
axiom.assign_identity_graph(bpy.context.scene)

source_hash = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
bpy.context.scene["axiom.source.sha256"] = source_hash
bpy.context.scene["axiom.publication"] = "candidate-only"
bpy.context.scene["axiom.blender_lane"] = os.environ.get("AXIOM_BLENDER_LANE", "5.1.1-untested")
validation = axiom.report(bpy.context.scene)
blocking = validation["missingIds"] or validation["duplicateIds"] or validation["unweightedVertices"] or validation["joints"] != 1
if blocking:
    raise RuntimeError(f"Rig derivative validation failed: {validation}")
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))
if GLB.exists(): GLB.unlink()
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=str(GLB), export_format="GLB", export_extras=True, export_skins=True,
                          export_animations=True, export_yup=True)
evidence = {"schema": "axiom.phase5-rig-derivative/1", "candidateOnly": True, "sourceSha256": source_hash,
            "extension": {"version": list(axiom.bl_info["version"]), "schema": axiom.SCHEMA},
            "validation": validation, "glbBytes": GLB.stat().st_size,
            "review": "mechanically-valid-limited-rig", "animationReady": True,
            "limitation": "One-bone presentation rig; suitable only for whole-character pose motion."}
(OUT / "rig_derivative_evidence.json").write_text(json.dumps(evidence, indent=2), encoding="utf-8")
print("AXIOM_TASK_COMPLETE " + json.dumps(evidence))
