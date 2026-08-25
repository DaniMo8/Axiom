# Axiom current UI guide

Date: 2026-08-14

## Start and project ownership

The Hub is the projectless entry surface. **New Project** creates a validated clean
workspace, **Open Project** selects a portable Axiom project, and **Asset Viewer**
opens an isolated model-inspection session. The Asset Viewer never changes the open
project or its renderer.

Inside a project, the top bar owns project commands and status. **Ctrl/Cmd+K**
focuses command search. Search accepts ordinary terms such as `save`, `terrain`,
`project file`, or `workspace data`; every word must match one action. Results show
the action name and category, show its shortcut when one exists, and expose a plain
description to assistive technology and pointer hover. **Enter** runs the first
result and **Escape** closes search without running anything.

The compact status at the right of the top bar reports saved/unsaved state, World
undo and redo counts, autosave ownership, and the available recovery generation.
Portable **Save** remains available when browser autosave is unavailable or owned by
another tab.

The bottom **Problems** drawer is the structured diagnostic surface. Its summary
counts errors, warnings and information records; Scope filters by authoring domain.
Every row exposes a stable `AXP-*` code, exact object/property context when known,
plain remediation help and only explicit **Focus** or **Fix** actions. It never
guesses problems from status prose and never applies a fix merely by opening it.

The **Getting started** card derives its four steps from the current project name,
World entity count, imported-asset selection and authored Event count. **Go** and
**Review** use ordinary Workbench actions. Dismissal is a versioned local editor
preference; it is not saved into or shared with the game project.

## Workspaces

- **World** owns project scenes, hierarchy, components, transforms, cameras,
  lighting, terrain, generators and environment. Select a scene in Project Scenes;
  select entities in the hierarchy; edit the selected authority in the inspector.
  Destructive entity deletion requires an explicit second press and remains blocked
  by external references.
- **Assets** owns the imported asset library, model/animation inspection, animation
  state graphs, rig overrides and project asset import. Projectless inspection uses
  Asset Viewer from the Hub instead.
- **Game** owns typed events, runtime rows, triggers, objectives, AI, physics,
  narrative and play orchestration. Readiness reports missing authored dependencies;
  it does not substitute fixed genre behavior.
- **Data** owns typed schemas, values, tables, declared scopes, safety policy,
  localization, captions, items and save/campaign data.

The left vertical domain rail switches workspace without changing project authority.
World document tabs switch between Scene, World Settings, Terrain & Environment and
Generators. Collapsible sections preserve native keyboard behavior.

## Safe editing cues

- A successful command updates its local live status and eventually the top-bar
  authority summary.
- Validation errors preserve the last accepted authority. Correct the named field
  and apply again; do not create a new project to recover from an authoring error.
- **Undo/Redo** in the World hierarchy affects persistent World commands. Terrain
  stroke undo is local to the terrain stroke authority. Runtime changes made during
  Play are isolated and discarded by Stop unless an explicit authoring command
  publishes them.
- New/Open/Save use validated candidates. If Open fails, the currently active
  project remains authoritative.
- Automation can call New, Open and Save directly and await the exact frozen
  operation/project/revision receipt instead of clicking controls and polling text.
- The authored Event debugger exposes receipt-returning breakpoint, seek and step
  calls that share the same cursor and breakpoint authority as its visible controls.

## Accessibility and compact layouts

All primary workspaces, trees, lists, statuses and command results expose semantic
roles and keyboard focus. Statuses use text rather than color alone. At narrow
widths the viewport and inspector stack vertically, controls expand to touch-sized
targets, and the domain rail remains available. Reduced-motion preferences disable
nonessential presentation motion without changing authored simulation behavior.
The professional shell is complete as a stable composition: command search, the
four-domain rail and context browser, persistent World document tabs, selection
Inspector, diagnostics and Problems drawers, status publication, responsive
layouts, keyboard routing and saved layout restoration are ordinary production
owners. Individual authoring tools may still be planned; the shell never enables
an unavailable tool merely because its domain is visible.
