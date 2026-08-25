# Lighting, camera and particle research programme

Status: **RESEARCH COMPLETE; FOUNDATION FUNCTIONS APPROVED FOR ISOLATED IMPLEMENTATION**  
Date: 2026-08-13

## Evidence and decisions

Primary evidence: Khronos WebGL 2 and `KHR_lights_punctual`, OpenGL depth
precision guidance, Google Filament lighting equations/units, Khronos context-loss
guidance, MDN animation/visibility/reduced-motion guidance, W3C WCAG animation
guidance, and Epic camera/Niagara performance guidance.

Axiom currently has one uncolored directional light, hemisphere ambient, one
directional shadow, hard-coded showcase framing, interactive canvas handlers, and
one pooled point-sprite particle draw after transparent geometry. Adopted changes:

- retain the directional sun and its single shadow;
- add exactly three unshadowed point lights with inverse-square attenuation;
- keep authored sRGB color but convert once to linear CPU authority;
- use fixed ordinary uniforms (six vec4 values plus count), not a UBO;
- frame a conservative world sphere with tight clipping and 38° hero FOV;
- run a deterministic 24-second micro-orbit/2.5% dolly; reduced motion is static;
- disable splash interaction inside SceneEngine, not only through CSS;
- submit opaque/masked geometry, background particles, transparent geometry,
  outline, then explicitly foreground effects;
- pause scripted presentation while hidden and avoid resume catch-up.

## Approved isolated function contracts

### AX-LGT-001 `writePointLightRig`

- Input: `Float32Array` output length exactly 24; frozen array length 0–3 of exact
  light records `{position:[x,y,z], colorSrgb:[r,g,b], intensityCandela, range}`.
  Position finite within ±1e9 m; color components [0,1]; intensity [0,1e7] cd;
  range (0,1e6] m. Inputs and output must not alias.
- Output: same output. Slots pack position/range then linear RGB/intensity in two
  vec4 blocks per light; unused slots are exact zero. `-0` is canonicalized.
- Behavior: validates all inputs before output mutation; standard sRGB transfer to
  scene-linear; deterministic and allocation-free when warm.
- Errors: malformed shape/range/alias throws before mutation.

### AX-LGT-002 `writeOrbitPointLightRig`

- Input: output length 24, finite center xyz, radius (0,1e6], finite elapsed seconds
  within ±1e12, reduced-motion boolean.
- Output: two antipodal light records packed in AX-LGT-001 layout: warm and cyan
  on one 23-second orbit. Their exact half-turn separation guarantees at least one
  light remains on the camera-facing half-space; the third slot is exact zero.
- Behavior: pure, periodic, deterministic, no allocation. Reduced motion samples
  exact phase zero. Colors are converted to linear once per call.
- Errors: validate before mutation.

### AX-CAM-003 `writeEnclosingWorldSphere`

- Input: `Float64Array` output length at least 4, `Float32Array` xyz centers,
  `Float32Array` radii, count 1–1,000,000; finite centers ±1e9, radii [0,1e9], no
  buffer aliasing.
- Output: same output `[cx,cy,cz,r]`, deterministic input-order sphere containing
  every source sphere within `max(1e-6, 8*EPSILON*scale)`.
- Behavior: double intermediates, validate-before-mutate, no recursion/allocation.

### AX-CAM-004 `writePerspectiveSphereFit`

- Input: output length ≥6; finite sphere `[cx,cy,cz,r]`; vertical FOV 20°–90°;
  aspect 0.1–10; padding 1.02–2.
- Output: target xyz, distance, near and far. Uses limiting horizontal/vertical
  half-angle, encloses the padded sphere, near ≥0.001 and tightest representable
  far/near ratio not exceeding 1e6.
- Errors: validate before output mutation.

### AX-CAM-005 `sampleOrbitShowcaseTrack`

- Input: output length ≥6, base `[yaw,pitch,distance,targetX,targetY,targetZ]`,
  finite elapsed seconds ±1e12, reduced-motion boolean.
- Output: 24-second C1-periodic pose: yaw ±0.10 rad, pitch variation ≤0.015 rad,
  distance variation ≤2.5%; reduced motion returns exact base.
- Behavior: pure, refresh-rate independent, no allocation.

### AX-APP-147 `setSceneViewportInteractionEnabled`

- Input: live authentic `SceneEngine`, boolean.
- Output: `void`.
- Behavior: idempotent. Disabled pointer/wheel/context events cannot mutate orbit,
  capture pointers or prevent wheel default; re-enable restores existing behavior.
- Errors: destroyed engine or non-boolean rejects before mutation.

### AX-APP-148 `setScenePointLightRig`

- Input: live `SceneEngine`, packed `Float32Array` length 24 produced by AX-LGT-001
  or AX-LGT-002, integer count [0,3].
- Output: `void`.
- Behavior: validates the complete packed prefix and exact-zero unused suffix before
  atomic copy into engine-owned authority; no aliases retained; idempotent data.
- Errors: destroyed engine, invalid count/data, NaN/Infinity, negative range or
  intensity, or nonzero unused slot rejects before mutation.

### AX-APP-149 `setSceneCosmeticParticleTranslation`

- Input: live engine and finite world translation xyz within ±1e9 m.
- Output: `void`.
- Behavior: atomically publishes a model-space translation uniform for the complete
  cosmetic particle field without rewriting/uploading instance positions.
- Errors: destroyed engine or invalid component rejects before mutation.

### AX-APP-150 `setSceneDirectionalLightIntensity`

- Input: live engine and finite scalar intensity [0,100].
- Output: `void`.
- Behavior: atomically publishes the directional-light multiplier. Zero disables
  global directional illumination without invalid zero-vector normalization.
- Errors: destroyed engine or invalid intensity rejects before mutation.

### AX-APP-151 `setSceneClearColor`

- Input: live engine and finite linear RGBA components [0,1].
- Output: `void`.
- Behavior: atomically copies the framebuffer clear color. The splash uses exact
  opaque black; ordinary project scenes retain their existing default.
- Errors: destroyed engine or invalid component rejects before mutation.

## Renderer integration contract

The PBR program adds `u_pointLightCount`, `u_pointPositionRange[3]` and
`u_pointColorIntensity[3]`. Point irradiance uses inverse-square attenuation and a
smooth finite-range cutoff. Raw `NoL` remains in GGX/Smith evaluation; directional
shadow visibility multiplies only the final directional contribution. Accumulate in
scene-linear HDR and tone-map once. Tier 0 may deterministically use the first light
only if measured evidence requires it; never silently reorder.

Particles remain one pooled instanced point draw. Opaque depth is reused; there is
no depth prepass. Background particles use `LESS`, depth writes off, then transparent
model materials composite over them. Active prefixes are quality-bounded; zero count
causes no upload/draw. Splash field placement must be behind/around the conservative
subject sphere.

## Required evidence before production adoption

- Boundary, malformed, aliasing, `-0`, NaN/Infinity and atomicity tests.
- Independent sRGB conversion, sphere containment and projected-fit oracles.
- Equal-time determinism at 30/60/120/144 Hz and loop derivative continuity.
- Shader compile/link and exact uniform-location/cleanup tests.
- Pixel isolation for red/green/blue lights, inverse-square ratio, range cutoff,
  coincident light, metallic/roughness, HDR/fallback and unchanged key shadow.
- Render-order pixel oracle: opaque rejection, background particle, transparent
  composition and outline order.
- Disabled input cannot change six camera values or capture pointers.
- Hidden/resume causes no phase jump; live reduced-motion toggle becomes static.
- Context loss/restore pixel parity and no warm per-frame typed allocation.
- Three-light incremental P95 target ≤0.35 ms desktop and ≤10% GPU regression,
  while full frame remains under 16.67 ms on the measured target.
- Browser resize/DPR, standalone HTTP/direct-file, and GPU-failure fallback gates.

## Measured many-light overlap gate

### AX-LGT-011 `classifyLightOverlapCorpus`

The production light binding now maps spot lights into the bounded local-light
path with cone attenuation, emissive lights into ambient contribution, and
environment EV into renderer exposure. The visible editor authors and persists all
five photometric kinds in one multi-light list. See
`Documentation/archive/historical/LIGHT_OVERLAP_EVIDENCE_2026-08-14.md` for the dated path-decision evidence.

- Input: immutable browser measurement with timer kind, integer framebuffer width
  and height in `[64,8192]`, tested light count in `[4,256]`, and finite positive
  baseline/high-overlap P95 timings no greater than 1,000 milliseconds.
- Output: immutable decision, exact overlap ratio, and plain reason. A GPU timer
  result above 2 ms or four times the three-light baseline requests Forward+
  research. Results inside both gates retain bounded forward. CPU `finish()`
  fallback evidence is always inconclusive.
- Behavior: pure and deterministic; it does not infer GPU evidence from CPU wall
  time and cannot mutate renderer authority.
- Errors: invalid timer, dimensions, count, or timing rejects before output.

The browser corpus in `experiments/browser-light-overlap.html` shades a 640×360
fullscreen triangle with three and 32 fully overlapping analytic lights. It warms
five samples, records 30 P95 samples with `EXT_disjoint_timer_query_webgl2`, checks
the disjoint flag, and reports the explicit CPU-finish fallback when timer queries
are unavailable. `tests/light-overlap-corpus.test.ts` verifies both thresholds,
fallback non-authorization, and malformed-input rejection.
