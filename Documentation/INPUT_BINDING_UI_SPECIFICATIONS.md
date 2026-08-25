# Input binding editor specifications

Status: APPROVED — generic resolver-backed editor verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-APP-240 — `setSemanticInputBinding`

Input is a live semantic UI, binding index `[0,7]`, portable physical descriptor
`[3,96]`, finite scale `[-16,16]`, and integer context rank `[0,31]`. It delegates
transactionally to AX-INP-008 on the sole resolver. Resolver conflict/descriptor
rules remain authoritative; failed edits preserve the prior binding.

## AX-APP-241/242 — input-binding UI lifecycle

Initialization borrows the semantic UI and native binding/descriptor/scale/context,
Apply and status ports. One click invokes AX-APP-240 and publishes contained plain
status. Teardown removes the exact listener idempotently and never destroys the
borrowed resolver. The editor is action-component based, not gameplay-genre based.
Pointer movement is mapped into the same semantic look vector as other devices through `Pointer:Delta:X` and `Pointer:Delta:Y`. Movement is normalized to [-1, 1], captured only while a pointer button or pointer lock is active, recorded before deterministic snapshot publication, reset immediately after each frame, and removed on UI teardown.
## AX-APP-376 — `captureSemanticUiPhysical`

Routes a bounded physical descriptor and normalized value through the live semantic
resolver. The mounted `Touch action` control publishes `Touch:Primary` on pointer
down and releases it on pointer up, cancel, or leave. It does not bypass remapping:
when no binding uses that descriptor it reports an actionable instruction instead
of pretending an action fired. This gives touch and switch/pointer users the same
semantic action path as keyboard and gamepad input.

## AX-APP-372 — `addSemanticInputAlternative`

Builds and validates a complete replacement semantic resolver containing an
equivalent physical source for the selected action/component. Conflict, capacity,
range, closed-owner and active-Play errors leave the prior resolver live. The
visible editor exposes this as **Add accessible alternative**.
# Multi-axis touch and conflict management

The visible touch stick publishes `Touch:Move:X` and `Touch:Move:Y` through the
ordinary semantic resolver bindings for the Move vec2 action. Pointer capture keeps
dragging stable outside the knob; pointer-up, cancellation and lost capture publish
zero on both axes and return the knob to center. It does not create a touch-only
controller path.

The binding browser is built from AX-APP-417’s independent complete snapshot. Every
row exposes its physical descriptor, action component, scale and context rank.
Shared descriptors are visibly marked. Selecting a row loads it into the existing
candidate-first Apply/Add-alternative controls, so conflict resolution uses the same
validated resolver replacement as keyboard, pointer and gamepad bindings.
