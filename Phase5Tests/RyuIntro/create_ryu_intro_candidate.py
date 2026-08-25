import bpy
import hashlib
import json
import math
import sys
from pathlib import Path
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent
SOURCE = ROOT / "assets" / "Ryu.glb"
BLEND = OUT / "RyuIntro_candidate.blend"
GLB = OUT / "RyuIntro_candidate.glb"
EVIDENCE = OUT / "blender_evidence.json"
FRAMES = (1, 32, 58, 82, 96)


def material(name, color, emission=None, strength=0.0, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = 0.35
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def key_scale(obj, frame, scale):
    obj.scale = scale
    obj.keyframe_insert("scale", frame=frame)


def create_bolt(name, points, radius, mat, delay):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 2
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for slot, point in zip(spline.points, points):
        slot.co = (*point, 1.0)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    obj["axiom_candidate_role"] = "lightning_source_mesh"
    key_scale(obj, 1, (0.001, 0.001, 0.001))
    key_scale(obj, delay, (0.001, 0.001, 0.001))
    key_scale(obj, delay + 2, (1, 1, 1))
    key_scale(obj, delay + 5, (0.001, 0.001, 0.001))
    key_scale(obj, delay + 8, (1, 1, 1))
    key_scale(obj, delay + 12, (0.001, 0.001, 0.001))
    return obj


def track_camera(camera, target):
    direction = target - camera.location
    camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    source_hash = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(SOURCE))
    imported = list(bpy.context.scene.objects)
    meshes = [o for o in imported if o.type == "MESH"]
    armatures = [o for o in imported if o.type == "ARMATURE"]
    actions_before = len(bpy.data.actions)
    if not meshes:
        raise RuntimeError("Ryu.glb imported without a mesh")

    # Preserve imported bytes and identities; animate a non-destructive parent wrapper.
    root = bpy.data.objects.new("AXIOM_RYU_CANDIDATE_ROOT", None)
    bpy.context.collection.objects.link(root)
    root["axiom_source_path"] = "assets/Ryu.glb"
    root["axiom_source_sha256"] = source_hash
    root["axiom_publication_state"] = "candidate_only"
    root["axiom_blender_lane"] = "5.1.1-untested"
    top_level = [o for o in imported if o.parent is None]
    for obj in top_level:
        obj.parent = root

    corners = []
    for obj in meshes:
        corners.extend(obj.matrix_world @ Vector(corner) for corner in obj.bound_box)
    low = Vector((min(v.x for v in corners), min(v.y for v in corners), min(v.z for v in corners)))
    high = Vector((max(v.x for v in corners), max(v.y for v in corners), max(v.z for v in corners)))
    dims = high - low
    height = max(dims.z, 0.01)
    target_height = 2.0
    factor = target_height / height
    root.scale = (factor,) * 3
    root.location = (-((low.x + high.x) * 0.5) * factor, -((low.y + high.y) * 0.5) * factor, -low.z * factor)
    root.keyframe_insert("rotation_euler", frame=1)
    root.keyframe_insert("location", frame=1)
    root.rotation_euler.z = math.radians(-8)
    root.location.z += 0.04
    root.keyframe_insert("rotation_euler", frame=42)
    root.keyframe_insert("location", frame=42)
    root.rotation_euler.z = math.radians(5)
    root.location.z -= 0.04
    root.keyframe_insert("rotation_euler", frame=72)
    root.keyframe_insert("location", frame=72)
    root.rotation_euler.z = 0
    root.keyframe_insert("rotation_euler", frame=96)

    dark = material("ArenaDark", (0.025, 0.035, 0.06), metallic=0.15)
    blue = material("EnergyBlue", (0.02, 0.22, 0.8), (0.05, 0.45, 1.0), 12.0)
    white = material("LightningWhite", (0.45, 0.75, 1.0), (0.4, 0.8, 1.0), 18.0)
    bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, -0.025))
    floor = bpy.context.object
    floor.name = "AXIOM_ArenaFloor"
    floor.data.materials.append(dark)
    floor["axiom_candidate_role"] = "presentation_only"

    for index in range(5):
        angle = index * (math.tau / 5.0)
        base_x, base_y = math.cos(angle) * 0.9, math.sin(angle) * 0.55
        points = []
        for step in range(8):
            z = 3.0 - step * 0.43
            jitter = math.sin(index * 2.3 + step * 3.7) * 0.16
            points.append((base_x + jitter, base_y + math.cos(step * 2.1) * 0.12, z))
        create_bolt(f"AXIOM_Lightning_{index:02d}", points, 0.018, white, 12 + index * 4)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.23, location=(-0.35, -0.35, 1.08))
    orb = bpy.context.object
    orb.name = "AXIOM_BlueEnergyProjectile"
    orb.data.materials.append(blue)
    orb["axiom_candidate_role"] = "portable_energy_projectile_mesh"
    orb.location = (-0.35, -0.35, 1.08)
    key_scale(orb, 1, (0.001, 0.001, 0.001))
    key_scale(orb, 48, (0.001, 0.001, 0.001))
    key_scale(orb, 58, (1, 1, 1))
    orb.keyframe_insert("location", frame=58)
    orb.location = (0.2, -0.8, 1.18)
    orb.keyframe_insert("location", frame=66)
    orb.location = (5.5, -1.2, 1.35)
    orb.keyframe_insert("location", frame=84)
    key_scale(orb, 84, (0.65, 0.65, 0.65))
    key_scale(orb, 88, (0.001, 0.001, 0.001))

    bpy.ops.object.light_add(type="AREA", location=(1.5, -2.5, 3.8))
    key = bpy.context.object
    key.name = "AXIOM_KeyLight"
    key.data.energy = 950
    key.data.color = (0.18, 0.38, 1.0)
    key.data.shape = "DISK"
    key.data.size = 4.0
    key.rotation_euler = (math.radians(25), 0, math.radians(25))
    bpy.ops.object.light_add(type="AREA", location=(-2.5, 1.5, 2.4))
    fill = bpy.context.object
    fill.name = "AXIOM_FillLight"
    fill.data.energy = 650
    fill.data.color = (1.0, 0.16, 0.05)
    fill.data.size = 3.0

    bpy.ops.object.camera_add(location=(4.4, -6.8, 2.3))
    camera = bpy.context.object
    camera.name = "AXIOM_IntroCamera"
    camera.data.lens = 56
    track_camera(camera, Vector((0, 0, 1.05)))
    camera.keyframe_insert("location", frame=1)
    camera.keyframe_insert("rotation_euler", frame=1)
    camera.location = (3.0, -5.3, 1.8)
    track_camera(camera, Vector((0, 0, 1.0)))
    camera.keyframe_insert("location", frame=58)
    camera.keyframe_insert("rotation_euler", frame=58)
    camera.location = (3.6, -6.2, 2.0)
    track_camera(camera, Vector((1.0, -0.4, 1.15)))
    camera.keyframe_insert("location", frame=96)
    camera.keyframe_insert("rotation_euler", frame=96)
    bpy.context.scene.camera = camera

    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = 96
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 640
    scene.render.resolution_y = 360
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.film_transparent = False
    scene.world = bpy.data.worlds.new("AXIOM_IntroWorld")
    scene.world.color = (0.003, 0.006, 0.018)
    scene["axiom_candidate_notice"] = "Untested Blender 5.1 lane; review only; not published"
    scene["axiom_effect_note"] = "Mesh transforms are portable; Blender light/material animation is not authoritative"

    for frame in FRAMES:
        scene.frame_set(frame)
        scene.render.filepath = str(OUT / f"preview_{frame:03d}.png")
        bpy.ops.render.render(write_still=True)

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))
    scene.frame_set(1)
    bpy.ops.export_scene.gltf(
        filepath=str(GLB),
        export_format="GLB",
        export_animations=True,
        export_yup=True,
        export_extras=True,
        export_cameras=True,
        export_lights=True,
    )
    evidence = {
        "schema": "axiom.phase5-forward-test/1",
        "candidateOnly": True,
        "source": {"path": "assets/Ryu.glb", "sha256": source_hash, "bytes": SOURCE.stat().st_size},
        "blender": {"version": bpy.app.version_string, "buildHash": bpy.app.build_hash.decode(), "qualification": "untested"},
        "import": {"objects": len(imported), "meshes": len(meshes), "armatures": len(armatures), "actions": actions_before, "boundsMetresBeforeNormalization": list(dims)},
        "candidate": {"frames": [1, 96], "fps": scene.render.fps, "objects": len(scene.objects), "actions": len(bpy.data.actions), "glb": GLB.name, "blend": BLEND.name, "previews": [f"preview_{f:03d}.png" for f in FRAMES]},
        "limitations": ["Source has no armature or skin, so character pose animation was not attempted.", "Candidate was not published or placed in an Axiom Project.", "Blender 5.1.1 has no supported Axiom protocol lane."],
    }
    EVIDENCE.write_text(json.dumps(evidence, indent=2), encoding="utf-8")
    print(json.dumps(evidence, indent=2))


if __name__ == "__main__":
    main()
