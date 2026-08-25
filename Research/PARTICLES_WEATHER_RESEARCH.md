# particles, fire, smoke, rain, fog, dust, and splashes

Status: RESEARCH — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## Evidence and platform boundary

WebGL 2 transform feedback captures vertex-shader outputs into buffers and can use
rasterizer discard. It is available in the required core API, but exact limits and
driver behavior must be capability-probed and context-recovery tested.
<https://registry.khronos.org/webgl/specs/latest/2.0/#5.1>

Large translucent effects are fill-rate bound; rendering soft, low-frequency
particles to a reduced-resolution target can greatly reduce overdraw, while sharp
debris is unsuitable. Axiom adopts effect-class-specific resolution rather than
one global particle buffer.
<https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-23-high-speed-screen-particles>

Volumetric raymarching can amortize samples with jitter and temporal reconstruction
but must measure disocclusion/ghosting. Tier 0 retains analytic height/distance fog.
<https://arxiv.org/abs/1609.05344>

## Authoritative versus cosmetic ownership

Authoritative particles are fixed-tick CPU records with declared maximums and only
exist when gameplay needs exact collision/state: projectiles, damaging embers,
collectible debris, or trigger volumes. They use M27 queries and publish M25 events.

Cosmetic particles are GPU transform-feedback populations or stateless analytic
instances. They never determine gameplay, cannot be read back, and reconstruct from
immutable emitter definitions plus seed, event sequence, and tick after context
loss. CPU fallback uses the same event stream at lower capacity.

Emitters declare shape, rate/bursts, lifetime, initial distributions, forces,
collision mode, sprite/mesh, blend/depth mode, lighting, bounds, priority, and hard
capacity. Spawn accumulation is fixed-point. Overflow uses a declared policy
(reject-new, replace-oldest, or priority reservoir) and increments diagnostics.

Transform feedback ping-pongs two fully owned buffers/VAOs. Publication validates
varying layout, stride, capacity, and capability limits. Simulation/render never
alias the same live range. Context loss discards GPU state and deterministic warm
reconstruction bounds replay work.

## Effect composition

- Fire: bounded flame sprites/ribbons, emissive light request, smoke/ember child
  events, and optional M31 heat-field deposit. Fuel/burning gameplay is M24/M25,
  not inferred from pixels.
- Smoke/dust: soft low-resolution particles with depth-aware upsample; density
  contributes cosmetically to fog but authoritative sight uses explicit volumes.
- Rain: camera-relative seeded streak cells plus bounded world impact events. Roof
  shelter comes from coarse M27/M31 queries; wetness is deposited into M31 fields.
- Fog: Tier 0 analytic distance/height; Tier 1 low-resolution froxel-like slices or
  raymarch with blue-noise jitter; Tier 2 temporal reconstruction only after gates.
- Splashes: M31 water emits bounded cosmetic events; no feedback loop from rendered
  splashes to water state.

Transparent submission is partitioned by effect and resolution. Soft particles use
scene depth where available. Weighted blended transparency is an M32 experiment;
until approved, bounded back-to-front bins and premultiplied alpha are the control.

## Novel hypotheses

### H30-A — stateless cell populations

Derive rain/distant dust/fireflies from `(seed, cell, slot, tick)` without persistent
particle state. Adopt per suitable effect if memory falls by >=90%, camera/30/60/144
Hz traces remain deterministic, and visual error versus stateful control passes.

### H30-B — priority reservoir overflow

Use deterministic weighted reservoir keys to retain higher screen-space/event value
under saturation. Adopt if golden-scene perceptual error improves >=20% over oldest-
drop, CPU cost stays <=0.2 ms/10k requests, and reorder gives identical selection.

### H30-C — bounded reconstruction checkpoint

Keep small emitter checkpoints every N ticks so context restoration replays <=120
ticks. Adopt if checkpoint bytes are <=10% of live GPU state and restoration output
matches uninterrupted simulation within declared f32 tolerance.

### H30-D — effect-local dynamic resolution

Allocate low-resolution targets by projected frequency/coverage. Adopt if fill cost
drops >=40%, edge/temporal metrics pass, and target churn is prevented by 30-frame
hysteresis. Sharp effects remain full resolution.

## Required experiments and Safe budgets

Transform-feedback CPU oracle; spawn/lifetime/overflow boundaries; 1M requested and
250k resident cosmetic particles; 10k authoritative ceiling attack; context loss at
every phase; emitter reorder; fire/rain/smoke interaction; roof shelter; depth edge;
rapid camera; temporal flicker; Tier 0 CPU fallback. Safe ceilings: 250k cosmetic,
10k authoritative, 64 MiB GPU, 16 MiB CPU, <=1 MiB/frame uploads, <=3 ms GPU and
<=1 ms CPU for all effects. Every degradation is explicit and measurable.

No production API is approved.
