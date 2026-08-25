# Phase 5 linear texture and PBR specifications

Status: resource functions APPROVED in isolation; production PBR tier REJECTED  
Date: 2026-08-02

## AX-GPU-014 — `createLinearTextureFromSource`

- Purpose: upload a decoded non-color material map into immutable linear RGBA8
  texture storage.
- Inputs: WebGL2 context; width/height integers `[1, MAX_TEXTURE_SIZE]`; valid
  `TexImageSource`.
- Output: `OwnedTexture2D` with complete mip chain, trilinear minification,
  linear magnification, repeat wrap, and exact RGBA mip byte estimate.
- Color rule: internal format is `RGBA8`, never `SRGB8_ALPHA8`.
- Failure: validate before allocation; unbind/delete partial texture on failure.
- Ownership: AX-GPU-008 destroys the returned owner idempotently.

## AX-GPU-015 — `createPbrProgram`

- Purpose: own the WebGL2 metallic/roughness program for base color, packed
  metallic/roughness, and tangent-space normal textures.
- Inputs: live WebGL2 context.
- Output: owned linked program and validated locations for view-projection,
  model, camera, light, base-color factor, metallic factor, roughness factor,
  map-presence flags, and three samplers.
- Shading: linear-space Cook–Torrance GGX/Smith/Schlick direct lighting plus
  bounded ambient approximation and explicit sRGB canvas encoding.
- Channel rules: metallic = blue × factor; roughness = green × factor and is
  clamped to `[0.045,1]`; normal RGB maps to `[-1,1]` and is normalized.
- Tangent strategy: reconstruct cotangent frame from `dFdx`/`dFdy` of world
  position and UV. Degenerate derivative frames fall back to the geometric
  normal. This preserves the 8-float vertex layout and allocates no tangent
  buffer.
- Failure: shader/program/uniform failure cleans all partial owners.

## AX-GPU-016 — `destroyPbrProgram`

- Purpose: delete AX-GPU-015 program exactly once and null its handle.

## Application integration amendment

AX-APP-013/016/017 will be reverified with:

- one immutable sRGB owner per base-color image;
- one immutable linear owner per image used by metallic/roughness or normal;
- a complete white sRGB fallback bound for absent maps, with shader presence
  flags preventing non-color or normal interpretation of that fallback;
- no duplicate owner when one image serves both linear semantics;
- all texture classes reconstructed after context restoration;
- per-material factors and map-presence flags submitted per visible draw.
- AX-PLT-002 invoked with a 0.75 pixel-density cap for this fill-rate-heavy first
  PBR tier. Supersampling above native CSS resolution is deferred until an
  adaptive-resolution function has its own contract and measured controller.

## Approval gates

- RGBA8 versus SRGB8_ALPHA8 tests, mip/byte ledger, validation, and cleanup.
- Shader source assertions for derivative frame, channel selection, normalized
  normal, GGX terms, and explicit output transfer.
- Program ownership/uniform failure tests.
- Real `test.glb` visual comparison, texture-owner byte report, P95 comparison,
  stop/start/context recovery, and absence of browser warnings.
- Derivative tangent mode is rejected if its frame cost removes the Phase 4
  performance gain or visible normal-map seams/artifacts appear.

## Approval result

The three resource functions entered registry 4.2.0 after their correctness,
compatibility, and ownership gates passed. This does not approve their current
application composition: that integration failed performance. An initial
inherited session displayed 7.00 ms;
clean reloads measured 55–62 ms at 2× and 20.90 ms at 1×. The proposed 0.75×
tier could not complete a reliable cold browser load after repeated GPU-context
stress and is unverified. The production scene loop was restored to Phase 4.
