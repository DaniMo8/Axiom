# Isolated play controller owner specifications

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-PLY-001 — `createPlayControllerOwner`

Input: live semantic resolver, live physics character controller, frozen AX-CTL-001
mapping, initial yaw/pitch, gravity `[0,100]`, jump speed `[0,100]`, and pitch limit
`(0,pi/2)`. Output owns exact semantic value/edge arrays and physics result scratch.
It borrows both owners and never destroys or resets them.

## AX-PLY-002 — `stepPlayControllerOwner`

Input: live owner, strictly increasing safe tick, delta `(0,0.25]`, exact finite
Float64 obstacle AABBs/count, and paused boolean. Paused steps publish no semantic
tick or physics movement. Active steps resolve semantic input, call AX-CTL-001,
integrate bounded vertical velocity/gravity/jump, clamp pitch, call AX-PHY-047 once,
and return a frozen snapshot. Grounded collision clears downward velocity.

## AX-PLY-003 — `readPlayControllerSnapshot`

Returns frozen position, yaw/pitch, vertical velocity, grounded, jump/interact intent,
last tick and generation. It does not expose scratch buffers.

## AX-PLY-004 — `destroyPlayControllerOwner`

Authentic/idempotent teardown releases only owned buffers. Borrowed resolver and
controller remain live. Foreign/closed use rejects.

Tests cover semantic-to-camera-relative movement, look, grounded jump, gravity,
pause, tick ordering, obstacle validation, pitch clamp, borrowed-owner lifetime,
snapshot ownership and idempotent teardown.

## Verification evidence

`tests/play-controller-owner.test.ts` verifies semantic movement/look through the
borrowed physics controller, snapshot equality, pause isolation, invalid-step
atomicity, idempotent teardown and borrowed-owner lifetime.
