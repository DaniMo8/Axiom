# visual-quality pipeline and unified governor research

Status: RESEARCH — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## Evidence and compatibility ladder

Filament documents efficient mobile PBR, split-sum specular IBL, spherical-harmonic
diffuse irradiance, prefiltered environment maps, DFG lookup/approximations, material
precision selection, physical light units, tone mapping, and gamut management.
Axiom adopts these mathematical controls but writes its own implementation.
<https://google.github.io/filament/Filament.md.html>

WebGL optional capabilities such as float render targets and disjoint timer queries
must be explicitly requested and cannot define the minimum renderer.
<https://registry.khronos.org/webgl/extensions/>

Parallel-split shadow maps divide the view range and a practical split blends
uniform/logarithmic placements. Axiom selects stable cascaded sun shadows as the
control, with one/two/three cascades by tier and measured texel stabilization.

## Frame graph and color contract

Rendering is an explicit acyclic pass/resource graph compiled at context creation or
quality change. Every transient texture declares format, dimensions, samples,
producer, consumers, clear state, and lifetime; non-overlapping compatible owners
may alias only after a measured experiment. Context reconstruction deterministically
recreates the graph from capabilities and requested tier.

All lighting is scene-linear. Texture ownership remains immutable sRGB for base/
emissive color and linear for data. Tier 0 renders directly to the default target
with a bounded analytic tone curve. Tier 1 prefers `RGBA16F` only when renderability,
filtering, completeness, and a live probe pass; otherwise an RGBM/shared-exponent or
LDR fallback is selected. Output applies declared exposure, tone map, gamut clamp,
and final sRGB conversion exactly once.

## Lighting and shadows

Directional sun/moon, bounded punctual lights, ambient SH, and prefiltered specular
IBL share physical-ish units and exposure. Tier 0 uses sun plus ambient and limited
punctual lights. Tier 1 adds IBL and one/two stable shadow cascades. Tier 2 may use
three cascades, more lights/probes, volumetrics, and post effects.

Cascades use practical splits, receiver/caster bounds, texel-snapped projections,
slope/normal bias in world units, PCF kernels by tier, overlap blending, dirty
generation caching, and an atlas byte ledger. Dynamic caster budgets are explicit.
Point-light cubemap shadows and virtual shadows are rejected initially on WebGL2
cost/complexity grounds; they need separate evidence.

Reflection probes are immutable derived assets or budgeted runtime captures. Probe
selection/blending uses spatial volumes and priority. Sky/IBL processing happens in
the editor or bounded incremental jobs, never as hidden synchronous frame work.

## Post-processing

Required: exposure, tone map, color conversion. Optional ordered passes: SSAO,
bloom, fog/volumetrics, color grading, antialiasing/upscale. Motion blur and temporal
AA are disabled for reduced-motion/accessibility and until motion-vector/ghosting
gates pass. Every effect has a bypass path and input/output visual contract.

Golden scenes cover skin, metals/dielectrics, emissive, normal/occlusion, sun/shadow
edges, indoor IBL, terrain/water/grass, particles/fog, transparency, high contrast,
dark adaptation, thin geometry, motion, and context recovery. Metrics include linear
pixel error, SSIM-like structure, edge error, temporal flicker, ghost trail, exposure
stability, CPU/GPU P50/P95/P99, bytes, and thermal trend.

## Unified quality governor

The governor observes smoothed CPU/GPU frame times, disjoint/invalid timings, memory
ledgers, queue overflows, visibility, DPR, power/reduced-motion hints, and user tier.
It changes optional presentation only; authoritative tick rates/state never change.

Knobs include resolution scale, shadow cascades/resolution/update cadence, punctual
light count, IBL/probes, post passes, fog steps/resolution, particle capacity,
water/grass detail, terrain rings, animation update distance, and upload/residency
budgets. Changes use hysteresis, cooldowns, maximum step size, and deterministic
priority. Memory emergencies degrade synchronously by a predefined ladder.

## Novel hypotheses

### H32-A — perceptual benefit per measured microsecond

Each optional job estimates bounded screen-space benefit and measured cost, then a
fair scheduler chooses the highest value/cost under subsystem minimum service.
Adopt only if a representative fluctuating workload improves aggregate golden-scene
quality >=15% at equal P95 frame time versus fixed tier, never misses the hard frame
ceiling more often, and no subsystem starves beyond its declared interval.

### H32-B — transient attachment aliasing

Compile lifetimes and share compatible textures. Adopt if GPU estimated bytes fall
>=20%, all pass outputs/context recovery match, no driver completeness issue occurs
on the available matrix, and compile complexity is bounded. Otherwise own each.

### H32-C — shadow value scheduler

Update cascades/probes by projected change and staleness rather than every frame.
Adopt if shadow GPU drops >=40%, maximum dynamic-caster latency is bounded, and
temporal edge error passes. Critical near cascade retains guaranteed service.

### H32-D — precision specialization

Use mediump only where an interval/error proof and real-device corpus pass. Adopt
per shader expression if image error is below tolerance and affected mobile GPU time
improves >=10%; otherwise retain highp.

## Safe/Balanced/Showcase targets

Safe: 30 FPS, <=22 ms GPU, <=8 ms render CPU, <=256 MiB total GPU estimate.
Balanced: 60 FPS, <=12 ms GPU, <=4 ms render CPU, <=512 MiB.
Showcase: 60 FPS, <=14 ms GPU with richer effects, <=6 ms CPU, <=1 GiB only when
capability/memory evidence supports it. Hard browser frame budget includes all
systems; subsystem budgets cannot be summed beyond it.

## Required experiments

Capability probe/FBO corpus; HDR/LDR equivalence; tone/gamut references; cascade
stability/bias/peter-panning; IBL references; frame-graph alias failure injection;
each post bypass and context loss; fluctuating CPU/GPU/memory governor traces; user
tier lock, reduced motion, battery/thermal signals where exposed; budget GPU golden
scenes and temporal captures. No production API is approved.
