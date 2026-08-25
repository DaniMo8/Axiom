# Phase 6 animated skinning integration verification

Status: APPROVED FOR PRODUCTION  
Date: 2026-08-02

## Production result

`human-rigged.glb` is the active Axiom scene. Its four-second `Idle` clip is
sampled into preallocated TRS storage, composed through the scene graph, converted
to a 19-matrix mesh-relative joint palette, and applied by the Tier 2 PBR vertex
shader. Skinned primitives bypass the current topology LOD because that function
does not preserve influence ownership.

## Verification

| Gate | Result |
|---|---:|
| Governed production exports | 87 |
| Automated tests | 102 passing |
| Rendered triangles | 312,920 |
| Estimated GPU ownership | 77.0 MiB |
| Resolution scale | 200% |
| Warm frame P95 | 7.00 ms |
| Warm GPU time | 0.61 ms |

Multiple idle phases were visually inspected. The character remained coherent
with no visible shoulder, hip, elbow, knee, clothing, hair, or footwear
separation. Independent screenshots changed during playback and were byte-stable
while stopped. Stop/start resumed animation. Forced WebGL context loss and
recovery rebuilt all resources; recovered measurements returned to 7.00 ms frame
P95 and 0.61 ms GPU.

## Approved limitations

- One active clip, looping playback, and a maximum of 32 joints per skin.
- Skinned LOD generation is disabled rather than corrupting weights.
- Morph-target animation is unsupported.
- Runtime UI clip selection/blending and root-motion extraction are future
  separately governed milestones.
