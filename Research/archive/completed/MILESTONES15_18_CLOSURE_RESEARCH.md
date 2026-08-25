# Milestones 15–18 closure research

Status: RESEARCH COMPLETE FOR AUTOMATABLE RESIDUALS  
Date: 2026-08-06

## Loader image safety

PNG stores non-zero big-endian width and height in the mandatory first `IHDR`
chunk. JPEG exposes dimensions in Start-of-Frame marker segments. Encoded byte
limits cannot bound decoded ownership, so Axiom must inspect the declared header
before calling the browser decoder, reject dimensions above 16,384 on either axis,
reject more than 67,108,864 pixels per image, and reject more than 67,108,864
pixels across the scene. The cumulative ceiling corresponds to 256 MiB of RGBA8
base-level pixels; GPU mip and duplicate colour-space ownership remain separately
accounted.

After decode, the browser-provided dimensions must exactly match the inspected
header. A mismatching current image and every prior decoded owner are closed.

## Sampler ownership

glTF deliberately separates image, texture, and sampler objects. Equivalent
four-value sampler descriptors have identical immutable WebGL state. Production
may therefore share one WebGL sampler owner among equivalent descriptors while
retaining an index-to-owner lookup. Destruction must deduplicate by owner identity
so shared owners are deleted exactly once.

## Paused seek and fixed presentation

Seeking is an explicit authoring/playback command, not passage of simulation time.
It must sample the requested base pose immediately, reapply the configured additive
layer at its existing time, clear an in-progress transition, reset root-motion
history to prevent a synthetic jump, update world transforms/palettes/bounds, and
leave accumulated gameplay displacement unchanged. Render interpolation remains a
future gameplay-state concern; it is not needed to close the existing animation
playback contract because animation sampling itself is continuous at each emitted
fixed tick and explicit seek publishes immediately.

## Spatial threshold

The Milestone 17 experiment measured flat production preparation as acceptable only
through 4,096 instances. Until a hierarchy is approved, creation must reject a
larger selected-scene instance count before allocating instance arrays.

## Capability and delivery boundary

WebGL exposes implementation-dependent numeric limits and separately negotiated
extensions. The capability record must include every limit required by Axiom's
current shader and framebuffer design. Feature flags are evidence only when the
feature is actually consumed; unused extension presence must not raise quality.

Automated Chrome evidence can close implementation correctness. Firefox, Safari,
Android, and iOS certification requires those browser/device families. Absence of
such a target is an external evidence blocker and cannot truthfully be converted
into a pass.

## Primary sources

- W3C PNG specification, IHDR and dimensions: https://www.w3.org/TR/png-3/
- ITU-T T.81 JPEG-1: https://www.itu.int/rec/T-REC-T.81
- Khronos glTF 2.0 texture/sampler model: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
- Khronos WebGL 2.0 specification: https://registry.khronos.org/webgl/specs/2.0/
- W3C UI Events: https://www.w3.org/TR/uievents/
- W3C Gamepad: https://www.w3.org/TR/gamepad/
