"""Axiom Blender bridge: validation, stable IDs, budgets, navigation, water and patch export."""
import hashlib
import hmac
import json
import os
from pathlib import Path
import struct
import sys
import time
import uuid
import bpy
from bpy.props import EnumProperty, StringProperty

bl_info = {"name": "Axiom Workbench", "author": "Axiom", "version": (2, 0, 0),
           "blender": (4, 5, 0), "location": "3D View > Sidebar > Axiom", "category": "Import-Export"}
SCHEMA = "axiom.blender-scene/2"
ROLES = ("Idle", "Walk", "Dive", "Swim", "GetOut")


def canonical(value):
    if isinstance(value, list):
        return "[" + ",".join(canonical(item) for item in value) + "]"
    if isinstance(value, dict):
        return "{" + ",".join(json.dumps(key) + ":" + canonical(value[key])
            for key in sorted(value) if key != "authTag") + "}"
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False)


def execute_task_package(task_path):
    """Execute one authenticated AXBLENDTASK2 from its private job directory."""
    task_file = Path(task_path).resolve(); job = task_file.parent; source = (job / "source.glb").resolve()
    output = (job / "candidate.glb").resolve(); result_file = (job / "result.json").resolve()
    if any(value.parent != job for value in (source, output, result_file)):
        raise RuntimeError("Axiom task output escaped its private job directory")
    task = json.loads(task_file.read_text(encoding="utf-8")); secret = os.environ.get("AXIOM_BLENDER_SECRET", "")
    expected_tag = hmac.new(secret.encode(), canonical(task).encode(), hashlib.sha256).hexdigest()
    if len(secret) < 32 or not hmac.compare_digest(expected_tag, task.get("authTag", "")):
        raise RuntimeError("Axiom Blender task authentication failed")
    if task.get("schema") != "AXBLENDTASK2" or task.get("protocol") != "axiom.blender/2" \
            or task.get("extensionVersion") != "2.0.0" or int(time.time() * 1000) > task.get("expiresAt", 0):
        raise RuntimeError("Axiom Blender task is incompatible or expired")
    source_bytes = source.read_bytes()
    if hashlib.sha256(source_bytes).hexdigest() != task.get("sourceDigest"):
        raise RuntimeError("Axiom Blender source digest mismatch")
    if source_bytes[:4] != b"glTF":
        raise RuntimeError("Axiom Blender source is not a GLB")
    json_length, json_kind = struct.unpack_from("<II", source_bytes, 12)
    document = json.loads(source_bytes[20:20 + json_length].decode("utf-8").rstrip("\0 \t\r\n"))
    unsupported = [value for value in document.get("extensionsRequired", []) if value == "KHR_lights_punctual"]
    if unsupported:
        raise RuntimeError("Axiom does not accept required runtime lights from Blender preview lighting")
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=str(source))
    scene = bpy.context.scene; scene["axiom.source_asset_id"] = task["assetId"]
    scene["axiom.source_generation"] = task["expectedGeneration"]; scene["axiom.source_digest"] = task["sourceDigest"]
    scene["axiom.task_id"] = task["taskId"]; scene["axiom.recipe"] = task["recipe"]
    assign_identity_graph(scene)
    validation = report(scene)
    if validation["problems"] or validation["missingIds"] or validation["duplicateIds"]:
        raise RuntimeError("Axiom Blender validation failed: " + json.dumps(validation["problems"], separators=(",", ":")))
    bpy.ops.export_scene.gltf(filepath=str(output), export_format="GLB", export_extras=True, export_skins=True,
                              export_animations=True, export_lights=False)
    output_bytes = output.read_bytes(); digest = hashlib.sha256(output_bytes).hexdigest()
    result = {"schema": "AXBLENDRESULT2", "taskId": task["taskId"], "assetId": task["assetId"],
              "expectedGeneration": task["expectedGeneration"], "completion": "complete", "exitCode": 0,
              "tracebacks": [], "warnings": [], "files": [{"name": "candidate.glb", "digest": digest,
              "bytes": len(output_bytes)}]}
    (job / "candidate-validation.json").write_text(json.dumps(validation, indent=2), encoding="utf-8")
    result["authTag"] = hmac.new(secret.encode(), canonical(result).encode(), hashlib.sha256).hexdigest()
    result_file.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print("AXIOM_TASK_COMPLETE " + json.dumps({"result": str(result_file), "digest": digest}, separators=(",", ":")))
    return result


def run_task_package(task_path):
    try:
        return execute_task_package(task_path)
    except Exception as error:
        task_file = Path(task_path).resolve(); secret = os.environ.get("AXIOM_BLENDER_SECRET", "")
        try: task = json.loads(task_file.read_text(encoding="utf-8"))
        except Exception: task = {}
        result = {"schema": "AXBLENDRESULT2", "taskId": task.get("taskId", "invalid-task"),
                  "assetId": task.get("assetId", "0" * 32), "expectedGeneration": task.get("expectedGeneration", 0),
                  "completion": "failed", "exitCode": 1, "tracebacks": [f"{type(error).__name__}: {error}"],
                  "warnings": [], "files": []}
        if len(secret) >= 32:
            result["authTag"] = hmac.new(secret.encode(), canonical(result).encode(), hashlib.sha256).hexdigest()
            (task_file.parent / "result.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
        print("AXIOM_TASK_FAILED " + json.dumps({"code": type(error).__name__, "message": str(error)}, separators=(",", ":")))
        return result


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


def identity_values(scene):
    """All authored subresources that survive Blender/glTF round trips through extras."""
    values = list(scene.objects)
    values.extend(value.data for value in scene.objects if value.data is not None)
    values.extend(bpy.data.materials)
    values.extend(bpy.data.actions)
    values.extend(bpy.data.shape_keys)
    for armature in bpy.data.armatures:
        values.extend(armature.bones)
    return values


def assign_identity_graph(scene):
    for value in identity_values(scene): assign_id(value)
    for obj in scene.objects:
        if obj.type != "MESH": continue
        try: slot_ids = json.loads(obj.data.get("axiom.material_slot_ids", "[]"))
        except (TypeError, json.JSONDecodeError): slot_ids = []
        if len(slot_ids) != len(obj.material_slots) or any(not isinstance(value, str) or len(value) != 32 for value in slot_ids):
            obj.data["axiom.material_slot_ids"] = json.dumps([uuid.uuid4().hex for _ in obj.material_slots])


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
    identities = identity_values(scene)
    ids = [stable_id(value) for value in identities]
    present_ids = [value for value in ids if value is not None]
    triangles = sum(sum(len(poly.vertices) - 2 for poly in value.data.polygons) for value in objects if value.type == "MESH")
    images = sum(image.size[0] * image.size[1] * 4 for image in bpy.data.images if image.size[0] and image.size[1])
    joints = sum(len(value.data.bones) for value in objects if value.type == "ARMATURE")
    keys = sum(action_key_count(action) for action in bpy.data.actions)
    skinned = [value for value in objects if value.type == "MESH" and any(modifier.type == "ARMATURE" for modifier in value.modifiers)]
    unweighted = sum(sum(1 for vertex in value.data.vertices if not vertex.groups) for value in skinned)
    non_normalized = sum(sum(1 for vertex in value.data.vertices
        if vertex.groups and abs(sum(group.weight for group in vertex.groups) - 1.0) > 0.001) for value in skinned)
    invalid_transforms = sum(1 for value in objects if any(not (-1.0e8 < component < 1.0e8)
        for component in (*value.location, *value.rotation_euler, *value.scale)))
    missing_images = sum(1 for image in bpy.data.images if image.source == "FILE" and not image.packed_file
        and image.filepath and not Path(bpy.path.abspath(image.filepath)).is_file())
    missing_slot_ids = sum(1 for value in objects if value.type == "MESH"
        and len(json.loads(value.data.get("axiom.material_slot_ids", "[]"))) != len(value.material_slots))
    max_dimension = max((component for value in objects for component in value.dimensions), default=0.0)
    budgets = {"triangles": int(scene.get("axiom.budget.triangles", 1_000_000)),
               "textureBytes": int(scene.get("axiom.budget.texture_bytes", 536_870_912)),
               "joints": int(scene.get("axiom.budget.joints", 512)),
               "animationKeys": int(scene.get("axiom.budget.animation_keys", 1_000_000))}
    problems = []
    for code, actual, limit in (("budget.triangles", triangles, budgets["triangles"]),
                                ("budget.texture-bytes", images, budgets["textureBytes"]),
                                ("budget.joints", joints, budgets["joints"]),
                                ("budget.animation-keys", keys, budgets["animationKeys"])):
        if actual > limit:
            problems.append({"code": code, "severity": "error", "actual": actual, "limit": limit})
    if missing_images: problems.append({"code": "dependency.image-missing", "severity": "error", "count": missing_images})
    if missing_slot_ids: problems.append({"code": "identity.material-slot-missing", "severity": "error", "count": missing_slot_ids})
    if invalid_transforms: problems.append({"code": "transform.non-finite-or-excessive", "severity": "error", "count": invalid_transforms})
    if unweighted: problems.append({"code": "skin.unweighted", "severity": "error", "count": unweighted})
    if non_normalized: problems.append({"code": "skin.weights-not-normalized", "severity": "error", "count": non_normalized})
    return {"schema": SCHEMA, "objects": len(objects), "missingIds": len(ids) - len(present_ids),
            "duplicateIds": len(present_ids) - len(set(present_ids)), "triangles": triangles,
            "textureBytes": images, "joints": joints, "animationKeys": keys, "skinnedMeshes": len(skinned),
            "unweightedVertices": unweighted, "nonNormalizedVertices": non_normalized, "invalidTransforms": invalid_transforms,
            "missingImages": missing_images, "missingMaterialSlotIds": missing_slot_ids,
            "maxDimensionMeters": max_dimension, "units": scene.unit_settings.system,
            "upAxis": "Z", "forwardAxis": "-Y", "budgets": budgets, "problems": problems,
            "blendRevision": scene.get("axiom.revision", 0), "sourceAssetId": scene.get("axiom.source_asset_id", ""),
            "sourceGeneration": scene.get("axiom.source_generation", -1)}


class AXIOM_OT_validate(bpy.types.Operator):
    bl_idname = "axiom.validate_scene"
    bl_label = "Validate Axiom Scene"
    def execute(self, context):
        value = report(context.scene)
        context.scene.axiom_status = json.dumps(value, separators=(",", ":"))
        severity = "ERROR" if value["duplicateIds"] or value["missingIds"] or value["problems"] else "INFO"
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
        targets = identity_values(context.scene); assigned = sum(1 for value in targets if stable_id(value) is None)
        assign_identity_graph(context.scene)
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
    if "--axiom-task" in sys.argv:
        run_task_package(sys.argv[sys.argv.index("--axiom-task") + 1])
    else:
        register()
