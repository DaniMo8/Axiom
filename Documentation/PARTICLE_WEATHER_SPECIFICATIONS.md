# bounded particle and weather specifications

Status: APPROVED AND PRODUCTION-INTEGRATED  
Date: 2026-08-08

Primary WebGL2 transform-feedback, high-speed particle, depth-aware composition,
stateless-cell, checkpoint, overflow, and context-loss research is canonical in
`../Research/PARTICLES_WEATHER_RESEARCH.md` and its experiment results.
The first closed production unit adopts H30-A for rain, snow, dust, and embers:
particle presentation is reconstructed from seed, cell, slot, and fixed tick. It
contains no gameplay authority, does not read back the GPU, and survives context
loss without a per-particle checkpoint.

## Stateless cosmetic field

- AX-PAR-001 `createCosmeticParticleField(definition)` requires a deeply frozen
  definition: kind `rain|snow|dust|embers|fire|smoke|splash|fog|grass`, uint32 seed, cell columns/rows `[1,256]`,
  slots per cell `[1,1024]`, cell size `[1,1024]` metres, vertical span `[1,10000]`
  metres, lifetime ticks `[1,65535]`, speed `[0,1000]` metres/second, and wind X/Z
  `[-1000,1000]` metres/second. Total particles must be `[1,200000]`. Output is an
  authentic frozen owner with scalar capacity, explicit bytes, generation, closed.
  It owns only one uint32 identity per cell plus fixed configuration; no particle
  position/velocity arrays are retained.
- AX-PAR-002 `setCosmeticParticleWind(owner, windX, windZ)` validates finite bounded
  components and publishes both atomically. Equal values do not increment generation.
- AX-PAR-003 `writeCosmeticParticleInstances(owner, tick, output)` accepts a safe
  integer fixed tick `[0,Number.MAX_SAFE_INTEGER]` and an exact caller-owned
  `Float32Array(capacity*4)`. It writes `(x,y,z,size)` in durable cell/slot order.
  Identity, age, phase, position, and kind size are pure integer-hash/finite formulas;
  30/60/144 Hz presentation of the same tick is identical. Failure leaves output
  unchanged. The warm path constructs no typed storage and returns capacity.
- AX-PAR-004 `hashCosmeticParticleInstances(owner, tick)` computes the same quantized
  presentation as AX-PAR-003 into reusable private scalar work and returns a uint32
  diagnostic/recovery hash without exposing or allocating the population.
- AX-PAR-005 `readCosmeticParticleFieldSnapshot(owner)` returns an independent frozen
  cold configuration, generation, byte count, and latest wind.
- AX-PAR-006 `destroyCosmeticParticleField(owner)` authentically and idempotently
  releases cell identity/configuration ownership; foreign owners reject.

All positions are scene-local metres. The authoring caller translates the field for
camera-centred weather. Roof collision, wetness, heat, damage, and visibility remain
separate authoritative environment events; this cosmetic field never invents them.
Overflow is impossible after validated creation because output is fixed and complete.
Rain/snow descend, dust/fog drift near ground, fire/embers/smoke rise, and splash uses a
bounded ballistic arc clamped at ground. These shapes remain cosmetic; authoritative
heat, visibility, wetness, and collision are separate M31 fields/events.
Grass is a static vertical-streak presentation driven by the same bounded wind input;
M31 environment fields own gameplay disturbance and persistent vegetation state.

## Acceptance

Independent oracle at boundary ticks; 30/60/144 fixed-tick identity; reversed caller
construction; all four kinds; uint32 seeds; maximum capacity and byte ledger; hostile
numeric/output/lifecycle cases; atomic wind; zero warm typed construction; Chromium
P50/P95/P99 for Safe/Balanced/Showcase; renderer/context-loss adoption; production UI
with reduced-motion suppression; and deterministic standalone regeneration.

## WebGL2 point renderer

- AX-GPU-031 `createCosmeticParticleRenderer(gl, capacity)` validates WebGL2 and
  capacity `[1,200000]`, compiles a fixed point-sprite program, and preallocates one
  dynamic `(x,y,z,size)` buffer and VAO. Output owns exact GPU handles, uniforms,
  capacity, and `capacity*16` estimated bytes; partial failure deletes every handle.
- AX-GPU-032 `drawCosmeticParticleInstances(gl, renderer, instances, count,
  viewProjection, color)` validates a live renderer, count `[0,capacity]`, exact
  `Float32Array(capacity*4)`, finite 4×4 matrix, and finite normalized RGBA. It
  uploads only the active prefix, draws one `POINTS` call with depth writes disabled
  and alpha blending, then restores depth-write and blend state. Zero count draws none.
- AX-GPU-033 `destroyCosmeticParticleRenderer(gl, renderer)` idempotently deletes
  VAO, buffer, and program. Context loss abandons invalid handles; AX-GPU-025
  reconstructs them from the stateless CPU field after restoration.

Points use circular fragment coverage and view-depth-scaled size. This bounded CPU-
reconstruction renderer is the control before transform-feedback adoption and uses
no texture, readback, sorting, or per-particle allocation.

## SceneEngine ownership

- AX-APP-123 `setSceneCosmeticParticleField(engine, field, color)` transfers one
  live AX-PAR-001 owner (or `null`) and normalized frozen RGBA into a live SceneEngine.
  Candidate CPU output and, when available, AX-GPU-031 resources allocate before
  publication. Success destroys the displaced field/resources exactly once; failure
  destroys the candidate and preserves prior authority. `null` clears weather.
- AX-APP-124 `readSceneCosmeticParticleSnapshot(engine)` returns a frozen cold
  enabled/capacity/tick/CPU/GPU byte projection without exposing instances or field.

Fixed simulation steps advance the cosmetic tick; every submitted frame reconstructs
that tick and performs one bounded draw. Context loss retains field/tick/CPU instances,
abandons invalid GPU handles, and rebuilds them on restoration. Engine destruction
destroys the transferred field and all CPU/GPU ownership.
