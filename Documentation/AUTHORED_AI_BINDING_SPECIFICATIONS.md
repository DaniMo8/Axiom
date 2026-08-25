# Authored AI runtime-binding specifications

Status: APPROVED — canonical reference and patrol projection verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-AI-010 — `compileAuthoredAiBindings`

Input is a frozen array `[1,65535]` of unique stable state IDs, canonical blackboard
and perception keys, optional stable navigation target, and `[0,4096]` unique stable
patrol waypoint IDs. Output owns sorted immutable definitions and a state lookup.
Malformed/duplicate references reject before ownership. The plan borrows Data,
perception and navigation authorities; it does not fabricate their availability.

## AX-AI-011 — `readAuthoredAiPatrolWaypoint`

Input is a live plan, bound state ID and non-negative safe visit count. Output cycles
deterministically over authored patrol waypoints; an empty patrol returns the optional
navigation target. Missing state or invalid visit rejects.

## AX-AI-012 — `destroyAuthoredAiBindings`

Authentic/idempotent teardown releases definitions and lookup. Tests verify canonical
counts, cyclic patrol projection, duplicates, and teardown.

## AX-AI-013 — `projectAuthoredAiDebug`

Input is a live binding plan, frozen scheduler-shaped agent snapshot `[0,65535]`, and
non-negative visit count. Output is frozen stable-agent-sorted rows containing agent,
state and next patrol/navigation target or null for an unbound state. It borrows all
inputs, mutates no runtime authority, and provides a bounded UI/debug bridge.

## Production composition

AX-APP-245 compiles AX-AI-001 and AX-AI-010 as one candidate pair from visible
blackboard, perception, navigation-target and patrol-waypoint controls. Neither prior
owner is displaced until both candidates succeed. This is the authoring-to-runtime
plan boundary; scheduler/perception/navigation coordinators may borrow the plan.
