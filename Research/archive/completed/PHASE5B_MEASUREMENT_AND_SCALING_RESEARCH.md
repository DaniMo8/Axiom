# Phase 5B measurement and scaling research

Status: reviewed design input  
Date: 2026-08-02

## Problem correction

The Phase 5 experiment used request-animation-frame intervals. That is a valid
end-to-end presentation measure, but it cannot identify whether missed frames
come from GPU work, JavaScript, asset processing, tab scheduling, or compositor
contention. The initial 7.00 ms observation and later 55–62 ms clean results
demonstrated that one signal and one browser session are insufficient.

## Authoritative findings

- WebGL 2 exposes asynchronous elapsed GPU queries through
  `EXT_disjoint_timer_query_webgl2`. Results must be polled in later frames and
  discarded whenever `GPU_DISJOINT_EXT` is true.
- Query availability must be checked before reading the result. Waiting or
  forcing GPU completion would invalidate the measurement and stall rendering.
- glTF tangent-space normal mapping requires tangent orientation compatible with
  the source UV parameterization. When tangents are absent, the glTF specification
  recommends MikkTSpace generation; a merely averaged tangent is not an acceptable
  compatibility substitute.
- A tangent `vec4` costs four floats per vertex. For the active 165,576-vertex LOD
  this is 2,649,216 bytes, so stored tangents require a measured GPU-time benefit.

## Phase 5B decisions

1. Add a fixed-capacity, allocation-free GPU-query ring. Unsupported extension
   means GPU timing is unavailable, never a startup failure.
2. Keep request-animation-frame P95 as the end-to-end signal and GPU milliseconds
   as a diagnostic signal. Neither replaces the other.
3. Add a deterministic resolution controller with asymmetric hysteresis:
   degradation is quick, recovery is deliberately slow, changes are quantized,
   and cooldown prevents oscillation.
4. Lower resolution when either valid signal exceeds budget. Raise it only when
   all available signals have sustained headroom.
5. Do not integrate PBR, stored tangents, or adaptive scaling until the measurement
   and controller functions pass isolated tests and real-browser query lifecycle.

## Measured result

The measurement/controller composition passed production integration. On the
Phase 4 `test.glb` renderer it reported 7.00 ms frame P95 and 0.09 ms GPU elapsed
time at 2.0 drawing-buffer scale. This clean separation is important: the scene's
geometry submission is not GPU-bound in the reference run, strengthening the
hypothesis that the rejected derivative PBR shader was dominated by fragment
work or its software/driver translation rather than mesh throughput.

## Outside-the-box candidate

Later shader A/B runs should use a *quality debt ledger*: resolution reductions
accumulate debt, and spare GPU time first repays that debt before enabling more
expensive BRDF or normal-map tiers. This prevents independent quality systems
from all upgrading simultaneously. It remains a hypothesis, not an approved
function in this batch.

## Primary sources

- Khronos, [EXT_disjoint_timer_query_webgl2](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/)
- Khronos, [glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)
- Khronos, [glTF Sample Viewer](https://github.com/KhronosGroup/glTF-Sample-Viewer)
- Khronos, [glTF sample assets](https://github.com/KhronosGroup/glTF-Sample-Assets)
