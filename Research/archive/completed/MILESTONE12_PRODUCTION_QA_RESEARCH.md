# Milestone 12 production QA completion research

Status: RESEARCH COMPLETE — CONTRACT AMENDMENT AUTHORIZED  
Date: 2026-08-04

## Scope

The remaining Milestone 12 gates are real-browser keyboard/accessibility,
mobile/high-DPI/clamp rendering, and development-only hot-path allocation
detection. Axiom must keep its zero-third-party-dependency policy.

## Selected techniques

1. Use Chrome DevTools Protocol `Input.dispatchKeyEvent` for Tab, Enter, Space,
   and arrow keys. Direct `.click()` is retained only for non-keyboard lifecycle
   coverage; it does not count as keyboard evidence.
2. Use CDP `Accessibility.getFullAXTree` and DOM focus/computed-style checks.
   Required named roles include the viewport, controls region, playback
   buttons, timeline slider, selects, file input, and live status.
3. Launch isolated profiles for 320x568 at 1x, 1280x720 at 2x, and a large
   desktop clamp case. Each case must render visible pixels and remain within
   WebGL maximum dimensions.
4. Test the maximum clamp without allocating a device-maximum screenshot:
   temporarily lower the engine's exposed maximum dimensions in the isolated
   verification page and require the production resize path to obey them.
5. Replace whole-framebuffer readback with bounded point samples. The old
   `width*height*4` diagnostic allocation becomes unsafe precisely in the
   maximum-canvas case it is supposed to test.
6. Install temporary Proxy constructors for typed arrays only after all cold
   ownership is built, run 120 animation frames, then restore them in `finally`.
   Any typed-array construction fails the gate and reports counts by type.
   Regular browser/driver allocations are outside the page realm and cannot
   contaminate this counter.

## Acceptance thresholds

- All expected controls are reachable in DOM order without focus traps.
- Focus is visibly styled; keyboard pause, timeline seek, and speed selection
  alter engine state.
- Accessibility tree exposes nonempty names and appropriate control/status
  roles; no duplicate element IDs or unlabeled interactive elements.
- Every viewport has positive sampled pixels, WebGL2, zero GL errors, clean
  logs, and canvas dimensions bounded by configured maxima.
- Desktop performance retains P95 <= 16.67 ms after warm-up; GPU time, when
  supported, must be finite and <= 8 ms.
- Hot 120-frame typed-array allocation count is exactly zero.

## Novel safety improvement

Viewport verification is treated as a memory test as well as a layout test.
All harness-side buffers are fixed at a few sampled pixels, so increasing the
canvas size cannot make the QA tool itself consume memory proportional to the
framebuffer. This avoids a common measurement failure where diagnostics create
the regression they are intended to detect.
