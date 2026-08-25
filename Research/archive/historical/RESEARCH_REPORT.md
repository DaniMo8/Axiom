# 3D engine research report

Status: Initial review; living document  
Date: 2026-08-02

## Primary conclusions

### Browser graphics baseline

WebGL is the browser's standardized low-level, shader-based interface derived
from OpenGL ES. WebGL 2 exposes the OpenGL ES 3.0 class of features while adding
portable validation and defined behavior. This makes it the most compatible
modern baseline for this engine; WebGPU remains a later backend.

### GPU submission and state

- Batch compatible draws and use instancing where it reduces submissions.
- Create static vertex-array and framebuffer state ahead of the hot loop.
- Use immutable texture storage in WebGL 2, followed by sub-image uploads.
- Discard transient framebuffer attachments on tile-based mobile GPUs.
- Avoid blocking calls such as error queries, parameter queries, CPU
  `readPixels`, and buffer readback during production frames.
- Compile and link shader groups before checking final link results; use parallel
  shader compilation opportunistically when available.

### Memory

WebGL cannot portably report available VRAM. Track estimated resource sizes and
apply a drawing-buffer-pixel-scaled budget. Delete WebGL handles eagerly; do not
delegate GPU lifetime to JavaScript garbage collection. Use typed-array pools
and caller-owned outputs for CPU hot data.

### Frame pacing

Animation-frame timestamps must drive rendering. Simulation uses a clamped,
fixed step with a maximum catch-up count. Expensive preparation can move to a
worker only behind a capability boundary; `OffscreenCanvas` is optional rather
than architectural, preserving compatibility and simpler context recovery.

### Robustness

Context loss destroys graphics resources and can happen for memory, power, or
system reasons. The engine keeps authoritative state separate from GPU objects,
prevents default loss handling, pauses submission, and reconstructs resources
after the restoration event. The standardized loss extension enables automated
testing of this path.

### Data-oriented organization

Contiguous data improves locality when a system repeatedly scans many entities,
but ECS is not automatically faster. The design should follow measured access
patterns: structure-of-arrays for transforms/bounds and compact render queues;
ordinary objects for sparse, cold metadata. Fine-grained worker tasks can cost
more in coordination than they save.

## Improvements adopted over common engine patterns

1. Treat allocation behavior and GPU synchronization as part of every function
   contract.
2. Make context reconstruction a first-class test, not an error-page afterthought.
3. Couple cache eviction to pixel-scaled VRAM estimates and rebuild cost.
4. Enforce approved-call reachability statically at module boundaries.
5. Track percentile frame times and high-water memory, not flattering averages.
6. Separate authoritative fixed simulation from visibility-driven update rate.
7. Require an explicit quality invariant for every adaptive optimization.

## Sources

- Khronos, [WebGL overview](https://www.khronos.org/webgl/)
- Khronos, [WebGL 2.0 specification](https://registry.khronos.org/webgl/specs/latest/2.0/)
- Khronos, [WebGL 1.0 specification and context lifecycle](https://registry.khronos.org/webgl/specs/latest/1.0/)
- Khronos, [WEBGL_lose_context extension](https://registry.khronos.org/webgl/extensions/WEBGL_lose_context/)
- MDN, [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)
- WHATWG, [HTML animation frames](https://html.spec.whatwg.org/multipage/imagebitmap-and-animations.html#animation-frames)
- WHATWG, [OffscreenCanvas](https://html.spec.whatwg.org/multipage/canvas.html#the-offscreencanvas-interface)
- Khronos, [WebGL 2.0 API reference](https://www.khronos.org/files/webgl20-reference-guide.pdf)
- Cal Poly, [Implementation and Analysis of the Entity Component System Architecture](https://digitalcommons.calpoly.edu/theses/2389/)

The browser guidance above is normative for initial architecture. Academic ECS
results motivate benchmarks, not an assumption that one layout always wins.
