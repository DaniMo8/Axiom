# Axiom professional frontend and workbench specification

Status: **DESIGN APPROVED; EXPORTED IMPLEMENTATION FUNCTIONS NOT YET APPROVED**  
Date: 2026-08-13

## Approval evidence

The layout was researched by a UI/UX reviewer, then exercised and revised against
four authoring scenarios: FPS, RTS, RPG, and ten-pin bowling. The FPS/bowling and
RTS/RPG reviewers independently accepted revision 2. This document approves the
product architecture, not callable code. Every exported implementation function
still requires its own typed contract and tests before production integration.

Primary comparisons: Unreal Level Editor, Content Browser, World Settings,
Navigation and Sequencer; Unity Scene View; Godot Inspector; Blender Dope Sheet;
Khronos glTF Sample Viewer; and WCAG 2.2 keyboard, focus, dragging and target-size
requirements.

## Product truth

Current Axiom panels demonstrate tested foundations, but several are fixed demos
rather than general authoring surfaces. Unavailable editors must say **Planned**,
identify the missing milestone, and offer no enabled no-op Save control. Axiom must
not imply that complete FPS, RTS, RPG, or bowling games can already be authored.

## Project Hub

The initial view presents an immediate CSS Axiom monogram/wordmark and these stable
actions: **New Project**, **Open Project**, and **Asset Viewer**. Recent projects,
recovery copies, location and last-opened state follow below.

The retired Hub title GLB was the progressive showcase: 26,100,452 bytes, one scene,
node, mesh, material, texture and image, with no skin or animation. It uses a slow
camera arc, cool key/warm rim lighting, restrained pooled motes and low fog. The UI
must be usable before fetch/decode. Safe/Balanced/Showcase profiles cap DPR at
1/1.5/2 and particles around 120/600/1800. Hidden, covered, idle and reduced-motion
states pause rendering. Safe mode and failures retain a polished static fallback.
Direct-file release loads only embedded bytes.

AX-TOOL-BLD-001 is amended for Stage 1: it embeds only the governed Axiom title
model, routes its canonical asset URL through an exact closed URL→byte map, and
rejects unknown embedded URLs. The aggregate embedded model ceiling remains 256 MiB.
The retired animation GLB was an immutable test fixture and was neither a production
default nor an input to the standalone artifact.

The Asset Viewer is projectless and supports file/drop import, validation,
hierarchy, material/texture, bounds/normals/collision, skeleton/weights, LOD,
lighting/environment presets, animation playback/crossfade/trim/loop/events and
report/thumbnail/sidecar export. **Add to Project…** appears only with a project.

## Workbench shell

- Top bar: project/scene breadcrumb, dirty/Save, Undo/Redo, Search/Command,
  Play/Pause/Stop, Build/target, quality profile and Help.
- Domain rail: **World**, **Assets**, **Game**, **Data**.
- Context browser: 260–320 px, specific to the selected domain.
- Document surface: typed tabs with optional splits and preserved view state.
- Inspector: searchable, selection-driven, 300–380 px.
- Bottom drawer: Problems, Console, Profiler, Causal Trace, Import Jobs.
- Status bar: autosave, frame budget, selection, coordinate space and snapping.

Domain changes retain selection. Back restores document, selection and view.
Editor layouts remain preferences and never enter portable game state. Play mode is
visibly distinct, forks runtime state, discards edits by default, and offers explicit
review/apply of selected changes.

## Domains

**World:** scenes, hierarchy, terrain, cameras, lights, volumes, layers, partition,
world settings, placement, transforms, snapping, groups, visibility and bookmarks.

**Assets:** library, import jobs, collections, dependencies and typed Model,
Material, Collision, Rig, Animation, Retarget, Prefab and Audio documents. Reference
chips provide Reveal/Open/broken states; deletion shows impact first.

**Game:** readiness, input, player, AI/navigation, physics, triggers, objectives,
flow, HUD, cinematics and audio. Trigger authoring supports list/graph, typed spatial,
asset, time, click, data and trigger conditions, typed effects, viewport references,
validation, debugging and causal trace. Unsupported genre systems remain Planned.

**Data:** schema, defaults, inventory/items, campaign/profile flags, save versions,
derived values, tables, HUD bindings, localization and runtime watch, with typed
scope/default/range/enum validation and reference discovery.

## Visual and interaction system

Graphite surfaces `#090C10`, `#10151C`, `#151B24`; separators `#26303B`; primary
cyan `#57C7E8`; selected blue `#2E7CC4`; success `#4CC38A`; warning `#E7B45B`;
error `#F06F78`; amber reserved for Play state. Use an 8 px spacing system, restrained
4/6/10 px radii, minimal blur, 1 px dividers, system/Inter typography, and monospace
only for values, identifiers and logs. The logo is a geometric AX monogram made from
two converging planes and an X-shaped negative-space diagonal.

Keyboard operation, visible unobscured focus, non-drag alternatives, semantic
trees/tabs/dialogs, 200% reflow, reduced motion, high contrast, 32 px desktop and
44 px touch targets are mandatory. Below 700 px, expose viewer/quick inspection and
explain that full authoring requires a larger display.

## From-scratch workbench cutover amendment

The earlier floating `.editor-shell` and `.control-panel` presentation is test
scaffolding and must not survive the cutover. Existing governed IDs are temporary
DOM ports only: exactly one connected typed instance of each port is placed before
owner initialization inside a new opaque application grid.

At 1440×900 the grid is 48 px title bar, flexible workspace and 26 px status bar.
The workspace columns are 56 px domain rail, 248 px navigator, flexible document
host (minimum 520 px), and 320 px selection Inspector. The diagnostics drawer is
closed by default and overlays the document/Inspector at 160 px to 55 vh. World
owns the persistent non-zero scene canvas; other domains never recreate it.

World receives Scene/Create navigation and dedicated Scene, World Settings,
Generator, Terrain and Environment documents. Assets receives Library/Imports and
typed Model/Animation documents. Game exposes honestly named runtime monitors and
sandboxes plus Planned authoring documents. Data exposes Player Runtime Data and
Runtime Watch plus Planned schema/inventory/campaign documents. Settings owns
accessibility, semantic-input tests, workers, diagnostics and destructive lifecycle
tools. No long nested disclosure stack or glass panel overlays the viewport.

The user-requested three independently colored orbit lights are a renderer feature,
not a CSS effect. Current PBR supports only one directional light plus hemisphere
ambient. True three-light integration is forbidden until shader/resource/submission
contracts specify three color/intensity/direction slots, key-only shadows, Safe-tier
fallback, frame updates, context recovery, pixel and performance evidence.

## Acceptance

- Common selected-object task: at most three navigation actions.
- Door trigger: at most 60 seconds; patrol route: 90 seconds; bowling rack: 2 minutes.
- Every error links to the exact object/property.
- A 10,000-node hierarchy remains responsive through virtualization.
- Large graph/document views retain selection, zoom, filters and playhead.
- A novice happy path never requires diagnostics.
- Loading names Fetching, Validating, Decoding and Uploading and supports cancel.
- Failure preserves the previous valid state.

## Staged implementation

1. Hub, splash, projectless Asset Viewer and workbench shell using existing systems.
2. Move existing World/Assets/Game/Data tools into honest domain documents.
3. General entity/component/prefab and complete transform/multiselect authoring.
4. General typed data, trigger, AI and physics authoring.
5. Cinematic, HUD and genre-specific documents after backend approval.

## Approved Stage 1 function contracts

### AX-APP-142 `initializeFrontendHub`

- Input: one connected `Document` containing unique hub, showcase canvas, status,
  New/Open/Asset Viewer controls and their existing target controls; optional asset
  URL is a non-empty string of at most 2,048 UTF-16 code units.
- Output: frozen authentic `FrontendHub` owner exposing read-only `closed` and
  `visible` booleans.
- Behavior: installs exact owned listeners, leaves primary actions usable while
  asynchronously loading the title model, creates at most one independent showcase
  renderer, and publishes named progress/fallback text. New forwards to the existing
  New control and dismisses; Open forwards without dismissing until a file is
  selected; Asset Viewer dismisses and opens the existing model file input.
- Ownership: owns hub listeners, title scene decoded images, showcase renderer and
  body/hub presentation classes. It never owns project or asset-workspace state.
- Errors: malformed/missing/aliased/disconnected controls reject before listeners;
  title load/GPU failure is contained as a static fallback.
- Compatibility/performance: direct-file embedded URL rewriting; reduced motion
  disables showcase particles; no recurring allocation beyond the renderer; title
  work is independent of the project renderer.

### AX-APP-143 `destroyFrontendHub`

- Input: authentic `FrontendHub` from AX-APP-142.
- Output: `void`.
- Behavior: idempotently removes every listener, destroys the showcase renderer,
  closes decoded images not transferred to a renderer, clears retained DOM/callback
  references and removes hub presentation state.
- Errors: foreign/mutable owners throw `TypeError` without mutation.

### AX-APP-144 `initializeWorkbenchRouter`

- Input: one connected `Document` containing `#axiom-app`, exactly four distinct
  connected World/Assets/Game/Data tab buttons and one route status output.
- Output: frozen authentic `WorkbenchRouter` with read-only `domain` and `closed`.
- Behavior: owns presentation-only domain routing; publishes exactly one selected
  tab, roving `tabIndex`, `data-domain` on the stable application root, focus policy,
  and a plain status. It never recreates, reparents, mutates, or destroys engine,
  project, coordinator, asset-manager, canvas, or editor owners.
- Errors: malformed/missing/duplicate/aliased controls or unsupported domains reject
  before publication; a failed transition preserves the prior domain.
- Compatibility: native buttons/ARIA tabs, keyboard arrows/Home/End, no hash/history,
  no allocation or renderer reload on steady domain transitions.

### AX-APP-145 `selectWorkbenchDomain`

- Input: authentic live router and one of `world | assets | game | data`; optional
  focus boolean defaults to false.
- Output: `void`.
- Behavior: atomically updates root domain, selected/tab-stop states and status;
  repeated selection is idempotent except optional focus.
- Errors: foreign/closed router or unsupported domain throws before mutation.

### AX-APP-146 `destroyWorkbenchRouter`

- Input: authentic router returned by AX-APP-144.
- Output: `void`.
- Behavior: idempotently removes exact click/keyboard listeners and retained DOM
  references without changing or destroying any child system.
