import bpy
import importlib.util
import json
import os
from pathlib import Path

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("axiom_workbench", root / "tools" / "blender" / "axiom_workbench_addon.py")
axiom = importlib.util.module_from_spec(spec); spec.loader.exec_module(axiom)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.mesh.primitive_cube_add(); model = bpy.context.object; model.name = "Model"
material_a = bpy.data.materials.new("Material.A"); material_b = bpy.data.materials.new("Material.B")
model.data.materials.append(material_a); model.data.materials.append(material_b); model.shape_key_add(name="Basis"); model.shape_key_add(name="Smile")
bpy.ops.object.armature_add(); rig = bpy.context.object; rig.name = "Rig"; rig.data.bones[0].name = "Bone.Root"
action = bpy.data.actions.new("Clip.Intro")
for name, kind in (("Socket.Hand", "socket"), ("Collision.Body", "collision"), ("LOD.1", "lod"), ("Derived.Bake", "derived-product")):
    value = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(value); value["axiom.kind"] = kind
axiom.assign_identity_graph(bpy.context.scene)
before = {axiom.stable_id(value) for value in axiom.identity_values(bpy.context.scene)}
model_id = axiom.stable_id(model); action_id = axiom.stable_id(action)
slots_before = json.loads(model.data["axiom.material_slot_ids"]); model.name = "Renamed.Model"; action.name = "Renamed.Clip"
model.data.materials.clear(); model.data.materials.append(material_b); model.data.materials.append(material_a)
slots_after = json.loads(model.data["axiom.material_slot_ids"]); after = {axiom.stable_id(value) for value in axiom.identity_values(bpy.context.scene)}
assert before == after; assert axiom.stable_id(model) == model_id; assert axiom.stable_id(action) == action_id
assert slots_before == slots_after; assert not axiom.report(bpy.context.scene)["problems"]
print("AXIOM_IDENTITY_MATRIX_OK " + json.dumps({"lane": bpy.app.version_string, "identityCount": len(after),
    "materialSlotIds": slots_after, "kinds": ["asset", "node", "mesh", "material-slot", "rig", "bone", "clip", "morph",
    "socket", "collision", "lod", "derived-product"]}, separators=(",", ":")))
