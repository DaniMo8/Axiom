# Milestone 12 production QA contract amendment

Status: APPROVED — see `MILESTONE12_PRODUCTION_QA_VERIFICATION.md`  
Date: 2026-08-04  
Research: `../../../Research/MILESTONE12_PRODUCTION_QA_RESEARCH.md`

No new export is introduced. AX-TOOL-CDP-005
`runAxiomBrowserVerification` gains one optional input while retaining its
existing default behavior.

## AX-TOOL-CDP-005 amended input

- Existing inputs remain unchanged.
- `scope?: "full" | "viewport" | "clamp"`, default `"full"`.
- Any other value throws `RangeError` before process ownership begins.

## Full scope additions

- Dispatch keyboard events only: traverse the expected focus order, verify
  visible focus, pause animation, seek the timeline, and change playback speed.
- Read the browser accessibility tree and require named landmark, button,
  slider, combobox/file-input, and status semantics.
- Temporarily proxy Float32/64, Uint8/16/32, and Int32 constructors in the page;
  run 120 requestAnimationFrame callbacks; restore every constructor even on
  failure; require zero typed-array construction.
- Fail when P95 exceeds 16.67 ms or available GPU time exceeds 8 ms.

## Viewport scope

- Load the production default scene and wait for 120 samples.
- Apply CDP device metrics and reload so the CSS viewport equals the requested
  dimensions even when the headless browser enforces a larger outer-window
  minimum.
- Return bounded sampled-pixel, canvas/CSS dimensions, devicePixelRatio,
  diagnostics, WebGL, GPU-error, layout-overflow, focus-label, and AX evidence.
- Do not import assets or exercise lifecycle interactions.

## Clamp scope

- Behaves like viewport scope after setting isolated-page engine maxima to
  1024x768 and forcing one production frame boundary.
- Canvas width/height must not exceed those maxima and must reach at least one
  maximum dimension when the requested drawing size is larger.

## Command-line matrix

The required browser script runs:

1. full desktop: 1280x720, 1x;
2. mobile: 320x568, 1x, viewport scope;
3. high-DPI: 1280x720, 2x, viewport scope;
4. clamp: 1920x1080, 2x, clamp scope.

All child/profile cleanup rules from the original approved contract remain.

## Private tooling helpers

- `collectAccessibilityEvidence(client)` — reads one full AX tree and returns a
  JSON-safe role/name summary; read-only, bounded to returned nodes.
- `collectViewportEvidence(client)` — returns CSS/canvas sizes, DPR, overflow,
  duplicate-ID and unlabeled-control findings; read-only.
- `runTypedArrayTripwire(client, frameCount)` — frameCount integer `[1,600]`;
  temporarily proxies the documented typed arrays, restores in `finally`, and
  returns per-type construction counts.
- `dispatchKey(client, type, key, code)` — sends one validated CDP key event;
  no page mutation beyond normal browser input behavior.
