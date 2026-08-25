import bpy
import json
from pathlib import Path

out = Path(__file__).resolve().parent
candidate = out / "RyuIntro_candidate.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(candidate))
scene = bpy.context.scene
objects = list(scene.objects)
result = {
    "schema": "axiom.phase5-candidate-validation/1",
    "candidate": candidate.name,
    "bytes": candidate.stat().st_size,
    "reimportSucceeded": True,
    "objects": len(objects),
    "meshes": sum(o.type == "MESH" for o in objects),
    "cameras": sum(o.type == "CAMERA" for o in objects),
    "lights": sum(o.type == "LIGHT" for o in objects),
    "armatures": sum(o.type == "ARMATURE" for o in objects),
    "actions": len(bpy.data.actions),
    "frameRange": [scene.frame_start, scene.frame_end],
    "sourceIdentityExtrasPreserved": any("axiom_source_sha256" in o for o in objects),
    "candidateOnlyExtrasPreserved": any(o.get("axiom_publication_state") == "candidate_only" for o in objects),
    "animatedObjects": sorted(o.name for o in objects if o.animation_data and o.animation_data.action),
}
(out / "candidate_validation.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
print(json.dumps(result, indent=2))
