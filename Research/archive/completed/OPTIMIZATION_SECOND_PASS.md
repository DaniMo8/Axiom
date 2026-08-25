# Optimization research — adversarial second pass

Status: Reviewed research; experimental decisions are not production approval  
Date: 2026-08-02

## Question

Which widely repeated engine optimizations remain beneficial under WebGL 2's
validation model, browser scheduling, opaque drivers, mobile GPUs, and managed
JavaScript memory—and which should be rejected until measured?

## Findings and decisions

### 1. Measure CPU and GPU on separate timelines

CPU frame duration is not GPU duration. Normal WebGL submission is asynchronous;
blocking queries can accidentally turn instrumentation into the bottleneck.
`EXT_disjoint_timer_query_webgl2`, when present, supplies elapsed GPU timing that
must be collected in later frames and discarded when the GPU reports a disjoint
event.

Decision:

- APPROVE the architecture of a preallocated ring of GPU timer queries.
- Poll a bounded number of old queries per frame; never wait for one.
- Treat missing extension support as “GPU time unknown,” not zero.
- Never adapt quality from a single GPU sample.

### 2. Shader compilation must not become frame jank

Browsers may compile concurrently, but checking link state can block.
`KHR_parallel_shader_compile` exposes non-blocking completion polling. Context
loss makes completion true specifically to prevent an infinite poll.

Decision:

- Compile all required shaders, then link all programs.
- Poll completion across frames when the extension exists.
- Build mandatory milestone programs before starting interactive rendering on
  platforms without the extension.
- Cache source and complete creation descriptions for reconstruction, not native
  binaries, which WebGL does not portably expose.

### 3. Dynamic buffer updates need cost-aware coalescing

One upload per changed object minimizes transferred bytes but maximizes validated
API calls. Uploading one large range minimizes calls but may copy large clean
gaps. Neither extreme is generally optimal.

Experimental hypothesis H-UPLOAD-1:

Given sorted dirty byte intervals and a calibrated “call cost expressed as
equivalent bytes,” merge adjacent intervals exactly when their clean gap is no
larger than that cost. Under the model

`cost = uploadedBytes + uploadCalls * equivalentCallBytes`

this local rule is globally optimal because each boundary has an independent
choice: pay its gap bytes or pay one extra call.

This is more precise than a fixed “merge nearby changes” rule. It can adapt to a
device/browser profile, usage type, and buffer size. It remains experimental
until real WebGL tests validate that the simple cost model predicts frame time.

### 4. Rotating streaming buffers beat assumed orphaning only sometimes

Desktop OpenGL advice often recommends reallocating a buffer store (“orphaning”)
to avoid waiting on in-flight data. WebGL implementations translate calls across
different native graphics APIs, so the optimization is not a portable semantic
guarantee.

Decision:

- Begin with immutable-capacity buffers and bounded `bufferSubData` ranges.
- Experiment with a 2–3 buffer rotation only for proven streaming bottlenecks.
- Never wait on a fence in the main loop. If every ring segment is busy, reuse
  prior render data or reduce optional work.
- Compare total frame percentiles and memory, not upload microseconds alone.

### 5. GPU occlusion queries are not the first visibility layer

Queries return asynchronously. Waiting defeats their purpose, while delayed
answers can pop or wrongly hide newly visible objects unless tests are
conservative. Querying many small objects also adds submissions.

Decision:

- First use CPU frustum culling and spatial hierarchy traversal.
- Consider hierarchical, temporally coherent occlusion only for large occluders
  and expensive groups.
- A previously invisible group is periodically retested; camera cuts invalidate
  history; newly spawned/moved objects default visible.
- No per-object query strategy is approved.

### 6. Meshlets and GPU-driven rendering are backend-dependent

Meshlet/cluster rendering excels when compute shaders build visibility and
indirect draw streams. WebGL 2 has no portable compute or multi-draw-indirect
core path. `WEBGL_multi_draw` can reduce CPU calls when available but remains an
optional extension and still needs CPU-prepared arguments.

Decision:

- Store meshes so offline or worker-side clustering can be added later.
- Use indexed meshes, post-transform-cache-aware ordering, instancing, and
  material batching first.
- Test CPU cluster culling only for meshes whose triangles cover multiple spatial
  regions; it can make small objects slower.

### 7. Reverse-Z is not a universal WebGL baseline

Reverse-Z's dramatic precision benefit is associated with floating-point depth
and a zero-to-one clip convention. WebGL's portable baseline uses OpenGL clip
depth and commonly fixed-point depth storage. Optional clip-control and floating
depth support cannot define the maximum-compatibility path.

Decision:

- Use conventional depth initially, choose the largest tolerable near plane, and
  keep far distance bounded.
- Partition exceptional scales or use camera-relative coordinates.
- Evaluate reverse-Z only as a capability tier with quantified precision and
  bandwidth cost.

### 8. Data-oriented layout is access-pattern-specific

Pure structure-of-arrays improves scans that consume a few fields but costs more
loads and indirection for code that always consumes a complete small record.
JavaScript engines also optimize object shapes in implementation-specific ways.

Decision:

- Benchmark representative operations, not synthetic property access alone.
- Use SoA for transforms, bounds, visibility flags, and render keys that are
  processed in bulk.
- Keep cold descriptions and lifecycle metadata as stable-shape objects.
- Avoid premature archetype ECS complexity in the rendering milestone.

### 9. Frame adaptation requires two signals and hysteresis

CPU and GPU bottlenecks demand different action. Resolution reduction helps
fragment/GPU pressure but does little for CPU submission. Culling or simulation
frequency reduction helps CPU work but may not fix fill rate.

Experimental hypothesis H-BUDGET-1:

- Maintain robust rolling CPU and delayed GPU percentiles.
- Change quality only after sustained over/under-budget windows.
- Select an action from bottleneck classification rather than decrementing one
  monolithic quality level.
- Apply cooldown and asymmetric thresholds: degrade quickly, restore slowly.
- Quantize resolution to avoid continuous render-target churn.

The invariants are bounded quality, no oscillation under alternating noise, and
eventual recovery under sustained headroom.

### 10. Responsiveness is more than animation callback duration

Browser rendering includes animation callbacks, style/layout, observers, and
other main-thread tasks. A canvas engine can have a fast internal timer and still
produce delayed frames or input. Long-animation-frame observation can add useful
diagnostics where available, but is not broadly portable enough to be required.

Decision:

- Keep engine UI DOM changes out of the frame loop.
- Record input-to-simulation and input-to-present approximations separately.
- Optionally observe long animation frames as supplemental diagnostics.

## Breakthrough candidates, ranked

1. **Cost-model dirty-range compaction** — high feasibility, immediate CPU and
   bandwidth relevance, easy correctness testing.
2. **Bottleneck-directed quality controller** — high user-visible value; must be
   tested against oscillation and false classification.
3. **Resource temperature ledger** — likely memory stability improvement; needs
   representative asset traces.
4. **Frame-interest scheduler** — potentially large scalability gain, but quality
   scoring is game-specific and starvation prevention is difficult.
5. **Predictive visibility warm-up** — useful for corridor/portal worlds; lower
   generality and sensitive to prediction error.

“Breakthrough” is a result label, not a design label. None will receive that
description until it wins repeatable end-to-end tests on multiple device classes.

## Primary sources

- Khronos, [WebGL 2 specification](https://registry.khronos.org/webgl/specs/latest/2.0/)
- Khronos, [WebGL extension registry](https://registry.khronos.org/webgl/extensions/)
- Khronos, [EXT_disjoint_timer_query_webgl2](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/)
- Khronos, [KHR_parallel_shader_compile](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/)
- Khronos, [WEBGL_lose_context](https://registry.khronos.org/webgl/extensions/WEBGL_lose_context/)
- Khronos, [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)
- WHATWG, [HTML animation frames](https://html.spec.whatwg.org/multipage/imagebitmap-and-animations.html#animation-frames)
- Chrome team, [Long Animation Frames API](https://developer.chrome.com/docs/web-platform/long-animation-frames)
- Khronos, [OpenGL ES 3.0 specification](https://registry.khronos.org/OpenGL/specs/es/3.0/es_spec_3.0.pdf)
