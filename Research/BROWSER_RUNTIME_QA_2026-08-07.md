# Browser runtime QA — 2026-08-07

Status: CONFIRMED DEFECT EVIDENCE

The in-app Chromium run loaded `animation.glb`, rendered its selected skinned mesh
with the constant-pixel cyan outline, exposed all 20 animation clips, and completed
rapid `Quick_Walk` → `Running` → `Walking` selection with a finite animated pose.

After the adaptive quality controller reduced its published pixel-density scale to
`0.88`, every subsequent frame threw `RangeError: invalid drawing-buffer limits`.
The engine passes `resolutionController.scale` to AX-PLT-002, while AX-PLT-002's
legacy contract accepts only `[1,4]`. Historical Phase 5 integration explicitly
uses sub-unity pixel-density caps, so the caller and original validation contract
are incompatible.

Approved correction hypothesis: AX-PLT-002 accepts finite pixel-density scale
`[0.25,4]`. This preserves a nonzero bounded drawing buffer, covers budget-hardware
dynamic resolution, retains all existing maximum dimension constraints, and rejects
values below the quality governor's declared minimum. Adoption requires unit boundary
tests, full core gates, and a browser run that reaches sub-unity scale without logs.

## Result

The correction passes the core suite and governance. A fresh in-app Chromium
run reached `50%` adaptive scale while continuing to render the default skinned
model at Tier 2 with zero warning/error logs. The 89-module standalone rebuilt to
9,020,218 bytes with SHA-256
`e7cca63c2c5ec5238aa319493c3354adb73390092d893b903cfc092a80038e26`.
