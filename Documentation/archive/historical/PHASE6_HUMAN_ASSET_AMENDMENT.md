# Phase 6 `human.glb` application amendment

Status: REJECTED FOR DEFAULT PROMOTION — RETAINED AS REQUIRED TEST  
Date: 2026-08-02

The proposed default-model change from `test.glb` to `human.glb` is permitted
only after the existing loader, LOD, PBR, timing, resolution, lifecycle, and
memory gates pass unchanged.

`human.glb` is explicitly a static compatibility asset. Passing it does not
approve skinning or animation. Production skinning remains disabled until a
rigged synthetic fixture and a future rigged real asset both pass.

## Verification result

The 2026-08-02 browser run loaded and rendered the asset correctly with one
visible primitive, 138,836 rendered triangles, and an estimated 68.3 MiB of GPU
ownership. PBR tier 2 remained active. After an additional stabilization window,
the measured values remained 27.90 ms frame P95 and 6.72 ms GPU time at 88%
resolution scale.

The GPU result passes the 10 ms GPU target, but frame P95 fails the 16.67 ms
budget. The promotion is therefore rejected without exception. `test.glb`
remains the production default and `human.glb` remains mandatory for static
loader, material, image, LOD, ownership, and visual-regression testing.

This decision applies only to the unrigged `human.glb`. It was superseded for
production composition by the separately generated and verified
`human-rigged.glb`; `test.glb` is no longer the active default.
