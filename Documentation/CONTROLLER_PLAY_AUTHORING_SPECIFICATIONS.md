# Controller authoring and Play lifecycle specifications

Status: APPROVED — authoring projection and lifecycle owner verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-APP-190 — `readControllerAuthoringConfig`

Input: a document containing native numeric controls `controller-move-speed`,
`controller-look-sensitivity`, `controller-gravity`, `controller-jump-speed`, and
`controller-pitch-limit`, plus the existing camera yaw/pitch controls. Output is a
frozen exact controller configuration with the canonical semantic layout offsets
move `0`, look `2`, jump `4`, interact `5`. Values use AX-CTL/PLY ranges and camera
pitch must fit its authored limit. Missing/disconnected/wrong controls or invalid
values reject without runtime creation.

## AX-APP-191 — `projectPlayLifecycleStatus`

Input: state `edit|playing|paused`, nullable AX-PLY snapshot, and dirty authored
boolean. Output is frozen `{state,canPlay,canPause,canStep,canStop,status}`. Status is
plain text and always states that runtime changes are isolated and discarded on
Stop while playing/paused. Edit status truthfully reports authored dirty/clean state.
This presentation projection owns no DOM or runtime owner.

Tests cover valid visible controls, range/missing/type rejection, all lifecycle
states, nullable snapshot policy, dirty messaging, plain-text output and frozen
deterministic ownership.

## AX-APP-192 — `createControllerPlayLifecycle`

Input: connected Play/Pause/Stop buttons, connected status output and a frozen factory
which creates one frozen Play binding from AX-APP-190 configuration. A binding owns
one AX-PLY owner, one monotonic input-tick allocator, plus its exact idempotent teardown. Output owns at most one binding
and borrows controls. It creates only on transition `edit→play`, retains through
pause/resume, and destroys exactly once on transition to edit or teardown.

## AX-APP-193 — `setControllerPlayLifecycleMode`

Input: live lifecycle, `edit|play|paused`, and dirty flag. Publishes AX-APP-191 state
to button disabled properties and status plain text. Invalid transitions (`edit→paused`,
creation while already live) reject before UI mutation. Factory failure preserves edit
state and displays a contained plain-text failure.

## AX-APP-194 — `stepControllerPlayLifecycle`

Validates a monotonic application tick, allocates the resolver tick from the binding,
delegates delta/obstacles to AX-PLY-002, then refreshes truthful status. Edit mode
rejects. It never owns obstacles.

## AX-APP-195 — `destroyControllerPlayLifecycle`

Authentic/idempotent teardown destroys any Play owner and restores edit presentation.
Tests cover create/pause/resume/step/stop, factory failure containment, discard status,
button policy, exact runtime teardown and foreign/closed rejection.

## AX-APP-220 — `createSemanticPlayControllerFactory`

Input: one authentic live AX-APP-133 semantic-input UI. Output is a frozen factory
that exclusively leases that UI's sole resolver, creates a fresh AX-PHY-046 character and
AX-PLY-001 owner for every Play generation, and returns them behind one idempotent
binding teardown and shared monotonic tick allocator. The diagnostic sampler suspends
while leased and resumes after physical state is released. It installs no physical-input listeners. A closed/foreign UI
rejects; partial construction destroys the candidate character before rethrowing.

`tests/controller-play-lifecycle.test.ts` verifies AX-PLY creation from visible
configuration, active stepping, pause, Stop/discard presentation, borrowed-owner
lifetime and exact idempotent lifecycle teardown.

## Verification evidence

`tests/controller-play-authoring.test.ts` verifies visible control compilation,
canonical mapping ownership, edit/playing/paused button policy, explicit discard
messaging and inconsistent lifecycle rejection.
