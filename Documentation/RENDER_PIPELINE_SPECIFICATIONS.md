# Render Pipeline Specifications

AX-REN-012 compiles one immutable renderer-level profile for material and procedural
texture load, LOD/HLOD distances, occlusion, screen/probe reflections, probe count,
bloom and tone mapping, plus frame and memory budgets. Performance, balanced, and
cinematic are explicit policies rather than demo presets.

AX-REN-013 converts current measured demand into stable per-object LODs, HLOD and
occlusion counts, reflection/probe selection, post-processing passes, a quality
scale, budget flags, and a deterministic receipt hash. AX-REN-014 produces a bounded
deterministic RGBA texture preview from the same profile.

## How to use

Open **Collider & physics asset**, then **Renderer quality, LOD & budgets**. Edit the
JSON profile and choose **Validate & preview renderer plan**. The visible receipt
shows selected LODs, culled objects, reflections, post-processing, adaptive scale,
texture bytes, and hash. Agents call AX-REN-012 through AX-REN-014 with frozen inputs
and receive frozen plans or caller-owned texture bytes.
