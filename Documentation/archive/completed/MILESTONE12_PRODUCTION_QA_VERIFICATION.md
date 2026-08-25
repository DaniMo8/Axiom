# Milestone 12 production QA completion verification

Status: APPROVED AND PRODUCTION VERIFIED  
Date: 2026-08-04

## AX-TOOL-CDP-005 amendment result

The optional `full`, `viewport`, and `clamp` scopes are approved. Default calls
remain full verification. Invalid scope fails before process/profile ownership.

## Real keyboard and accessibility

- Physical-key CDP events traversed this exact visible focus order: play,
  pause, timeline, clip, speed, file import, Engine tools summary.
- Every stop had a nonzero visible outline. Space activated pause/play;
  ArrowRight sought the timeline; ArrowDown selected 1.5x playback.
- Chrome's accessibility tree exposed 84 nonignored desktop nodes, all required
  control names, and a live status role. DOM inspection found zero duplicate IDs
  and zero unlabeled interactive elements.
- The missing summary focus treatment found during the audit was corrected and
  is now statically and dynamically verified.

## Rendering matrix

| Case | Exact CSS viewport | Drawing buffer | Result |
|---|---:|---:|---|
| Desktop 1x | 1280x720 | 1280x720 | PASS |
| Mobile 1x | 320x568 | 320x568 | PASS |
| High-DPI 2x | 1280x720 | 2560x1440 | PASS |
| Clamp 2x | 1920x1080 | 1024x768 configured maximum | PASS |

Every case used real WebGL2, rendered positive sampled pixels, had no horizontal
overflow, no WebGL error, no warning/error log, and a complete accessibility
tree. CDP device metrics guarantee the 320 case is truly 320 CSS pixels despite
Chrome's 500-pixel minimum outer window.

## Allocation and performance

- A 120-frame page-realm tripwire recorded zero constructions across
  Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, and
  Int32Array after cold ownership.
- Pixel evidence uses a fixed 64x64 readback rather than memory proportional to
  framebuffer size.
- Desktop P95 was 7.00–7.10 ms against the 16.67 ms gate. GPU time was
  0.12–0.18 ms against the 8 ms gate.

## Repository gates

- 90 governed exports; production imports approved.
- 120/120 automated tests passed.
- Strict production, tests, tools, and experiments compilation passed.
- Four asset hashes and deterministic rig regeneration passed.

Milestone 12 is complete. `npm run check` now performs all required production
QA without an undocumented manual file-chooser or viewport step.
