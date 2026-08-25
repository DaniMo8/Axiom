# Controller intent specifications

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-CTL-001 — `composeControllerIntent`

Input: frozen exact authored mapping `{moveOffset,lookOffset,jumpOffset,interactOffset,
moveSpeed,lookSensitivity}`; normalized finite semantic Float32 values; camera yaw;
delta seconds `(0,1]`; and grounded boolean. Offsets address move/look vec2 and two
boolean components. Speed `(0,100]` metres/second and sensitivity `(0,20]` radians
per normalized unit/second.

Output: frozen `{moveX,moveZ,lookYaw,lookPitch,jump,interact}`. Move is circularly
clamped then rotated by camera yaw and scaled by speed/delta. Look is scaled by
sensitivity/delta. Jump is true only when its semantic component is at least 0.5
and grounded; interact uses the same threshold without grounding. Values are f32
canonical and negative zero is removed.

Malformed mapping ownership, overlapping/out-of-range offsets, non-normalized input,
numeric bounds or non-boolean grounded state reject before output. Mutation: none.
Complexity `O(1)`, bounded output allocation, ES2022 only. The intent is consumed by
character, camera, vehicle or top-down adapters; it owns no physics or DOM state.

Tests cover camera-relative axes, diagonal clamp, look scaling, jump grounding,
interaction, dead-zero stability, offset/range/ownership rejection, deterministic
frozen output and input non-mutation.

## Verification evidence

`tests/controller-intent.test.ts` verifies camera-relative diagonal-clamped motion,
look scaling, grounded jump, interaction, stable zero, malformed ownership, offset
overlap/range and non-normalized semantic-value rejection.
