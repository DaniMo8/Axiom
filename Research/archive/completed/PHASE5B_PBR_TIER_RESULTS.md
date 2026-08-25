# Phase 5B PBR tier A/B results

Status: measured and reviewed  
Date: 2026-08-02

## Controlled shape

- Asset: `test.glb`, seam-locked LOD, 253,544 triangles.
- Drawing buffer: 2560×1440.
- Camera, geometry, textures, lighting, program, and uniforms held constant.
- Order: Tier 2, Tier 0, Tier 1, Tier 1, Tier 0, Tier 2.
- Per run: 120 warm-up frames, then 240 GPU samples.
- GPU timing: asynchronous disjoint-safe elapsed queries.

## Results

Tier 0 repeated at 0.141 ms GPU P50. Tier 1 repeated at 0.160–0.161 ms.
Tier 2 repeated at 0.182–0.183 ms. GPU P95 values were respectively
0.144–0.145, 0.164–0.165, and 0.187–0.189 ms. All frame P95 results remained
7.00–7.10 ms.

## Decisions

1. Reject stored tangents for this renderer. A 2,649,216-byte buffer cannot be
   justified to chase an upper-bound 0.022 ms median saving.
2. Retain derivative Tier 2 as the visual-quality candidate.
3. Treat the earlier 20–62 ms observations as contaminated browser-process
   evidence. They remain documented because repeated resource/context stress
   should receive its own soak test, but they do not describe steady shader cost.
4. Reintegrate Tier 2 only through the existing independent GPU timer and
   adaptive-resolution controller, then repeat lifecycle and clean-load gates.
