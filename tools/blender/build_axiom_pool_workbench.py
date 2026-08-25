"""Build the Axiom/Blender pool integration workbench.

Run inside Blender. The script is intentionally deterministic and creates a
dedicated scene without touching other open scenes. It instances the authentic
Quaternius humanoid rig and its five Axiom semantic motion clips.
"""
from __future__ import annotations

import math
import json
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(r"C:\Users\DaniMo\Desktop\Game Engine")
OUT = ROOT / "assets" / "workbench"
SCENE_NAME = "Axiom_Pool_Workbench"


def material(name, color, metallic=0.0, roughness=0.45, transmission=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.diffuse_color = color
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    return mat


def box(name, location, scale, mat, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = obj.modifiers.new("Soft edges", "BEVEL")
        mod.width, mod.segments = bevel, 3
    obj.data.materials.append(mat)
    return obj


def cylinder(name, location, radius, depth, mat, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=radius, depth=depth,
                                       location=location, rotation=rotation)
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def semantic(obj, kind, **values):
    obj["axiom.kind"] = kind
    for key, value in values.items():
        obj[f"axiom.{key}"] = value


def make_rig(mesh, label, x, y):
    # Normalize imported sources to a human-scale, Z-up character.
    height = max(mesh.dimensions.z, 1e-6)
    mesh.scale *= 1.72 / height
    bpy.context.view_layer.objects.active = mesh
    mesh.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    local_min = min(v.co.z for v in mesh.data.vertices)
    mesh.location = (x, y, 0.08 - local_min)
    mesh.name = f"{label}_Body"
    semantic(mesh, "character.skinned-mesh", role="swimmer")

    arm_data = bpy.data.armatures.new(f"{label}_Rig")
    rig = bpy.data.objects.new(f"{label}_Rig", arm_data)
    bpy.context.collection.objects.link(rig)
    rig.location = mesh.location
    semantic(rig, "character.rig", clips="Idle,Walk,Dive,Swim,GetOut")
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")

    specs = {
        "Root": (None, (0, 0, 0.02), (0, 0, 0.18)),
        "Pelvis": ("Root", (0, 0, 0.18), (0, 0, 0.42)),
        "Spine": ("Pelvis", (0, 0, 0.42), (0, 0, 0.78)),
        "Chest": ("Spine", (0, 0, 0.78), (0, 0, 1.12)),
        "Neck": ("Chest", (0, 0, 1.12), (0, 0, 1.34)),
        "Head": ("Neck", (0, 0, 1.34), (0, 0, 1.68)),
        "UpperArm.L": ("Chest", (0, 0, 1.08), (0.34, 0, 1.04)),
        "LowerArm.L": ("UpperArm.L", (0.34, 0, 1.04), (0.66, 0, 0.93)),
        "UpperArm.R": ("Chest", (0, 0, 1.08), (-0.34, 0, 1.04)),
        "LowerArm.R": ("UpperArm.R", (-0.34, 0, 1.04), (-0.66, 0, 0.93)),
        "UpperLeg.L": ("Pelvis", (0.11, 0, 0.34), (0.12, 0, -0.20)),
        "LowerLeg.L": ("UpperLeg.L", (0.12, 0, -0.20), (0.12, 0, -0.76)),
        "UpperLeg.R": ("Pelvis", (-0.11, 0, 0.34), (-0.12, 0, -0.20)),
        "LowerLeg.R": ("UpperLeg.R", (-0.12, 0, -0.20), (-0.12, 0, -0.76)),
    }
    for name, (parent, head, tail) in specs.items():
        bone = arm_data.edit_bones.new(name)
        bone.head, bone.tail = head, tail
        if parent:
            bone.parent = arm_data.edit_bones[parent]
            bone.use_connect = name not in {"UpperArm.L", "UpperArm.R", "UpperLeg.L", "UpperLeg.R"}
    bpy.ops.object.mode_set(mode="OBJECT")

    # Deterministic spatial weights: every vertex receives exactly one semantic
    # body region. This works for the supplied static meshes and remains auditable.
    groups = {name: mesh.vertex_groups.new(name=name) for name in specs}
    local_min = min(v.co.z for v in mesh.data.vertices)
    local_max = max(v.co.z for v in mesh.data.vertices)
    span = max(local_max - local_min, 1e-6)
    for v in mesh.data.vertices:
        z = (v.co.z - local_min) / span
        xnorm = v.co.x / max(mesh.dimensions.x * 0.5, 1e-6)
        if z > .84: bone = "Head"
        elif z > .70 and abs(xnorm) > .42: bone = ("UpperArm.L" if xnorm > 0 else "UpperArm.R")
        elif z > .58: bone = "Chest"
        elif z > .45: bone = "Spine"
        elif z > .34: bone = "Pelvis"
        elif z > .16: bone = ("UpperLeg.L" if xnorm > 0 else "UpperLeg.R")
        else: bone = ("LowerLeg.L" if xnorm > 0 else "LowerLeg.R")
        groups[bone].add([v.index], 1.0, "REPLACE")
    modifier = mesh.modifiers.new("Axiom Armature", "ARMATURE")
    modifier.object = rig
    mesh.parent = rig
    # The rig owns the world placement after parenting; retain mesh-space vertices
    # without accidentally applying the placement twice.
    mesh.location = (0, 0, 0)

    def action(name, frames, poses, loop):
        act = bpy.data.actions.new(f"{label}_{name}")
        act["axiom.role"] = name
        act["axiom.loop"] = loop
        rig.animation_data_create()
        rig.animation_data.action = act
        for frame in frames:
            for bone_name, rotation in poses.get(frame, {}).items():
                pb = rig.pose.bones[bone_name]
                pb.rotation_mode = "XYZ"
                pb.rotation_euler = rotation
                pb.keyframe_insert("rotation_euler", frame=frame, group=bone_name)
        return act

    idle = {1: {"Chest": (0, 0, -.03), "UpperArm.L": (0, .03, -.12), "UpperArm.R": (0, -.03, .12)},
            30: {"Chest": (0, 0, .03), "UpperArm.L": (0, -.03, -.08), "UpperArm.R": (0, .03, .08)},
            60: {"Chest": (0, 0, -.03), "UpperArm.L": (0, .03, -.12), "UpperArm.R": (0, -.03, .12)}}
    walk = {1: {"UpperArm.L": (.55, 0, 0), "UpperArm.R": (-.55, 0, 0), "UpperLeg.L": (-.55, 0, 0), "UpperLeg.R": (.55, 0, 0)},
            15: {"UpperArm.L": (-.55, 0, 0), "UpperArm.R": (.55, 0, 0), "UpperLeg.L": (.55, 0, 0), "UpperLeg.R": (-.55, 0, 0)},
            30: {"UpperArm.L": (.55, 0, 0), "UpperArm.R": (-.55, 0, 0), "UpperLeg.L": (-.55, 0, 0), "UpperLeg.R": (.55, 0, 0)}}
    dive = {1: {"Root": (0, 0, 0)}, 20: {"Spine": (0, .45, 0), "UpperArm.L": (0, -1.2, 0), "UpperArm.R": (0, -1.2, 0)},
            42: {"Root": (0, 1.48, 0), "UpperLeg.L": (0, -.4, 0), "UpperLeg.R": (0, -.4, 0)}}
    swim = {1: {"Root": (0, 1.57, 0), "UpperArm.L": (0, -.25, -1.1), "UpperArm.R": (0, .55, 1.1), "LowerLeg.L": (.25, 0, 0), "LowerLeg.R": (-.25, 0, 0)},
            18: {"Root": (0, 1.57, 0), "UpperArm.L": (0, .55, -1.1), "UpperArm.R": (0, -.25, 1.1), "LowerLeg.L": (-.25, 0, 0), "LowerLeg.R": (.25, 0, 0)},
            36: {"Root": (0, 1.57, 0), "UpperArm.L": (0, -.25, -1.1), "UpperArm.R": (0, .55, 1.1), "LowerLeg.L": (.25, 0, 0), "LowerLeg.R": (-.25, 0, 0)}}
    getout = {1: {"Root": (0, 1.57, 0)}, 24: {"Root": (-.7, .8, 0), "UpperArm.L": (0, -1.0, -.4), "UpperArm.R": (0, -1.0, .4)},
              52: {"Root": (0, 0, 0), "UpperLeg.L": (-1.1, 0, 0), "UpperLeg.R": (-.5, 0, 0)}}
    actions = [action("Idle", [1, 30, 60], idle, True), action("Walk", [1, 15, 30], walk, True),
               action("Dive", [1, 20, 42], dive, False), action("Swim", [1, 18, 36], swim, True),
               action("GetOut", [1, 24, 52], getout, False)]
    rig.animation_data.action = actions[0]
    for act in actions:
        track = rig.animation_data.nla_tracks.new()
        track.name = act.name
        track.strips.new(act.name, int(act.frame_range[0]), act)
    return rig


def build():
    scene = bpy.data.scenes.get(SCENE_NAME) or bpy.data.scenes.new(SCENE_NAME)
    bpy.context.window.scene = scene
    # Only rebuild objects owned by this dedicated scene.
    for obj in list(scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    scene["axiom.schema"] = "axiom.blender-scene/1"
    scene["axiom.units"] = "meters"
    # Blender 5 exposes Eevee as BLENDER_EEVEE (the earlier NEXT spelling was
    # transitional); keep the script compatible with both enum catalogues.
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.render.resolution_percentage = 100

    tile = material("Pool_Tile", (0.035, .16, .22, 1), metallic=.1, roughness=.28)
    grout = material("Pool_Grout", (.55, .72, .74, 1), roughness=.7)
    water = material("Pool_Water", (.015, .32, .48, .72), roughness=.08, transmission=.75)
    metal = material("Pool_Metal", (.32, .38, .42, 1), metallic=.9, roughness=.18)
    accent = material("Pool_Accent", (1.0, .22, .055, 1), roughness=.35)
    white = material("Pool_White", (.88, .94, .95, 1), roughness=.48)
    glass = material("Pool_Glass", (.1, .4, .5, .28), roughness=.12, transmission=.8)

    box("Pool_Shell", (0, 0, -1.05), (12.5, 5.8, .18), tile, .12)
    box("Deck_Left", (0, -7.0, .02), (15, 1.1, .12), grout, .08)
    box("Deck_Right", (0, 7.0, .02), (15, 1.1, .12), grout, .08)
    box("Deck_Start", (-13.8, 0, .02), (1.3, 8.1, .12), grout, .08)
    box("Deck_Finish", (13.8, 0, .02), (1.3, 8.1, .12), grout, .08)
    box("Water_Surface", (0, 0, -.08), (12.5, 5.8, .035), water)
    semantic(bpy.context.object, "environment.water-surface", profile="indoor-pool", caustics=True)
    for lane in range(5):
        y = -4.6 + lane * 2.3
        for x in range(-12, 13):
            cylinder(f"Lane_{lane+1}_Float_{x+12:02d}", (x, y, 0), .085, .38,
                     accent if x % 4 < 2 else white, rotation=(0, math.pi/2, 0))
    for lane in range(4):
        y = -3.45 + lane * 2.3
        box(f"Floor_Lane_Marker_{lane+1}", (0, y, -.82), (11.8, .055, .025), accent)
    for lane in range(4):
        y = -3.45 + lane * 2.3
        block = box(f"Starting_Block_{lane+1}", (-12.25, y, .36), (.58, .58, .25), white, .08)
        semantic(block, "interaction.starting-block", lane=lane + 1)
    for side in (-1, 1):
        y = side * 5.45
        for x in (-10, 0, 10):
            cylinder(f"LadderRail_{side}_{x}_A", (x-.35, y, .48), .035, 1.25, metal)
            cylinder(f"LadderRail_{side}_{x}_B", (x+.35, y, .48), .035, 1.25, metal)
    box("Observation_Glass", (0, 8.15, 2.1), (15, .08, 2.1), glass)
    # Competition presentation and spectator context.
    for row in range(4):
        for seat in range(18):
            box(f"Seat_{row:02d}_{seat:02d}", (-12.75 + seat * 1.5, 9.0 + row * .72,
                .35 + row * .42), (.52, .28, .08), accent if seat % 3 == 0 else white, .04)
    scoreboard = box("Timing_Scoreboard", (0, 12.15, 3.45), (3.6, .14, 1.15), metal, .08)
    semantic(scoreboard, "ui.race-scoreboard", lanes=4, units="seconds")
    ambience = bpy.data.objects.new("Pool_Ambience", None)
    scene.collection.objects.link(ambience)
    semantic(ambience, "audio.loop", source="assets/workbench/pool_ambience.wav", gain=.18,
             caption="Indoor pool ambience")
    for lane in range(4):
        sensor = box(f"Finish_Touchpad_{lane+1}", (12.35, -3.45 + lane * 2.3, -.42),
                     (.06, .75, .42), accent, .02)
        semantic(sensor, "interaction.finish-sensor", lane=lane + 1)
    box("Roof_Beam", (0, 0, 5.4), (15, .18, .18), metal)
    for x in range(-12, 13, 4):
        lamp = box(f"Ceiling_Light_{x}", (x, 0, 5.1), (1.2, .2, .06), white, .04)
        semantic(lamp, "lighting.fixture", temperature=5100)
    for x in (-8, 0, 8):
        marker = box(f"Nav_Waypoint_Deck_{x}", (x, -6.7, .18), (.12, .12, .04), accent)
        marker.hide_render = True
        semantic(marker, "navigation.waypoint", surface="dry-deck")
    for x in (-10, 0, 10):
        marker = box(f"Nav_Waypoint_Water_{x}", (x, -1.15, -.12), (.12, .12, .04), accent)
        marker.hide_render = True
        semantic(marker, "navigation.waypoint", surface="swim-lane")

    imported = []
    source = ROOT / "assets" / "workbench" / "quaternius_pool_character.glb"
    for index in range(1, 4):
        before = set(scene.objects)
        bpy.ops.import_scene.gltf(filepath=str(source))
        added = [o for o in scene.objects if o not in before]
        rigs = [o for o in added if o.type == "ARMATURE"]
        if len(rigs) != 1:
            raise RuntimeError(f"Expected one authentic rig from {source}; received {len(rigs)}")
        rig = rigs[0]
        rig.name = f"Swimmer_{index}_Rig"
        rig.location = (-10.8, -3.45 + (index - 1) * 2.3, .08)
        rig["axiom.kind"] = "character.authentic-swimmer"
        rig["axiom.variant"] = ("coral", "teal", "gold")[index - 1]
        rig["axiom.motion_roles"] = "Idle,Walk,Dive,Swim,GetOut"
        for value in added:
            if value.type == "MESH":
                value.name = f"Swimmer_{index}_{value.name}"
                value["axiom.actor"] = index
        imported.append(rig)
    # Stable off-mesh transitions connect authored dry and water movement spaces.
    for index in range(1, 4):
        lane_y = -3.45 + (index - 1) * 2.3
        for role, start, end in (("dive", (-12.0, lane_y, .62), (-10.7, lane_y, -.25)),
                                 ("climb-out", (11.8, lane_y, -.25), (13.0, lane_y, .12))):
            marker = bpy.data.objects.new(f"NavLink_{index}_{role}", None)
            scene.collection.objects.link(marker)
            marker.location = start
            marker.empty_display_type = "ARROWS"
            semantic(marker, "navigation.off-mesh-link", actor=index, role=role,
                     start=json.dumps(start), end=json.dumps(end))

    bpy.ops.object.camera_add(location=(18, -21, 14), rotation=(math.radians(64), 0, math.radians(39)))
    camera = bpy.context.object
    camera.name = "Axiom_Pool_Camera"
    camera.data.lens = 42
    camera.rotation_euler = (Vector((0, 0, -.35)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = camera
    semantic(camera, "camera.presentation", target="Pool_Shell")
    bpy.ops.object.light_add(type="AREA", location=(0, 0, 7))
    light = bpy.context.object
    light.name = "Pool_Key_Light"
    light.data.energy, light.data.shape, light.data.size = 1800, "RECTANGLE", 18

    OUT.mkdir(parents=True, exist_ok=True)
    blend = OUT / "axiom_pool_workbench.blend"
    glb = OUT / "axiom_pool_workbench.glb"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))
    bpy.ops.export_scene.gltf(filepath=str(glb), export_format="GLB", export_animations=True,
                              export_nla_strips=True, export_extras=True, export_cameras=True,
                              export_lights=True, use_active_scene=True)
    # Export needs all NLA tracks visible to emit separate glTF clips. Restore a
    # clean idle authoring pose afterwards and save that as the Blender default.
    for rig in imported:
        if rig.animation_data:
            idle_action = None
            for track in rig.animation_data.nla_tracks:
                track.mute = "Idle" not in track.name
                if "Idle" in track.name and track.strips:
                    idle_action = track.strips[0].action
            rig.animation_data.action = idle_action
    scene.frame_set(1)
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))
    print(f"AXIOM_POOL_BUILD scene={scene.name} objects={len(scene.objects)} rigs={len(imported)} glb={glb}")


build()
