# Phase 5B PBR tier specifications

Status: APPROVED  
Date: 2026-08-02

## Research decision

GPU measurement precedes tangent generation. The approved Phase 4 scene costs
0.09 ms GPU in the reference run, while the rejected derivative PBR path had a
large frame regression. A three-tier, single-program A/B will isolate whether
the principal cost comes from BRDF evaluation or derivative normal mapping.

The OpenGL ES shading-language specification permits `mediump` to be faster on
some implementations but only guarantees roughly 10 bits of relative precision
and a magnitude range below `2^14`. This experiment retains `highp` world-space
position math; reduced precision is not mixed into the first A/B.

## AX-GPU-015 amendment — `createPbrProgram`

The existing return owner adds required uniform location `u_qualityTier`.
All previous ownership, failure, color-space, channel, and BRDF rules remain.

### Quality tier input

The application submits integer quality tier `[0,2]` once per draw:

| Tier | Required material work | Excluded work |
|---:|---|---|
| 0 | base-color sample, geometric normal, directional Lambert, ambient, tone map, sRGB encode | MR sample, GGX/Smith/Schlick, derivative frame, normal sample |
| 1 | base-color and MR samples, geometric normal, GGX/Smith/Schlick, ambient, tone map, sRGB encode | derivative frame and normal sample |
| 2 | complete Tier 1 plus derivative cotangent frame and normal sample | none |

The branch selector is a draw-uniform integer; no fragment within one draw uses
a different tier. The shader clamps unexpected values conceptually by treating
`<=0` as Tier 0, `1` as Tier 1, and `>=2` as Tier 2. Production orchestration
must still submit only `[0,2]`.

## A/B gates

- Shader-source tests prove Tier 0 returns before MR/BRDF work, Tier 1 bypasses
  derivative normal work, and Tier 2 preserves the approved full equations.
- Creation fails atomically when `u_qualityTier` is absent.
- Real `test.glb` runs collect separate frame P50/P95/P99/max and GPU samples
  for each tier at identical camera, scale, geometry, textures, and warm-up.
- Stored tangent generation is specified only if Tier 2 materially regresses
  against Tier 1 in GPU time. Otherwise its 2.53 MiB memory cost is unjustified.
- No tier enters the production scene loop in this amendment.

## A/B result

At 2560×1440 with 253,544 triangles, six alternating runs collected 240 GPU
samples per run after 120 warm-up frames:

| Tier | Repeat GPU P50 | Repeat GPU P95 | Frame P95 |
|---:|---:|---:|---:|
| 0 | 0.141 / 0.141 ms | 0.145 / 0.144 ms | 7.00 / 7.00 ms |
| 1 | 0.160 / 0.161 ms | 0.164 / 0.165 ms | 7.00 / 7.10 ms |
| 2 | 0.183 / 0.182 ms | 0.189 / 0.187 ms | 7.00 / 7.10 ms |

The complete Tier 2 shader adds roughly 0.022 ms median over Tier 1. A stored
tangent buffer's 2.53 MiB cost is therefore rejected for this scene: its maximum
possible derivative-frame saving is immaterial. The tier amendment is approved;
production integration remains separately gated.

## Primary sources

- Khronos, [OpenGL ES Shading Language specification](https://registry.khronos.org/OpenGL/specs/es/3.2/GLSL_ES_Specification_3.20.html)
- Khronos, [glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)
- Khronos, [glTF Sample Viewer](https://github.com/KhronosGroup/glTF-Sample-Viewer)
