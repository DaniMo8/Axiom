# Phase 7 UI, camera pan, and playback specifications

Status: APPROVED FOR PRODUCTION  
Date: 2026-08-02

## AX-CAM-002 — `panOrbitTarget`

- Signature: `(target, yaw, pitch, distance, deltaX, deltaY,
  viewportHeight, verticalFov) => Float32Array`.
- Middle-button pixel deltas are converted to world distance at the orbit target:
  `2 * distance * tan(fov/2) / viewportHeight`.
- Panning occurs in camera-right and camera-up axes while preserving yaw, pitch,
  and distance. Dragging right/down moves the viewed subject right/down.
- Target is mutated only after all finite/range checks pass. Target components
  remain within `[-100000,100000]`; larger results clamp.
- No allocation; O(1); target may not alias internal camera storage.

## AX-ANI-006 — `setSceneAnimationPaused`

- Signature: `(engine, paused) => void`; boolean only.
- Pausing freezes animation time while rendering, camera control, diagnostics,
  and lifecycle remain active.

## AX-ANI-007 — `setSceneAnimationSpeed`

- Signature: `(engine, speed) => void`.
- Finite speed `[0.1,2]`; invalid input rejects before mutation.

## AX-ANI-008 — `seekSceneAnimation`

- Signature: `(engine, normalizedTime) => void`.
- Finite normalized time `[0,1]`; maps to the active clip duration and samples
  on the next frame. Rejects scenes without animation.

## UI composition

- A compact glass control panel separates View, Animation, Performance, and
  Engine tools without obscuring the model.
- Primary interaction help: left drag orbit, middle drag pan, wheel zoom.
- Animation provides play/pause, timeline, speed choices, and current clip/time.
- Destructive engine teardown is visually secondary and clearly labelled.
- Controls remain keyboard accessible, responsive at 320 CSS px, and respect
  reduced-motion preferences.
- Runtime diagnostics use `role="status"` with explicit atomic announcement,
  following W3C WCAG 2.2 technique ARIA22. Native button, range, select,
  details, and summary elements retain their platform keyboard semantics.
- Drawing-buffer sizing is independent of CSS layout: device scale is capped by
  the approved adaptive scale and WebGL maximum viewport dimensions.

## Approval gates

- Canonical yaw/pitch, zero delta, invalid inputs, scale with distance/FOV,
  repeated drag drift, and clamp tests.
- Pause freezes animation with continuing frames; play resumes without a time
  jump; speed ratios and seek endpoints pass.
- Browser pointer test verifies left orbit and middle-only pan, including pointer
  capture/release and context-menu suppression.
- Desktop/mobile layout, keyboard focus, lifecycle/context recovery, and warm
  performance must pass before approval.
