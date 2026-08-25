# visual pipeline specifications

Status: production integrated and locally verified; representative budget-device certification pending
Date: 2026-08-08

Research and experiment evidence are canonical in
`../Research/VISUAL_GOVERNOR_RESEARCH.md` and
`../Research/VISUAL_EXPERIMENT_RESULTS.md`. High-precision shaders remain
the control; H32-D is rejected. The first production authority is a unified bounded
presentation governor. It cannot alter fixed-tick gameplay state.

## Unified quality governor

- AX-QLT-001 `createVisualQualityGovernor(tier,reducedMotion)` accepts tier
  `"safe"|"balanced"|"showcase"` and a boolean accessibility preference. It owns
  a fixed 12-float observation ring plus counters below 256 bytes.
- AX-QLT-002 `updateVisualQualityGovernor(owner,observation)` accepts one frozen
  finite CPU/GPU timing, GPU bytes, overflow count, and visibility record. CPU/GPU
  times are `[0,60000]` ms (GPU may be NaN when unavailable), bytes are safe integers
  `[0,2^40]`, and overflows `[0,2^32-1]`. Three overload samples degrade one level;
  120 headroom samples restore one level; a 60-sample cooldown prevents oscillation.
  Memory/overflow emergency degradation is immediate. Publication is failure atomic.
- AX-QLT-003 `setVisualQualityTier(owner,tier,reducedMotion)` atomically changes the
  user ceiling/accessibility state, publishes the requested live level immediately,
  and resets streaks. Subsequent automatic recovery remains hysteretic.
- AX-QLT-004 `writeVisualQualityProfile(owner,output)` writes exactly ten f32 values:
  resolution scale, shadow cascades, shadow resolution, shadow cadence, punctual
  lights, fog steps, particle fraction, grass denominator, water update divisor,
  and post-effect mask. Reduced motion forces temporal/motion effects off.
- AX-QLT-005 `readVisualQualitySnapshot(owner)` returns a frozen cold diagnostic
  including level, tier, streaks, generation, measured means, and bytes.
- AX-QLT-006 `destroyVisualQualityGovernor(owner)` authentic/idempotently releases
  observation ownership.

Acceptance covers invalid/NaN timing, exact hysteresis/cooldown, emergency memory and
overflow, hidden-tab neutrality, tier locks, reduced motion, warm zero-construction,
browser controls, context recovery, and unchanged authoritative replay hashes.

## Transient frame-resource plan

- AX-FRG-001 `compileTransientFramePlan(resources)` accepts a frozen dense array
  `[1,256]` of frozen unique-ID resources with positive dimensions `[1,16384]`,
  samples `1|2|4|8`, byte size `[1,2^32]`, bounded format identity, and inclusive
  pass lifetime `[0,255]`. Compatible non-overlapping resources reuse the lowest
  slot; incompatible or overlapping resources never alias. Compilation is
  deterministic in input rank and total slot bytes stay within 1 GiB.
- AX-FRG-002 `writeTransientFrameSlots(plan,output)` writes one slot rank per
  resource into an exact Uint16 caller output without allocation.
- AX-FRG-003 `validateTransientFramePlan(plan)` independently checks every aliased
  pair for compatibility and non-overlap and returns true or throws.
- AX-FRG-004 `readTransientFramePlanSnapshot(plan)` returns frozen resource/slot/
  standalone/aliased byte diagnostics.
- AX-FRG-005 `destroyTransientFramePlan(plan)` authentic/idempotently releases all
  typed plan ownership.

## Shadow cascade value scheduler

- AX-SHD-001 `createShadowCascadeScheduler(maximumAges,thresholdPixels)` accepts a
  frozen 1–4 cascade age vector, each integer `[1,255]`, with cascade zero exactly
  one, and finite threshold `(0,8]` pixels. It owns fixed typed age/error state.
- AX-SHD-002 `scheduleShadowCascadeUpdates(owner,projectedChanges,output)` accepts
  an exact frozen finite non-negative change vector and exact Uint8 output. First
  service and near cascade are mandatory; other cascades update at accumulated
  threshold or maximum age. Output publication is failure atomic.
- AX-SHD-003 `resetShadowCascadeScheduler(owner)` clears accumulated error and makes
  all cascades mandatory on the next service, modeling camera cuts/context recovery.
- AX-SHD-004 `readShadowCascadeSnapshot(owner)` returns frozen generation, update
  count, maximum latency/error, cascade count, and byte ownership.
- AX-SHD-005 `destroyShadowCascadeScheduler(owner)` authentic/idempotently releases
  typed scheduling ownership.

## Scene presentation bridge

- AX-APP-125 `setScenePresentationScale(engine,scale)` accepts a live SceneEngine
  and finite scale `[0.5,1]`, quantizes it to the existing controller's 0.125 step,
  clears its timing streaks/cooldown, and publishes the scale without changing the
  canvas immediately or touching simulation state. The next frame performs the
  already-approved bounded resize.
- AX-APP-126 `setSceneExposure(engine,exposure)` accepts finite scene-linear exposure
  `[0.0625,16]`, publishes exact f32 state with quiet repeated values, and advances
  camera/presentation generation without changing gameplay. The PBR fragment stage
  multiplies linear lighting by exposure before its bounded Reinhard tone curve and
  performs the existing single final sRGB conversion.
- AX-APP-127 `setSceneAmbientHemisphere(engine,skyR,skyG,skyB,groundR,groundG,groundB)`
  accepts six finite scene-linear irradiance components `[0,16]`, validates all
  before mutation, publishes f32 sky/ground vectors, and dirties presentation only
  on exact change. The PBR shader blends them by clamped world-normal Y and applies
  occlusion. Zero defaults preserve the certified material pixels.
- AX-APP-128 `setSceneDistanceFog(engine,density,red,green,blue)` accepts finite
  density `[0,1]` inverse metres and scene-linear RGB `[0,16]`, validates all values
  before mutation, publishes f32 state, and dirties presentation only on exact
  change. The PBR shader evaluates `1-exp(-density*cameraDistance)` and mixes fog in
  scene-linear space before exposure, tone mapping, and the single sRGB conversion.
  Density zero is the exact bypass and compatibility default.

## Display-reference transform

- AX-DSP-001 `toneMapReinhard(value,exposure)` accepts finite scene-linear value
  `[0,65504]` and exposure `[0.0625,16]`, returning the monotonic bounded binary64
  `value*exposure/(1+value*exposure)` reference used by the fragment shader.
- AX-DSP-002 `encodeLinearSrgb(value)` accepts finite display-linear `[0,1]` and
  returns the IEC 61966-2-1 piecewise transfer reference in `[0,1]`.
- AX-DSP-003 `writeDisplayColor(linearRgb,exposure,output)` accepts exact caller
  Float32 RGB arrays, validates every input before mutation, then writes one
  tone-mapped and sRGB-encoded triplet without allocating typed storage.

Acceptance includes zero/threshold/white/highlight boundaries, monotonicity,
finite range, known reference values, failure-atomic caller output, exposure
metamorphism, and shader-source equivalence within one 8-bit output code.

## Extended capability evidence

AX-PLT-003 additionally records positive integer limits for combined texture units,
vertex attributes/vectors, fragment uniform vectors, varyings, color attachments,
draw buffers, samples, 3D texture size, and array layers, plus presence of
`EXT_color_buffer_float`, `OES_texture_float_linear`, and `EXT_float_blend`.
Extension objects are never retained. Invalid host limits reject the entire frozen
snapshot. Optional HDR/post paths may only use these booleans and limits after their
own live framebuffer-completeness probe; LDR remains universal.

- AX-GPU-034 `probeHdrFramebuffer(gl,width,height)` accepts a live WebGL2 context
  and integer dimensions `[1,16384]`. Without `EXT_color_buffer_float` it returns a
  frozen unsupported receipt without allocating. Otherwise it creates a temporary
  `RGBA16F`/half-float texture and framebuffer, requires `FRAMEBUFFER_COMPLETE`,
  reports modeled bytes `width*height*8`, and deletes/unbinds every partial owner in
  `finally`. Driver exceptions become an unsupported receipt, never leaked state.
- AX-GPU-035 `createHdrPostTarget(gl,width,height)` creates immutable RGBA16F color,
  DEPTH24 depth, complete framebuffer, fixed fullscreen triangle program/VAO, and
  exact GPU byte estimate for integer dimensions `[1,16384]`. Any missing owner,
  shader failure, or incomplete framebuffer deletes every partial allocation.
- AX-GPU-036 `bindHdrPostTarget(gl,target,clearColor)` validates live ownership and
  a four-component finite linear clear color in [0,1], binds its
  framebuffer, viewport, depth state, and clears color/depth for scene-linear draws.
- AX-GPU-037 `resolveHdrPostTarget(gl,target,exposure)` binds the default framebuffer,
  validates exposure `[0.0625,16]`, samples the HDR color through the documented
  Reinhard/sRGB transform, and submits one fullscreen triangle.
- AX-GPU-038 `destroyHdrPostTarget(gl,target)` deletes texture, renderbuffer,
  framebuffer, VAO, and program idempotently and marks the owner closed.

## Directional shadow control

- AX-GPU-039 `createDirectionalShadowTarget(gl,resolution)` creates one immutable
  DEPTH24 comparison texture/framebuffer and a fixed rigid/skinned depth program at
  power-of-two resolution `256|512|1024|2048|4096`. It owns exact depth bytes and
  deletes every partial resource on allocation, shader, or completeness failure.
- AX-GPU-040 `writeDirectionalShadowMatrix(lightDirection,center,radius,resolution,output)`
  accepts exact finite Float32 vectors of length three, normalized nonzero direction,
  radius `[1,10000]` metres, approved resolution, and exact caller matrix. It builds
  a stable orthographic light basis and snaps light-space X/Y translation to one
  shadow texel. Invalid input preserves output.
- AX-GPU-041 `beginDirectionalShadowPass(gl,target,matrix)` validates live ownership
  and exact finite matrix, binds the depth framebuffer/viewport, clears depth, enables
  front-face culling and bounded polygon offset, and publishes the light matrix.
- AX-GPU-042 `drawDirectionalShadowCaster(gl,target,mesh,models,modelOffset,palette)`
  accepts one live indexed scene mesh, Float32 matrix storage and aligned valid
  16-float offset, plus optional live joint palette up to 32 joints; it submits one
  deterministic indexed depth draw without allocation or subarray construction.
- AX-GPU-043 `endDirectionalShadowPass(gl)` restores back-face culling, polygon
  offset, and the default framebuffer before the color target is bound.
- AX-GPU-044 `destroyDirectionalShadowTarget(gl,target)` deletes texture, framebuffer,
  shaders/program ownership idempotently and marks the target closed.
