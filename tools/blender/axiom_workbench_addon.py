"""Axiom Blender bridge: validation, stable IDs, budgets, navigation, water and patch export."""
import hashlib
import json
from pathlib import Path
import uuid
import bpy
from bpy.props import EnumProperty, StringProperty

bl_info = {"name": "Axiom Workbench", "author": "Axiom", "version": (2, 0, 0),
           "blender": (4, 5, 0), "location": "3D View > Sidebar > Axiom", "category": "Import-Export"}
SCHEMA = "axiom.blender-scene/2"
ROLES = ("Idle", "Walk", "Dive", "Swim", "GetOut")


def stable_id(value):
    """Read identity without silently manufacturing it during validation/export."""
    current = value.get("axiom.id")
    return current if isinstance(current, str) and len(current) == 32 else None


def assign_id(value):
    current = stable_id(value)
    if current is None:
        current = uuid.uuid4().hex
        value["axiom.id"] = current
    return current


def action_key_count(action):
    """Count keys across legacy actions and Blender 4.4+ slotted actions."""
    legacy_curves = getattr(action, "fcurves", None)
    if legacy_curves is not None:
        return sum(len(curve.keyframe_points) for curve in legacy_curves)
    total = 0
    for layer in getattr(action, "layers", ()):
        for strip in getattr(layer, "strips", ()):
            for slot in getattr(action, "slots", ()):
                channelbag = strip.channelbag(slot, ensure=False)
                if channelbag is not None:
                    total += sum(len(curve.keyframe_points) for curve in channelbag.fcurves)
    return total


def report(scene):
    objects = list(scene.objects)
    ids = [stable_id(value) for value in objects]
    present_ids = [value for value in ids if value is not None]
    triangles = sum(sum(len(poly.vertices) - 2 for poly in value.data.polygons) for value in objects if value.type == "MESH")
    images = sum(image.size[0] * image.size[1] * 4 for image in bpy.data.images if image.size[0] and image.size[1])
    joints = sum(len(value.data.bones) for value in objects if value.type == "ARMATURE")
    keys = sum(action_key_count(action) for action in bpy.data.actions)
    unweighted = sum(sum(1 for vertex in value.data.vertices if not vertex.groups) for value in objects if value.type == "MESH")
    return {"schema": SCHEMA, "objects": len(objects), "missingIds": len(ids) - len(present_ids),
            "duplicateIds": len(present_ids) - len(set(present_ids)), "triangles": triangles,
            "textureBytes": images, "joints": joints, "animationKeys": keys, "unweightedVertices": unweighted,
            "blendRevision": scene.get("axiom.revision", 0), "source": bpy.data.filepath}


class AXIOM_OT_validate(bpy.types.Operator):
    bl_idname = "axiom.validate_scene"
    bl_label = "Validate Axiom Scene"
    def execute(self, context):
        value = report(context.scene)
        context.scene.axiom_status = json.dumps(value, separators=(",", ":"))
        severity = "ERROR" if value["duplicateIds"] or value["missingIds"] else ("WARNING" if value["unweightedVertices"] else "INFO")
        self.report({severity}, context.scene.axiom_status)
        return {"FINISHED"}


class AXIOM_OT_frame_selected(bpy.types.Operator):
    bl_idname = "axiom.frame_selected"
    bl_label = "Frame Selected"
    def execute(self, context):
        bpy.ops.view3d.view_selected(use_all_regions=False)
        context.scene["axiom.camera_frame"] = json.dumps([value.name for value in context.selected_objects])
        return {"FINISHED"}


class AXIOM_OT_assign_ids(bpy.types.Operator):
    bl_idname = "axiom.assign_ids"
    bl_label = "Assign Missing Axiom IDs"
    bl_description = "Explicitly assign stable IDs; validation never changes identity"
    def execute(self, context):
        targets = list(context.selected_objects) or list(context.scene.objects)
        assigned = sum(1 for value in targets if stable_id(value) is None and assign_id(value))
        self.report({"INFO"}, f"Assigned {assigned} stable IDs")
        return {"FINISHED"}


class AXIOM_OT_navigation_link(bpy.types.Operator):
    bl_idname = "axiom.navigation_link"
    bl_label = "Create Navigation Link"
    def execute(self, context):
        value = bpy.data.objects.new(f"Nav_{context.scene.axiom_nav_kind}_{len(context.scene.objects)}", None)
        context.collection.objects.link(value)
        value.empty_display_type = "ARROWS"
        value["axiom.schema"] = SCHEMA
        value["axiom.component"] = "navigation.off-mesh-link"
        value["axiom.link_kind"] = context.scene.axiom_nav_kind
        assign_id(value)
        return {"FINISHED"}


class AXIOM_OT_water(bpy.types.Operator):
    bl_idname = "axiom.water_preset"
    bl_label = "Create Water + Caustics Preset"
    def execute(self, context):
        material = bpy.data.materials.get("Axiom_Water_Surface") or bpy.data.materials.new("Axiom_Water_Surface")
        material.use_nodes = True
        shader = material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = (.015, .22, .32, 1)
        shader.inputs["Roughness"].default_value = .08
        shader.inputs["Metallic"].default_value = .05
        shader.inputs["Transmission Weight"].default_value = .82
        shader.inputs["IOR"].default_value = 1.333
        material["axiom.component"] = "render.water-surface"
        material["axiom.refraction"] = True
        material["axiom.depth_absorption"] = True
        material["axiom.caustics"] = True
        for value in context.selected_objects:
            if value.type == "MESH":
                value.data.materials.clear(); value.data.materials.append(material)
        return {"FINISHED"}


class AXIOM_OT_export_patch(bpy.types.Operator):
    bl_idname = "axiom.export_patch"
    bl_label = "Export Changed Selection"
    def execute(self, context):
        selected = list(context.selected_objects)
        if not selected:
            self.report({"ERROR"}, "Select one or more objects")
            return {"CANCELLED"}
        output = Path(context.scene.axiom_export_path).expanduser().resolve()
        output.parent.mkdir(parents=True, exist_ok=True)
        if any(stable_id(value) is None for value in selected):
            self.report({"ERROR"}, "Missing Axiom IDs; use Assign Missing Axiom IDs first")
            return {"CANCELLED"}
        for value in selected: value["axiom.schema"] = SCHEMA
        bpy.ops.export_scene.gltf(filepath=str(output), export_format="GLB", use_selection=True, export_extras=True,
                                  export_skins=True, export_animations=True)
        digest = hashlib.sha256(output.read_bytes()).hexdigest()
        prior = context.scene.get("axiom.last_digest", "")
        context.scene["axiom.last_digest"] = digest
        context.scene["axiom.revision"] = int(context.scene.get("axiom.revision", 0)) + 1
        receipt = {**report(context.scene), "glb": str(output), "glbDigest": digest, "priorDigest": prior,
                   "changedIds": sorted(stable_id(value) for value in selected)}
        output.with_suffix(".axiom-receipt.json").write_text(json.dumps(receipt, indent=2), encoding="utf-8")
        context.scene.axiom_status = f"Exported revision {receipt['blendRevision']} · {digest[:12]}"
        return {"FINISHED"}


class AXIOM_PT_workbench(bpy.types.Panel):
    bl_label = "Axiom Workbench"
    bl_idname = "AXIOM_PT_workbench"
    bl_space_type = "VIEW_3D"; bl_region_type = "UI"; bl_category = "Axiom"
    def draw(self, context):
        layout = self.layout; scene = context.scene
        layout.label(text=f"Schema {SCHEMA}")
        layout.operator("axiom.validate_scene"); layout.operator("axiom.assign_ids"); layout.operator("axiom.frame_selected")
        box = layout.box(); box.label(text="Dry / Water Navigation"); box.prop(scene, "axiom_nav_kind"); box.operator("axiom.navigation_link")
        box = layout.box(); box.label(text="Presentation"); box.operator("axiom.water_preset")
        box = layout.box(); box.label(text="Incremental Axiom Export"); box.prop(scene, "axiom_export_path"); box.operator("axiom.export_patch")
        layout.label(text=scene.axiom_status[:120])


CLASSES = (AXIOM_OT_validate, AXIOM_OT_assign_ids, AXIOM_OT_frame_selected, AXIOM_OT_navigation_link, AXIOM_OT_water,
           AXIOM_OT_export_patch, AXIOM_PT_workbench)


def register():
    for value in CLASSES: bpy.utils.register_class(value)
    bpy.types.Scene.axiom_status = StringProperty(default="Run Validate before export")
    bpy.types.Scene.axiom_export_path = StringProperty(subtype="FILE_PATH", default="//axiom-selection.glb")
    bpy.types.Scene.axiom_nav_kind = EnumProperty(items=(("dive", "Dive", "Deck to water"),
        ("ladder", "Ladder", "Water to deck"), ("climb-out", "Climb out", "Pool edge to deck")))


def unregister():
    del bpy.types.Scene.axiom_status; del bpy.types.Scene.axiom_export_path; del bpy.types.Scene.axiom_nav_kind
    for value in reversed(CLASSES): bpy.utils.unregister_class(value)


if __name__ == "__main__":
    register()
