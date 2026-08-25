# How to use Axiom

Status: CURRENT USER GUIDE  
Updated: 2026-08-14

## Start Axiom

- Offline: open `axiom-standalone.html` directly.
- Development: run `OPEN_ENGINE.cmd`, which builds and serves
  `http://127.0.0.1:4173/`.
- Do not open `index.html` directly; its external modules require HTTP.

The Hub offers New Project, Open Project, and Asset Viewer. Asset Viewer is a
temporary projectless GLB inspector. Closing it releases its model and renderer and
returns to the Hub without adding anything to a project.

## Create, open, and save projects

Use New Project for a blank project or open Game > New from template for an ordinary
FPS, RTS, RPG, or bowling starting point. A template creates editable World, Data,
Event, and Narrative content; it is not a hidden game mode.

Open accepts portable `.axiom2` projects. Legacy `.axiom` packages appear only as
explicit migration input; after migration, Save, autosave, and recovery write
`.axiom2` and never downgrade the Project. A cancelled or failed Open leaves the Hub
and the previous valid project intact. Save commits registered authoring documents
before exporting. Select the repository `projects` folder in the Save As picker if
you want the file beside Axiom. When the browser lacks a picker, it must use
Downloads; a web page cannot silently choose an operating-system folder.

## Navigate the workbench

Use the Game, Scene, Asset, and Data rail. Press Ctrl+K (Cmd+K on macOS) to search
available commands. The top status reports project/World dirty state, undo/redo,
autosave ownership, and checkpoint state. Domain switches retain the active project
and renderer.

### World workflow

1. In Scene, use the Scene Map to create, duplicate, rename, reorder, delete, and
   choose the start scene. Double-click a scene to activate it; save or undo pending
   World edits before switching.
2. Use the Outliner toolbar to create root/child entities, rename, duplicate, group,
   move to root, undo/redo, or preview deletion. Deletion is blocked when external
   references would be broken.
3. Ctrl/Cmd-click Outliner rows for multi-selection. Edit schema-derived Inspector
   fields; numeric transforms support bounded snapping. Reference fields provide
   human-readable choices and Reveal.
4. Use Component assembly to add registered components with safe defaults or remove
   non-foundation components.
5. Select an imported Asset, then use Prefab placement to place one instance or an
   atomic array with XYZ steps.

World Settings contains camera rigs, environment profiles, scene lighting, visual
quality, partition/streaming, and related global controls. Terrain & Environment
contains sculpt/flatten/smooth/biome strokes, procedural preview/bake, navigation
grid authoring, outdoor terrain, and reactive environment tools. Generators contains
indoor layout previews, topology, blockout products, lighting probes, and save.

### Asset workflow

Import a GLB through the project Asset Library. Imports validate and decode before
replacing the active scene; a failed candidate preserves the prior valid model.
Use clips, playback, timeline, animation overrides, joint corrections, masks,
events, and export tools for inspection and non-destructive authoring. Animation
State Graph provides source, Validate, and Save Graph; invalid drafts do not replace
the last valid graph.

The Hub Asset Viewer is separate: choose a GLB, inspect it, switch animations, and
play/pause without creating or changing a project.

### Game workflow

Use authored semantic bindings and controller settings rather than hard-coded input.
Play creates an isolated runtime owner; Pause stops its advancement and Stop discards
runtime changes.

Event authoring supports stable nodes, structured runtime rows, Data/Input/Contact/
Area/Asset/Time conditions, typed effect lanes, reusable parameterized subgraphs,
breakpoints, simulate-from-here, stepping, causal trace deep links, retries, and dead
letters. Draw Area and Draw Path enter explicit viewport capture; Finish validates
the complete geometry and creates an editable World entity, while Cancel publishes
nothing.

Project Readiness lists missing capabilities or references as navigable problems.
AI authoring compiles state topology together with blackboard, perception,
navigation, and patrol references. Physics diagnostics are read-only and do not own
or mutate the simulation. Audio supports imported clips, captions, localized
subtitle tracks, volume, and accessibility status.

### Data workflow

Use Typed Data Authoring for numeric/boolean values and scopes. Custom Schemas covers
portable recursive definitions; Lifetimes & Migrations declares local, entity,
scene, session, profile, campaign, or application lifetime. Derived Values compiles
typed dependency graphs. Data Tables provide stable rows, typed columns, paging, and
canonical import/export. Other panels cover campaign flags, inventory/equipment,
HUD bindings, localization, save profiles, reference finding, Data Safety, and
Runtime Watch.

Invalid drafts retain the prior valid authority. Use reference-finder and runtime
watch results to navigate by stable identity instead of copying transient indices.
Health, mana, ammo, armor, currencies, abilities, unlocks, achievements and
relationships are ordinary bounded number/boolean definitions; items use the item
catalog and inventory, while equipment uses validated slots. See
`GAMEPLAY_DATA_DOMAIN_SPECIFICATIONS.md` for the human and agent mapping.

## Common recovery actions

- A control reports invalid input: correct the named field; the previous valid state
  remains active.
- An entity cannot be deleted: inspect the listed references, Reveal the referrers,
  repair or remove them, then retry.
- Play is unavailable: open Project Readiness and follow each dependency link.
- A model import fails: keep the previous model, inspect the import status, and test
  the GLB in projectless Asset Viewer.
- Open synchronization fails: Axiom attempts to restore the previous project and
  reports rollback status.
- Direct-file browser errors: use `axiom-standalone.html`, not `index.html`.

## Accessible input and audit

In **Game > Input bindings**, choose a source binding and either replace it or use
**Add accessible alternative** so keyboard, gamepad, switch, or touch input can
drive the same semantic action. Enter `Touch:Primary` and add it as an alternative,
then use **Touch action** to test press and cancellation-safe release. Conflicts are
rejected without replacing the live resolver.

Automation calls `globalThis.axiomAccessibilityAudit()` and consumes the returned
record. Empty unlabeled/undersized lists and `complete:true` certify the current
browser surface only. Physical touch, gamepad, thermal and budget-GPU checks must
be recorded separately in `Documentation/ACCESSIBILITY_CERTIFICATION.json`.

## Current limitations

Controls marked Planned are intentionally unavailable. Current unfinished work is
listed only in `../TODO.md`; do not infer availability from a low-level tested
foundation. In particular, some advanced material, rig, cinematic, prefab-variant,
and many-light renderer paths remain under active implementation or measurement.
