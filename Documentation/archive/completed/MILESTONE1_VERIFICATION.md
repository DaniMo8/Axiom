# Milestone 1 verification report

Status: PASSED  
Date: 2026-08-02

## Delivered behavior

- Dependency-free WebGL 2 renderer
- Strict TypeScript source and native ES-module output
- Indexed, face-normal cube mesh
- Vertex/fragment shaders with directional diffuse and ambient lighting
- Depth testing, back-face culling, responsive drawing buffer, DPR cap
- Orbit camera through pointer drag
- Exponential wheel zoom with bounded distance
- World-space camera rays and conservative ray–sphere selection
- Selected/unselected visual feedback
- Median and P95 frame-time diagnostics
- Explicit start, stop, destruction, and context-recovery controls
- GPU byte estimate and triangle count

## Automated verification

- Strict TypeScript compilation: passed
- Tests: 37 passed, 0 failed
- Mock GPU coverage: compilation/link failures, validation-before-allocation,
  partial resource allocation, shader ownership, idempotent destruction
- Math coverage: matrix aliasing, projection depth, degenerate camera bases,
  normalized rays, tangent/inside/behind intersection cases
- Diagnostics coverage: circular overwrite, empty/full statistics, source
  preservation

## Browser verification

Browser: Codex in-app Chromium-class browser, WebGL 2

- Rendered 12 lit indexed triangles without console warnings or errors.
- Moving the pointer from cube to viewport corner changed selection feedback from
  orange to blue.
- Pointer dragging changed the camera view.
- Wheel input changed camera distance.
- Stop produced byte-identical screenshots 250 ms apart.
- Start resumed animation and produced a changed screenshot.
- `WEBGL_lose_context` loss followed by restoration rebuilt resources and resumed
  diagnostics with no warning or error.
- Destroy stopped further visual changes without warnings.
- 390x844 viewport retained a valid canvas, legible diagnostics, accessible
  controls, and rendered scene without overflow-related failure.

## Allocation and synchronization review

- Matrices, camera vectors, rays, statistics, and callback objects are allocated
  during initialization and reused.
- No capability, error, shader, program, framebuffer-status, or readback query is
  made in the hot frame path.
- Maximum viewport limits are queried once during initialization.
- One diagnostic string is produced every 15 frames; this cold reporting
  allocation is explicitly allowed by the contract.
- GPU resources have explicit ownership and cleanup; context restoration recreates
  them from retained static descriptions.

## Known scope limits

- This milestone uses a procedural built-in mesh rather than an asset loader.
- Lighting is one directional light, forward-rendered.
- Broad-phase scene culling, texture resources, mesh loading, ECS storage, and
  collision manifolds belong to later documented batches.
- Mobile verification here tests responsive browser behavior, not physical mobile
  GPU thermal or tile-renderer performance.

