# Milestone 18 capability tiers and delivery research

Date: 2026-08-06  
Status: REVIEWED FOR SPECIFICATION

WebGL 2 core is Axiom's portable graphics baseline. Optional Khronos extensions
must improve measurement or startup without becoming correctness dependencies:
timer queries provide asynchronous GPU evidence; parallel shader compile permits
non-blocking completion polling; multi-draw reduces submission overhead for
large repeated workloads. Context loss invalidates every native capability
owner and therefore requires rediscovery during reconstruction.

Sources:

- https://registry.khronos.org/webgl/specs/2.0/
- https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/
- https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/
- https://registry.khronos.org/webgl/extensions/WEBGL_multi_draw/

Decision: a small immutable capability record is captured once per context.
Tier 0 uses direct Lambert/normal-free shading; Tier 1 uses PBR without normal
mapping; Tier 2 uses the current derivative-normal PBR. Adaptive resolution
continues to react to measured load independently of the starting tier.

The current portable skin profile remains 32 joints per draw. Larger rigs fail
with a clear import error rather than silently truncating weights. The asset
pipeline milestone will partition larger skins into <=32-joint primitives;
runtime CPU skinning is rejected as an implicit fallback because it multiplies
per-frame vertex bandwidth and undermines budget-hardware predictability.

Delivery remains one standalone `index.html` plus self-written emitted modules
served over HTTP. Direct `file:` module execution is not a supported browser
origin; the included local server is the compatibility path.
