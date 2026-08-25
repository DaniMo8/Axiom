# Demo conformance guide

Status: ACTIVE ACCEPTANCE GUIDE  
Updated: 2026-08-14

## Purpose

FPS, RTS, RPG, and ten-pin bowling are not privileged runtime modes. They are
acceptance projects used to prove that ordinary Axiom entities, components, assets,
Data, Events, input, physics, AI, UI bindings, scenes, and persistence compose into
different games. A demo does not pass because a fixture or readiness manifest
exists; it passes only through the workflow below.

## Required build procedure

For each project:

1. Create it from the visible template workflow or from a blank project using the
   same public authoring controls.
2. Inspect and edit every generated entity/component/system as ordinary content.
3. Resolve every Project Readiness problem through its deep link.
4. Save to a portable `.axiom` project.
5. Open the saved project and verify World, Assets, Data, Events, input, flow, and
   presentation authority restoration.
6. Enter Play, exercise the scenario, Pause/Step where applicable, and Stop.
7. Verify Stop restores authoring authority and does not retain runtime mutations.
8. Exercise one intended failure path and use Problems, Runtime Watch, physics/AI
   diagnostics, or causal trace to identify it.
9. Run the project on the Safe target profile and record frame/memory diagnostics.

Any step requiring source edits, hidden fixture injection, unlisted component kinds,
or a genre-specific production branch fails conformance.

## Shared usability measures

- A common selected-object task should require no more than three navigation actions.
- A first-time author must be able to find the next required action through Getting
  Started, command search, Project Readiness, or a local empty state.
- Every validation failure names a field/object and preserves prior valid state.
- Every durable reference is selectable/revealable by stable identity.
- Templates contain no invisible magic: their ordinary entities, components, input,
  Data, Events, and routes remain editable.
- Automation can discover capabilities and validation results without parsing prose.

## FPS conformance

Author and verify a player controller and camera, semantic keyboard/pointer/gamepad
input, collision and movement, ray/projectile query, typed damage, an AI patrol,
sensor/area door, objective and HUD binding, success/failure ending, and scene route.

Pass evidence includes deterministic input replay, blocked movement, exactly one
damage application per policy, a door reference surviving rename/save/open, causal
trace navigation, and Play Stop restoring health and transforms.

## RTS conformance

Author and verify single/marquee selection, contextual move/attack commands,
terrain-derived navigation, prefab units, ownership/health, resources, production,
formation destinations, fog, minimap, HUD, and win/lose flow.

Pass evidence includes 100 or more units on the budget tier, deterministic selection
and ordering, unreachable-command diagnostics, persisted production state, and no
per-unit special-case code.

## RPG conformance

Author and verify third-person or overhead controller/camera, stats, inventory and
equipment, animation graph and events, dialogue/quest graph, campaign flags,
encounter, portal/checkpoint, cinematic/ending, and at least two scenes.

Pass evidence includes persistent branch choices across scenes, equipment changing
derived values, save migration/unknown preservation, missing-reference deep links,
localized dialogue/captions, and checkpoint resume.

## Ten-pin bowling conformance

Author and verify a dynamic ball, ten reusable pin prefab instances, lane/gutters,
rotational rigid bodies, compound contacts, friction/restitution, settle events,
rack/reset, scoring including tenth-frame rules, HUD, and replay camera.

Pass evidence includes no tunnelling at the accepted launch range, rotating and
sleeping pins, deterministic score tables, repeatable replay-state hashes, and exact
rack reset to authored transforms.

## Reporting a blocker

Record the user goal, current domain/document, expected visible command, available
command, missing generic authority/API, failure/rollback behavior, proposed reusable
capability, and its impact on all four projects. Add the requirement to `../TODO.md`;
never patch a demo around the missing engine feature.

