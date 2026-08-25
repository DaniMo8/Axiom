# Phase 5B PBR production integration specifications

Status: APPROVED  
Date: 2026-08-02

This amendment re-verifies AX-APP-013/016/017/018 after the controlled shader
A/B invalidated the previous performance rejection.

## Composition

- AX-GPU-015 replaces the base-color-only program and submits quality Tier 2.
- Base color uses one immutable sRGB owner per referenced image.
- Metallic/roughness and normal semantics use one immutable linear owner per
  referenced image; one image shared by linear semantics has one owner.
- The complete texture byte ledger is reported without hiding mip chains.
- Existing AX-GPU-017 timing encloses visible draws, including Tier 2 shading.
- Existing AX-REN-002 remains active with scale `[0.5,2.0]`.
- Context restoration recreates program, meshes, sRGB textures, linear textures,
  fallback texture, and timer pool. Destruction releases the timer first and all
  remaining owners exactly once.
- Diagnostics report `PBR tier 2`, scale, frame P95, and GPU milliseconds.

## Gates

- Strict build, 87-test suite, and 76-export governance pass.
- Fresh `test.glb` production load is visually reviewed.
- Warm diagnostics remain within 16.67 ms frame P95 and 10 ms GPU budget.
- Stop/start and one standardized context recovery pass.
- Texture-inclusive memory estimate is recorded.
- Stored tangents remain absent unless a later representative asset demonstrates
  a material Tier 2 versus Tier 1 regression.

## Approval result

The fresh production load rendered correctly at 200% scale. Initial P95 was
13.90 ms while history contained startup samples; warmed restart and recovery
reported 7.00 ms with 0.15 ms GPU time. Stop frames were byte-identical and all
resource classes reconstructed. Production Tier 2 is APPROVED.
