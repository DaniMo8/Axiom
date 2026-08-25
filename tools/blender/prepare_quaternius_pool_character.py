"""Add Axiom semantic pool clips to the imported Quaternius humanoid and export it."""
from pathlib import Path
import bpy

WORKSPACE = Path(r"C:\Users\DaniMo\Desktop\Game Engine")
ROLES = ("Idle", "Walk", "Dive", "Swim", "GetOut")


def action(rig, name, poses, loop):
    value = bpy.data.actions.new(f"Quaternius_{name}")
    value["axiom.role"] = name
    value["axiom.loop"] = loop
    rig.animation_data_create()
    rig.animation_data.action = value
    for frame, frame_pose in poses.items():
        for bone_name, rotation in frame_pose.items():
            bone = rig.pose.bones.get(bone_name)
            if bone is None:
                raise RuntimeError(f"required humanoid bone is missing: {bone_name}")
            bone.rotation_mode = "XYZ"
            bone.rotation_euler = rotation
            bone.keyframe_insert("rotation_euler", frame=frame, group=bone_name)
    return value


rig = next((value for value in bpy.context.scene.objects if value.type == "ARMATURE"), None)
if rig is None:
    raise RuntimeError("import the Quaternius humanoid before preparing pool clips")
# Remove import/session helpers that are not part of the skinned character. All
# retained meshes must carry the authentic humanoid's vertex groups.
for value in list(bpy.context.scene.objects):
    if value.type == "MESH" and not value.vertex_groups:
        bpy.data.objects.remove(value, do_unlink=True)
# Pool characters are viewed at medium distance. Cap embedded source images while
# preserving aspect ratio and reuse the same images across every swimmer variant.
for image in bpy.data.images:
    width, height = image.size
    longest = max(width, height)
    if longest > 1024:
        scale = 1024 / longest
        image.scale(max(1, round(width * scale)), max(1, round(height * scale)))
for value in list(bpy.data.actions):
    if value.name.startswith("Quaternius_"):
        bpy.data.actions.remove(value)
poses = {
    "Idle": ({1: {"spine_03": (0, 0, -.025), "upperarm_l": (0, 0, -1.18), "upperarm_r": (0, 0, 1.18)},
              30: {"spine_03": (0, 0, .025), "upperarm_l": (.03, 0, -1.15), "upperarm_r": (-.03, 0, 1.15)},
              60: {"spine_03": (0, 0, -.025), "upperarm_l": (0, 0, -1.18), "upperarm_r": (0, 0, 1.18)}}, True),
    "Walk": ({1: {"upperarm_l": (.45, 0, -1.16), "upperarm_r": (-.45, 0, 1.16), "thigh_l": (-.5, 0, 0), "thigh_r": (.5, 0, 0)},
              15: {"upperarm_l": (-.45, 0, -1.16), "upperarm_r": (.45, 0, 1.16), "thigh_l": (.5, 0, 0), "thigh_r": (-.5, 0, 0)},
              30: {"upperarm_l": (.45, 0, -1.16), "upperarm_r": (-.45, 0, 1.16), "thigh_l": (-.5, 0, 0), "thigh_r": (.5, 0, 0)}}, True),
    "Dive": ({1: {"pelvis": (0, 0, 0)}, 20: {"spine_02": (.35, 0, 0), "upperarm_l": (0, -1.2, 0), "upperarm_r": (0, -1.2, 0)},
              42: {"pelvis": (1.45, 0, 0), "thigh_l": (-.35, 0, 0), "thigh_r": (-.35, 0, 0)}}, False),
    "Swim": ({1: {"pelvis": (1.57, 0, 0), "upperarm_l": (0, -.3, -1.0), "upperarm_r": (0, .5, 1.0),
                       "calf_l": (.2, 0, 0), "calf_r": (-.2, 0, 0)},
               18: {"pelvis": (1.57, 0, 0), "upperarm_l": (0, .5, -1.0), "upperarm_r": (0, -.3, 1.0),
                    "calf_l": (-.2, 0, 0), "calf_r": (.2, 0, 0)},
               36: {"pelvis": (1.57, 0, 0), "upperarm_l": (0, -.3, -1.0), "upperarm_r": (0, .5, 1.0),
                    "calf_l": (.2, 0, 0), "calf_r": (-.2, 0, 0)}}, True),
    "GetOut": ({1: {"pelvis": (1.57, 0, 0)}, 24: {"pelvis": (.7, 0, 0), "upperarm_l": (0, -1.0, -.35),
                          "upperarm_r": (0, -1.0, .35)}, 52: {"pelvis": (0, 0, 0), "thigh_l": (-1.0, 0, 0)}}, False),
}
created = [action(rig, role, *poses[role]) for role in ROLES]
for value in created:
    for layer in getattr(value, "layers", ()):
        for strip in getattr(layer, "strips", ()):
            for slot in getattr(value, "slots", ()):
                channelbag = strip.channelbag(slot, ensure=False)
                if channelbag is not None:
                    for curve in channelbag.fcurves:
                        for key in curve.keyframe_points:
                            key.interpolation = ("BEZIER" if value.get("axiom.role") not in {"Dive", "GetOut"}
                                                 else "LINEAR")
rig.animation_data.action = created[0]
for track in list(rig.animation_data.nla_tracks):
    rig.animation_data.nla_tracks.remove(track)
for value in created:
    track = rig.animation_data.nla_tracks.new()
    track.name = value.name
    track.strips.new(value.name, int(value.frame_range[0]), value)
rig["axiom.motion_roles"] = ",".join(ROLES)
rig["axiom.source_license"] = "CC0-1.0"
rig["axiom.source_url"] = "https://quaternius.com/packs/universalbasecharacters.html"
output = WORKSPACE / "assets" / "workbench" / "quaternius_pool_character"
bpy.ops.wm.save_as_mainfile(filepath=str(output.with_suffix(".blend")))
bpy.ops.export_scene.gltf(filepath=str(output.with_suffix(".glb")), export_format="GLB", export_extras=True,
                          export_skins=True, export_animations=True, export_nla_strips=True)
print(f"AXIOM_CHARACTER_READY rig={rig.name} bones={len(rig.data.bones)} clips={len(created)}")
