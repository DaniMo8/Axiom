import bpy
import hashlib
import json
from pathlib import Path

out = Path(__file__).resolve().parent; path = out / "RyuIntroRemake_candidate.glb"
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=str(path))
objects = list(bpy.context.scene.objects); armatures = [o for o in objects if o.type == "ARMATURE"]
result = {"schema": "axiom.phase5-remake-reimport/1", "reimportSucceeded": True, "bytes": path.stat().st_size,
          "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "objects": len(objects),
          "meshes": sum(o.type == "MESH" for o in objects), "armatures": len(armatures),
          "joints": sum(len(o.data.bones) for o in armatures), "cameras": sum(o.type == "CAMERA" for o in objects),
          "lights": sum(o.type == "LIGHT" for o in objects), "actions": len(bpy.data.actions),
          "candidateOnly": any(o.get("axiom.publication") == "candidate-only" for o in objects),
          "clipContractPreserved": any("axiom.clip.contract" in o for o in objects) or any("axiom.clip.id" in a for a in bpy.data.actions)}
(out / "candidate_reimport_validation.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
print("AXIOM_TASK_COMPLETE " + json.dumps(result))
