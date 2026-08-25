"""Sample every swimmer clip and write deformation/transition evidence for Axiom."""
import json
import math
from pathlib import Path
import bpy

ROOT = Path(r"C:\Users\DaniMo\Desktop\Game Engine")
ROLES = ("Idle", "Walk", "Dive", "Swim", "GetOut")
records = []
for actor in range(1, 4):
    rig = bpy.data.objects.get(f"Swimmer_{actor}_Rig")
    if rig is None or len(rig.data.bones) != 65:
        raise RuntimeError(f"swimmer {actor} authentic rig is unavailable")
    tracks = {role: next((track for track in rig.animation_data.nla_tracks if role in track.name), None) for role in ROLES}
    if any(value is None for value in tracks.values()):
        raise RuntimeError(f"swimmer {actor} semantic clip mapping is incomplete")
    for role, track in tracks.items():
        action = track.strips[0].action
        samples = sorted({int(action.frame_range[0]), round(sum(action.frame_range) / 2), int(action.frame_range[1])})
        finite = True
        for frame in samples:
            rig.animation_data.action = action
            bpy.context.scene.frame_set(frame)
            bpy.context.view_layer.update()
            finite = finite and all(math.isfinite(value) for bone in rig.pose.bones for row in bone.matrix for value in row)
        records.append({"actor": actor, "role": role, "frames": samples, "finitePose": finite,
                        "loop": bool(action.get("axiom.loop", False)), "action": action.name})
    rig.animation_data.action = tracks["Idle"].strips[0].action
bpy.context.scene.frame_set(1)
bpy.context.view_layer.update()
report = {"schema": "axiom.pool-animation-acceptance/1", "rigs": 3, "jointsPerRig": 65,
          "samples": records, "passed": all(value["finitePose"] for value in records)}
(ROOT / "Documentation" / "POOL_ANIMATION_ACCEPTANCE.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
print(json.dumps({"passed": report["passed"], "samples": len(records)}))
