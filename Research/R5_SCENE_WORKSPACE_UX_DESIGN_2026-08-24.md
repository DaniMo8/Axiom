# R5 Scene workspace — creator UX design

Date: 2026-08-24  
Status: recovery-safe product and interaction design; not implementation or approval evidence  
Audience: creators, frontend implementers, command owners, accessibility reviewers, agent authors

## Outcome

The Scene workspace should make building a playable place feel direct: choose a Scene, find or add
an Entity, arrange it in the viewport, edit its components, then test the result in an isolated Play
fork. It must remain understandable to a creator who does not know engine architecture while keeping
typed Scene and Entity IDs visible enough for exact communication with agents.

Scene owns **placed instances and spatial intent**. It does not become a second Asset editor, Game
rules editor, Data table editor, renderer debugger, or runtime-state inspector. Cross-domain
references appear as clear links with their owning domain and stable ID. Editing such a reference
opens its owner instead of silently copying or mutating it in Scene.

The default wide layout is:

```text
┌ Project bar / breadcrumb / Save / Undo / Play / Build                         ┐
├ Scene browser ┬ Scene document header and viewport              ┬ Inspector  ┤
│ Scenes        │ Select Move Rotate Scale | Local | Snap | View   │ Entity     │
│ Search/filter │                                                    │ ID/Copy    │
│ Hierarchy     │                 3D viewport                        │ Transform  │
│ Views         │                                                    │ Components │
├───────────────┴────────────────────────────────────────────────────┴───────────┤
│ Problems | Tasks | Runtime Watch | Preview Log | Diagnostics                  │
└───────────────────────────────────────────────────────────────────────────────┘
```

This is a semantic layout, not a fixed four-column requirement. At compact widths the browser and
Inspector become mutually exclusive drawers; at narrow widths the viewport, hierarchy, and
Inspector become sequential routes while preserving the same selection, draft, and commands.

## Creator mental model and language

- A **Scene** is a place or level in the game.
- An **Entity** is a thing placed in a Scene.
- A **Component** gives an Entity a capability or description.
- An **Asset** is reusable content referenced by an Entity.
- A **Prefab** is a reusable Asset that places a prepared Entity hierarchy.
- A **Layer** and **Collection** organize Entities; they are not renderer or storage terminology.
- **Walkable areas** express authored spatial intent. A navigation bake is a derived result.
- **Play** runs a separate live copy. Live observations do not silently edit the Scene.

Creator text uses **Scene**, never the legacy public term **World**. Internal contract names may
retain `world` during migration but must not leak into headings, errors, routes, or agent-facing
authoring instructions where a Scene identity exists.

## Ownership boundary

The ownership test is: reusable content is Asset; placed instances and spatial intent are Scene;
cross-Scene behaviour and player rules are Game; durable structured values are Data.

| Creator sees in Scene | Scene may edit here | Link out instead |
|---|---|---|
| Placed model or prefab | Entity transform, enabled/visible/locked state, permitted instance overrides | Model, material, rig, animation, prefab structure and reusable collider open in Asset |
| Physics body/collider/joint/trigger | Placed component, body mode, local offset, trigger state, joint endpoints, allowed overrides | Shape/cook/physical-material Asset; gravity, solver, collision policy in Game; response/damage tuning in Data |
| Camera | Camera Entity, transform, projection/lens, clipping, viewport framing guides | Rig/LUT/overlay in Asset; active-camera, follow, blend, shake and cut behaviour in Game; curves in Data |
| Light/environment/fog/probe | Placed light and probe settings, Scene environment, shadow/bake intent | HDRI/cookie/profile and derived bake in Asset; time/weather and quality policy in Game; curves/palettes in Data |
| VFX emitter | Placed Entity, transform, bounds, autoplay/loop/seed and permitted overrides | Reusable effect in Asset; trigger and accessibility/quality policy in Game; tuning rows in Data |
| Audio source/zone | Placed Entity, transform, range/shape, autoplay/loop and permitted overrides | Clip/emitter definition in Asset; buses, trigger, captions and priority policy in Game; tuning/localization in Data |
| Terrain | Terrain placement, shape, authored surface regions and Scene-specific sculpt/paint intent supported by approved commands | Reusable materials/brush sources in Asset; traversal and gameplay rules in Game; numeric biome/cost rows in Data |
| Walkable intent/navigation | Bounds, surfaces, exclusions, areas, modifiers, obstacles and links | Derived nav product in Asset; agent profile/path following/replanning in Game; area costs in Data |
| Particles/physics contacts/paths | Read-only debug projection while playing or previewing | Runtime handles, particle instances, contacts, paths and solver state are never authored resources |

Reference fields always show an owner chip, display name, type, validation state, and short typed ID.
They provide **Open in Asset/Game/Data**, **Find usages**, and **Copy ID**. Scene never exposes a
cross-domain value as an ordinary local field if the authoritative owner is elsewhere.

## Scene browser

The left browser combines the Scene list and active Scene hierarchy in one continuous, resizable
context pane. It prevents the current split mental model in which creators must first find a Scene
and then discover a separate hierarchy elsewhere.

### Scene list

The top section contains:

- heading **Scenes** and primary **Create Scene** action;
- search by name or full/partial typed Scene ID;
- rows with name, concise validation/readiness state, short ID, modified state, and start-Scene badge;
- recent and pinned Scenes as presentation-only conveniences;
- row actions: Open, Rename, Duplicate, Set as start Scene, Find usages, Copy Scene ID, and Delete;
- a clear **Active Scene** marker that does not rely on selection colour.

Single click selects and previews metadata; Enter or double activation opens. Changing the selected
row does not silently replace the active Scene while a draft gesture is unresolved. Delete first
shows references and routing impact and requires a replacement plan when the Scene is reachable.

### Active Scene hierarchy

The hierarchy follows beneath a labelled divider: `Hierarchy · Forest Clearing`. Its toolbar has
**Add**, search, filter, collapse all, and overflow. Each row shows disclosure, type icon, name,
optional prefab/locked/problem badges, and a short Entity ID on demand. Full ID is available via
Copy ID and the Inspector.

The tree uses stable Entity IDs and stable sibling order. Names and source-node/glTF indices are
presentation only. Disclosure does not select. Selection does not expand descendants. Filtering may
temporarily reveal matching ancestors but never changes authored hierarchy or expansion preferences.

Supported filters are removable chips:

- Layer;
- Collection;
- Entity/component type;
- Has component;
- Enabled, disabled, visible, hidden, locked, or prefab instance;
- Valid, warning, invalid, stale, or has Problem;
- Selection, used by current document, or currently visible in viewport where an approved query
  provides that evidence.

Search matches name and stable ID and may opt into component/reference fields through an explicit
scope menu. `No matches` repeats active filters and offers **Clear filters**; it does not claim the
Scene is empty. Results are bounded and virtualized while preserving ancestor context and total
result count.

### Hierarchy commands

The **Add** menu replaces a command inventory. It is grouped by creator outcome:

- Empty Entity;
- Child Entity;
- Place Asset;
- Camera;
- Light;
- Audio Source;
- VFX Emitter;
- Physics Trigger;
- Navigation Intent;
- Terrain or supported generator.

Unavailable items remain visible only when a useful reason and next step exist. For example,
`Place VFX — unavailable: runtime materializer is not approved` links to the capability request or
fallback. Candidate code is never offered as an unsafe switch.

Context menus mirror visible and keyboard actions: Rename, Add child, Duplicate, Move/reparent,
Frame in viewport, Hide/Show, Lock/Unlock, Isolate, Select children, Find usages, Copy ID, Create
Prefab from selection, Unpack prefab, and Delete. Drag reparent/reorder has keyboard **Move…** and
cut/paste equivalents and always previews cycle, lock, prefab, and reference constraints before one
atomic commit. Escape cancels a drag or draft and restores the exact prior state.

## Scene documents and modes

The Scene context browser exposes these views without inventing extra workspaces:

- **Scene** — hierarchy plus normal viewport and component Inspector;
- **Environment & Settings** — Scene environment, fog, background, bounds and authored defaults;
- **Lighting** — lights, probes, influence volumes, bake intent and derived-product status;
- **Cameras** — camera list, view matching, safe frames and Game-behaviour links;
- **Terrain** — terrain resources, layers, sculpt/paint tools where approved, streaming implications;
- **Navigation** — walkable intent and derived bake review;
- **Physics Debug** — placed bodies/colliders/joints and read-only preview/Play contacts;
- **Generators** — authored generator inputs and candidate review, never opaque direct mutation;
- **Streaming** — authored cells/regions, dependencies and readiness;
- optional **Audio & VFX Placement** filtered views for large Scenes, still editing ordinary Scene
  Entities rather than creating new owners.

Opening a view creates a normal document tab. Tabs identify the Scene and view, for example
`Forest Clearing · Lighting`. The base Scene and task views share selection; task-specific filters
do not rewrite the base hierarchy. A stale selection retains its requested typed ID and becomes a
repairable missing-target state rather than selecting a similarly named Entity.

## Resource and selection header

The document and Inspector share a stable header:

```text
Crate Stack                         Valid
Entity · Scene: Forest Clearing
Entity ID: AX-ENT-…                              [Copy ID]
[Locate] [Find usages] [Frame] [More]
```

Scene headers expose Scene ID, revision, validation and source/migration provenance. Entity headers
expose Entity ID, containing Scene ID, prefab Asset ID if applicable, and component IDs where the
component contract supplies durable identity. IDs are full, selectable, and announced by type when
copied. Rename never changes identity.

The primary selection is one typed Scene target; secondary selection is a bounded same-Scene Entity
set. Browser, viewport, Inspector, Problems Locate, breadcrumbs, command palette and agent query all
use the same descriptor and selection generation. Runtime selection is a separate visibly labelled
`Live` descriptor and cannot replace an authored selection.

Selection behaviour:

- click/Enter replaces; modifier action adds or toggles;
- clicking empty viewport clears only in replace mode;
- selection cycling resolves overlapping hits without depending on renderer rank as durable truth;
- **Frame selected**, **Reveal in hierarchy**, and **Copy IDs** are available from viewport and tree;
- selection sets can be named as local presentation conveniences, but do not enter Project authority
  unless a separate authored collection command exists;
- programmatic selection updates the Inspector but does not steal keyboard focus;
- switching Scenes preserves the last safe selection per Scene in editor-local preferences, filtered
  against current stable IDs on restore.

## Viewport

The viewport is the spatial view of accepted Scene authority plus clearly labelled previews. Its
toolbar uses text labels at ordinary density and accessible names at all densities.

### Primary tools

- Select;
- Move, Rotate, Scale;
- transform space: Local or World;
- pivot: Individual, Median, Active, or approved custom pivot;
- snapping menu for translation, rotation, scale, surface and vertex modes where supported;
- orientation/view cube and named Front/Back/Left/Right/Top/Bottom/Perspective commands;
- editor camera speed, orbit/pan/fly controls and bookmarks;
- Frame selected, Frame all, Focus hierarchy target, and Return to prior view;
- shading: Lit, Unlit, Wireframe, Lighting only, and supported material/debug modes;
- overlay menu and saved presentation-only overlay presets;
- camera menu, fullscreen/focus mode, and screenshot only where privacy/export rules allow.

Every pointer tool has a structured equivalent in the Inspector or command palette. Precise 3D
dragging is never required to complete an authored task. Gizmos have adjustable visual size and hit
targets, high-contrast outlines, axis labels, and screen-reader text through the selected Transform
form. X/Y/Z colours are supplemented by labels and geometry.

A transform gesture has explicit draft semantics:

1. capture the accepted start transform and Scene revision;
2. preview finite, snapped candidate values without publishing history;
3. show numeric deltas and affected Entity count;
4. pointer/key release invokes the same revision-fenced commit boundary agents use;
5. success produces one Scene receipt and one Undo step;
6. Escape, loss of capture, validation failure or stale revision restores the exact accepted pose.

Multi-selection shows `12 Entities` and uses declared pivot/space rules. Mixed transforms remain
mixed until the creator chooses a set/offset/align/distribute command. Alignment and distribution
preview ordering and affected IDs before committing once.

### Viewport overlays

Overlay choices include grid/axes, bounds, names/IDs, selection outline, cameras/frusta/safe frame,
lights/influence/shadows, audio ranges, VFX bounds, colliders/triggers/joints, navigation intent,
derived nav product, terrain wireframe/regions, streaming cells, occlusion and Problems. Overlays are
grouped as **Authoring**, **Preview**, and **Live debug** so creators understand provenance.

Authoring overlays come from saved Scene intent. Preview overlays are disposable candidates. Live
debug overlays are available only during Play or an isolated preview and display a prominent
`Live / read-only` badge. Contacts, solver islands, particle instances, active camera matrices,
computed paths, dense nav ranks and streaming residency cannot be selected as authored resources.
Where helpful, a diagnostic maps them back to a stable authored Entity/component ID.

Fullscreen hides chrome only after providing visible controls to exit and restore panes. Escape must
not ambiguously discard an authored draft and exit fullscreen in one press; the active draft is
cancelled first with an announcement, then a subsequent Escape exits focus mode.

## Typed Asset placement

Placement begins from Asset **Place in Active Scene**, the Scene **Place Asset** command, paste of a
typed Asset ID, or drag/drop. All enter the same candidate flow:

1. resolve and validate the exact Asset ID and compatible placement adapter;
2. show active Scene ID, proposed Entity ID/name, parent/collection/layer and source Asset ID;
3. attach a cursor/keyboard-movable ghost with bounds, collision and budget warnings;
4. expose numeric position/rotation/scale and snap controls;
5. preview dependencies, instance defaults and any unavailable component materializer;
6. explicitly **Place** through one revision-fenced Scene command;
7. select the new Entity and show receipt, **Undo**, **Copy Entity ID**, and **Open Asset**.

Escape cancels without reserving durable identity. A stale Scene, changed Asset generation, failed
materialization or incompatible adapter leaves Scene unchanged and preserves recoverable placement
settings for fresh review. Unsupported kinds fail honestly; they are never coerced into a prefab.

Keyboard placement supports choosing a surface/parent from hierarchy, entering coordinates, stepping
among valid snap points where available, and confirming with a named **Place Asset** action. Touch
placement uses large handles plus the same numeric sheet.

## Inspector

The Inspector is searchable by section, component, field label and command. It never renders one
unstructured command inventory. For an Entity it orders:

1. identity, Scene, validation and prefab/source links;
2. Transform;
3. enabled, visible, locked, layer and collection;
4. common components in authored order;
5. Add Component;
6. references, dependencies and Used By;
7. advanced metadata and migration provenance.

Component cards have name, concise status, enable state where supported, reorder handle plus keyboard
Move command, copy/paste menu, reset/revert controls, documentation, and Remove. Component kinds and
fields come from validated schemas. Unknown newer components remain visible and read-only with their
stable kind/version and a compatibility Problem; the UI never drops their bytes on Save.

### Fields and multi-selection

- Fields state unit, range and reference type.
- Numeric entry supports validated direct values, coarse/fine steps, and reset; scrub previews are
  cancellable and commit once.
- Reference pickers show owner, name, type, full ID on expansion, validation and compatibility.
- Multi-selection shows affected count and only fields with a valid shared operation.
- Equal values show normally; different values say **Multiple values**, not blank or zero.
- `Set all`, `Offset`, `Toggle`, `Add missing component`, and `Remove from all` are distinct commands.
- A bulk preview lists skipped/locked/incompatible targets and forbids partial commit unless the
  command contract explicitly offers a reviewed subset.
- Copy Component produces a typed, versioned clipboard candidate. Paste previews target compatibility,
  replacement/merge semantics, and every affected Entity ID.
- Prefab fields label **Inherited**, **Overridden**, **Missing source**, or **Detached**. Revert affects
  only named overrides; unpack is a separate consequential command with a dependency review.

Simple atomic reversible fields may accept with Enter or deliberate focus exit. Complex component,
reference, destructive, or cross-domain edits use **Review changes**. Invalid drafts stay visible,
focus the first failing field on request, and preserve accepted authority.

**Add Component** opens a searchable outcome-oriented picker grouped by Transform/Rendering/Physics/
Audio/VFX/Interaction/Navigation/Custom. Results show description, availability, dependencies,
conflicts, owner and stable schema kind. Adding never downloads, approves, or adopts code silently.
If a capability is missing, **Request capability** records the durable request and honest fallback;
approval later does not auto-retry the old command.

## Prefabs

A placed prefab remains a Scene Entity hierarchy referencing an Asset-owned prefab. Hierarchy rows
show a prefab badge and boundary. The Inspector exposes Prefab Asset ID, variant, source revision,
override summary, **Open Prefab Asset**, **Select root**, **Revert overrides**, **Apply permitted
changes to Asset** only through a separate cross-domain review, **Replace prefab**, and **Unpack**.

Scene edits only sparse instance overrides allowed by the prefab contract. Reimport or rename of the
Asset preserves its Asset ID and Scene instance identity. Missing or incompatible sources retain the
Scene Entity and exact Asset ID as a repairable state. Nested prefab paths use stable local and
placement IDs, never display names or array indexes.

Creating a prefab from selection previews roots, external-parent handling, local identities,
component compatibility, reference closure and proposed Asset ID. It is a coordinated Scene/Asset
transaction, grouped by owner, and publishes all or nothing.

## Cameras

The Cameras document lists Scene cameras by name and Entity ID with validation and usages. Primary
actions are **Create Camera from View**, **Look Through**, **Align View to Camera**, **Frame target**,
and **Open Game camera behaviour**.

Looking through a camera does not let ordinary viewport navigation mutate its authored transform.
An explicit persistent **Lock Camera to View** toggle enables revision-fenced authored updates and
shows a high-contrast banner until disabled. Safe frame, aspect, clipping, focus target and frustum
overlays remain available. The viewport always offers **Return to Editor View**.

Scene edits transform, projection/lens, clipping and guides. Active-camera selection, follow/orbit/
FPS logic, blends, shakes and cuts open in Game. Rig presets, LUTs and overlays open in Asset; numeric
curves open in Data. Live active-camera state is read-only and explains which Game behaviour selected
the exact Scene camera ID.

## Lighting and environment

The Lighting document has Environment, Lights, Fog, Probes and Bake Setup. A list and viewport stay
synchronized. Creators can solo/mute a light as an editor preview, show influence volumes, probe
positions and shadow frusta, and compare Lit/Unlit/Lighting only. Preview solo/mute is visibly
non-authored unless committed through an explicit Scene field.

HDRIs, cookies and profiles are typed Asset references. Time-of-day/weather behaviour and runtime
quality/accessibility policy link to Game. Curves, palettes and weather rows link to Data. Active
runtime reductions are badged **Runtime quality override** and never rewrite authored intensity,
shadow, fog or probe settings.

Bake UX is Check → Preview plan → Bake candidate → Review and publish. It shows Scene revision,
geometry/material/light hashes, profile, expected time/size, invalidated products and old/new derived
Asset IDs. States are Never baked, Ready, Baking, Candidate ready, Up to date, Stale, Failed and
Unavailable. Cancellation/failure retains the prior good product. Unsupported baking offers an
honest dynamic-lighting preview with limitations.

## Terrain, navigation and automated pathing

### Terrain

Terrain tools use Select, Sculpt, Smooth, Flatten, Paint surface, Paint region and Erase only where
approved capabilities exist. Each gesture has brush numeric controls and a structured operation
alternative. A stroke is a cancellable draft with local undo grouping and becomes one Scene command
at commit. Large updates run as named Tasks and preserve the prior accepted terrain on failure.

Surface materials and reusable brushes open in Asset; biome/stat tables open in Data; gameplay
effects open in Game. The viewport shows bounds, resolution/LOD, streaming regions, colliders and
estimated cost without presenting derived renderer tiles as authored Entities.

### Navigation intent

Navigation is a Scene authoring mode with Select, Paint Walkable, Paint Excluded, Area, Modifier,
Obstacle, Link and Erase. All pointer gestures have hierarchy/form/command alternatives. Overlays use
colour, pattern, shape and labels with an always-available legend.

The Inspector shows stable intent/component ID, bounds, source geometry, priority, compatible Game
agent profile, area Data ID, revision and Problems. Walkable paint remains authored Scene truth;
rebaking never rewrites it.

The staged flow is:

1. **Check** — gaps, islands, overlap, invalid links and unsupported geometry, no writes;
2. **Preview bake plan** — exact Scene revision, geometry/physics hashes, Game agent-profile ID,
   optional Data cost revision, affected tiles, key and invalidations;
3. **Bake candidate** — produce derived bytes without replacing the active product;
4. **Review and publish** — compare prior/new derived Asset IDs and provenance.

States are No bounds, Ready to bake, Baking, Candidate ready, Up to date, Stale, Failed and
Unavailable. Stale states name the changed input. A stale product remains inspectable but cannot be
silently selected for Play or Build.

Automated pathing is not edited in Scene. **Open pathing behaviour** links to Game AI/Navigation for
agent profile, destination, acceptance, follow, replan, avoidance and fallback policy. **Test Path**
runs in Play and shows request ID, Game agent profile, derived product Asset ID, route, costs and
replans as read-only overlays. Data area costs open in Data. Derived nav bytes open in Asset details.

## Physics, audio and VFX placement

### Physics Debug

Scene creates and edits placed body, collider, joint and trigger components. The viewport displays
collider shapes, triggers, joints, centre of mass and bounds using shape plus colour. Physics Debug
may run an isolated Drop/Test preview or show Play contacts, sleeping state and broadphase bounds,
all labelled **Preview/Live · read-only**.

Reusable collider/cook/physical material opens in Asset. Gravity, fixed step, solver and collision
matrix open in Game. Surface response/damage tuning opens in Data. Runtime impulses and contacts
cannot be applied directly to authored transforms.

### Audio and VFX

Scene places audio sources/zones and cosmetic VFX emitters only when their approved materializers and
packaging support are available. The hierarchy and viewport can filter them; overlays show range,
zone shape, bounds, direction and budget warnings. Inspector fields are limited to transform,
bounds/range, autoplay/loop/seed and declared instance overrides.

**Open Audio/VFX Asset** edits reusable content. **Open trigger** goes to Game. Captions/localization
and tuning rows go to Game/Data as owned. VFX is visibly labelled **Cosmetic** and offers no output
connector to collision, damage, objectives, saves or Data mutation.

## Isolated Play and authored/runtime comparison

**Play Current Scene** checks the exact accepted Scene revision and reachable dependencies, then
starts an isolated fork. The global Play strip shows entry Scene ID, Playing/Paused state and Stop.
Scene authoring remains inspectable where safe, but runtime overlays and selections are distinctly
badged **Live**.

The comparison view uses three columns or a sequential narrow layout:

```text
Authored value | Live value | Proposed authored change
```

Only capabilities with an approved capture/apply contract may propose a change. Unsupported runtime
state says **Observation only**. **Review Play changes** lists exact Entity/component IDs, old/new
values, source Play receipt and current Scene revision. Applying selected changes re-previews against
current authority and requires explicit confirmation. Stop discards the fork. Approval or adoption
of a missing capability never automatically retries an old capture.

Debug overlays include camera, physics, navigation, audio/VFX, streaming and Problems. They are
read-only projections and cannot become portable Project data. Pausing, stepping and reduced-motion
preview controls remain accessible without pointer capture.

## Problems, Tasks and diagnostics drawer

The shared drawer is contextualized to the active Scene without becoming Scene-owned storage:

- **Problems** groups by Scene/Entity/component ID and offers Locate, Focus field, Open owner,
  deterministic Fix only where governed, documentation and Copy Diagnostic;
- **Tasks** shows terrain/generator/navigation/light-bake/validation stages, cancellation and the
  last valid output retained;
- **Runtime Watch** is present only for Play and visibly read-only;
- **Preview Log** records candidate checks and why a preview was rejected;
- **Diagnostics** contains advanced hashes, ranks, source mappings and performance evidence behind
  progressive disclosure.

A Problem states what failed, what remains safe, and its owner. `Collider Asset is missing for Entity
Crate (Entity ID …)` offers **Open Asset**, not an in-place Asset upload form. Selecting **Locate**
switches to the correct Scene/view, selects by stable ID, and focuses the relevant heading without
applying a fix.

Background findings announce a concise count but never steal focus or expand the drawer. Problems
survive transient toasts. Copy Diagnostic uses privacy-bounded structured evidence, not raw paths,
stacks, source text or Data values.

## Quality-of-life features

- Breadcrumbs preserve a return trail across `Scene → Asset/Data/Game → Back to Scene Entity`.
- Universal Frame, Reveal in hierarchy, Open owner, Find usages and Copy typed ID.
- Command search understands creator outcomes: “add camera”, “make physical”, “paint walkable”.
- Named viewport bookmarks and overlay presets are editor-local presentation state.
- Pin Inspector and Compare permit two Entities or accepted/candidate values without changing
  selection authority.
- Duplicate, align, distribute, replace reference, batch layer/collection and batch state commands
  preview affected counts and stable IDs.
- Recently placed Assets and favourite Asset collections improve pickers without entering Project
  truth.
- A placement palette supports repeated placement but generates a fresh reviewed Entity identity per
  commit and exits clearly with Escape.
- Inspector sections remember local collapse state; component order and authored values remain
  Project state only where the Scene contract owns them.
- Status toasts are acknowledgements; receipts, Problems and recovery actions remain in History or
  the drawer.
- First-use hints are dismissible device preferences. They do not modify the Project.
- Autosave/save status remains global and never claims a local draft was committed when it was not.

## Empty, loading, unavailable and error states

### No Scenes

Show **Build a place to play** with **Create Scene**, **Create from template**, and documentation.
Asset placement remains secondary until a Scene exists. Do not show an empty hierarchy frame as an
error.

### Empty active Scene

Show the ground/grid orientation plus actions **Place an Asset**, **Add Empty Entity**, **Add Camera**
and **Set up lighting**. Explain that Entities are the things placed here. Keyboard users can invoke
every action without entering the canvas.

### No selection

Inspector says **Nothing selected** and offers Search Scene, Select from hierarchy, and recently
selected stable targets that still resolve. It must not display stale properties.

### No search results

Repeat query and filter chips, offer Clear filters, and retain Add. Never replace this with onboarding.

### Loading or long work

Preserve known Scene/Entity names and IDs. Short refreshes may use layout-preserving skeletons; long
operations become named Tasks with stage, progress, cancellation semantics and what remains usable.

### Missing reference or target

Keep exact typed ID visible. Offer Copy ID, Find usages, Open Problems, Replace reference, or Remove
reference according to ownership. Never resolve by matching name.

### Read-only or missing capability

Inspection, search, selection, Copy ID, diagnostics and safe Play remain available where lawful.
Unavailable actions stay visible with an exact creator-facing reason, honest fallback, and **Request
capability** when discovery proves a gap. Candidate or withheld functions never run in production.

### Preview/commit failure

Use: `Could not [action]. Your Scene is unchanged.` Preserve the draft, previous accepted Scene and
last good derived product. Offer Review Problem, Refresh preview where safe, Copy diagnostic, or
Cancel. Never auto-retry after Scene revision, capability approval, or Project adoption changes.

### Device/context loss

Cancel active gestures, restore accepted transforms, retain durable drafts where their contract
allows it, recreate only disposable renderer projections, and announce recovery. Renderer loss must
not imply Scene authority was lost.

## Accessibility contract

- Landmarks and focus order are Project bar → activity rail → Scene browser → document toolbar →
  viewport or structured document → Inspector → bottom drawer.
- The hierarchy uses a real tree keyboard model: Up/Down, Left/Right, Home/End, type-ahead where safe,
  Enter to open, Space/modifier command to select. Disclosure and selection remain distinct.
- Viewport is not the only interface. A labelled viewport region exposes tool mode, selection summary,
  camera/view, overlays and shortcut help; hierarchy and Inspector provide complete structured access.
- A skip link reaches Scene document and another reaches Problems.
- Every icon button has a contextual accessible name such as **Frame selected Entities** or **Copy
  Camera Entity ID**.
- Status, selection, axes, overlay categories and Problems use text/icon/shape as well as colour.
- Focus remains visible over the canvas, at high contrast, and when panes overlay it.
- Targets are at least 24 CSS px and become at least 44 px for coarse pointer/touch.
- Transform, paint and placement gestures have keyboard/form alternatives. Keyboard nudging exposes
  unit and snap size and announces accepted values without flooding live regions.
- Progress announcements are throttled; completion, failure and cancellation announce immediately.
- Reduced motion removes fly-to, pane and decorative transitions. Continuous VFX/animation previews
  have Pause. Authored game motion changes only through explicit Play accessibility policy.
- At 200% and 400% zoom, and down to 320 CSS px, there is no page-level two-dimensional scrolling.
  The viewport may pan internally; a structured alternative remains adjacent by route.
- Screen-reader output identifies Scene, selected Entity count, primary Entity name/type/ID, tool,
  transform and active preview/live state. Raw render-node indexes are never announced as identity.
- Menus, trees, tabs, toolbars, sliders and dialogs follow their platform keyboard patterns. Canvas
  key capture suspends during text entry and composition.
- RTL mirrors surrounding chrome but not 3D coordinate axes or transform meaning.

## Touch and responsive behaviour

### Wide desktop (at least 1280 CSS px)

Browser, viewport/document and Inspector may coexist with resizable bounded panes. The bottom drawer
cannot shrink the viewport below its useful minimum; it then overlays with an explicit close action.

### Compact desktop/tablet (768–1279 CSS px)

The viewport remains primary. Browser and Inspector are mutually exclusive side panes opened by
**Scene browser** and **Inspector: [selection]** buttons. Opening one closes the other only after
preserving focus origin and draft state. Common viewport tools remain labelled; advanced tools move
to named menus without disappearing.

### Narrow/reflow (below 768 CSS px or high zoom)

The layout becomes routes/sheets: Scene list → Hierarchy → Viewport → Inspector/Task view. A compact
sticky bar retains Back, current Scene/selection, Select/Move mode, Undo and Play/Stop. The bottom
drawer becomes a full-width sheet. Switching routes retains selection and viewport camera.

Touch viewport controls use explicit Select/Move/Rotate/Scale modes, one- and two-finger gesture
help, large gizmo handles, long-press menu, and a persistent **Done**/**Cancel** draft bar. Gestures
never make hover-only commands essential. Placement and painting expose a bottom numeric sheet,
brush/step controls, Undo stroke, and keyboard-accessible equivalent when a keyboard is connected.

Responsive transitions do not move focus unless its control disappears; focus then returns to the
pane toggle or equivalent section heading. They never commit, cancel or reinterpret selection.

## First-use journeys

### Build the first Scene

1. Create Scene and name it; Scene ID is generated and shown.
2. Choose optional environment or continue with a neutral honest default.
3. Place a model/prefab Asset through candidate preview.
4. Frame it, adjust transform with gizmo or numeric fields, then commit once.
5. Add a camera and light or follow guided links.
6. Review Problems.
7. Play Current Scene in isolation and Stop.

### Make an object physical

1. Select Entity and choose Add Component → Physics.
2. Pick or generate a compatible Physics Asset through Asset-owned flow.
3. Return to the same Entity through the preserved breadcrumb.
4. Preview body/collider component and place it in Scene.
5. Optionally open Game collision policy and Data response row.
6. Review owner-grouped changes and commit atomically where cross-domain setup is required.

### Make an area traversable

1. Open Navigation and add bounds/walkable Scene intent.
2. Select a Game agent profile and optional Data cost table by typed reference.
3. Check and preview the derived bake plan.
4. Bake a candidate and explicitly publish the derived Asset product.
5. Test Path in Play; inspect live route without editing Scene paint.

## Command and receipt parity

Every mutating visible action maps to one validated command ID with frozen typed inputs, expected
Project/Scene/reference revisions, a preview where consequence requires it, and an immutable receipt.
Agents invoke the same command rather than scripting DOM, mutating runtime state, editing generated
output, or writing Scene JSON directly.

Receipts expose command ID, Scene ID, target Entity/component IDs, prior/result revision, changed
fields, referenced Asset/Game/Data IDs, warnings, undo availability, and derived invalidations. The UI
calls this **Activity details** but preserves **Copy receipt ID**. A stale preview requires fresh review.

If no approved command or composition can produce the requested result, the Scene UI records a
durable capability requirement/request, keeps candidate code isolated, offers the honest fallback,
and leaves the creator in control. Independent approval, publication and Project adoption still do
not authorize automatic retry.

## Acceptance evidence required before completion

This document is design evidence only. R5 Scene completion requires:

1. Project-v2 Save/Open round trips for Scenes, hierarchy, all supported components, typed references,
   walkable intent, environment, terrain, prefab instances and stable IDs.
2. UI/agent parity proving every mutation uses the same revision-fenced command and receipt.
3. Browser evidence for wide, compact and 320 CSS px/reflow layouts at 100%, 200% and 400% zoom.
4. Keyboard-only and screen-reader evidence for Scene selection, hierarchy, transform, placement,
   component editing, camera, lighting, terrain/navigation alternative and Problems Locate.
5. High-contrast, non-colour status, target-size, reduced-motion, focus restoration and touch/coarse-
   pointer acceptance.
6. Representative performance budgets for Scene open, 10,000-Entity hierarchy filtering/scrolling,
   selection, Inspector, transform preview, placement preview and Problems updates.
7. Failure-atomic tests for stale revision, lock, missing reference, incompatible Asset, renderer loss,
   cancelled gesture, failed bake/cook and partial cross-domain publication.
8. Play-isolation tests proving live selection, physics, navigation, camera, audio/VFX and transform
   state cannot mutate authoring without explicit reviewed apply.
9. Standalone parity for reachable accepted Scene content without importing editor/session/candidate
   owners, plus honest missing-resource behaviour.
10. Navigation provenance and invalidation evidence across Scene revision, geometry/physics hashes,
    Game agent profile and applicable Data revision.
11. Camera and lighting tests proving editor/runtime projections cannot rewrite authored settings.
12. Prefab/reimport tests proving stable Asset, Entity and local placement identities and exact legacy
    imported-node migration without glTF-index guessing.
13. Zero public `world` routes/labels and zero production reliance on the legacy imported-node
    hierarchy after the bounded migration and retirement gates pass.

Until these artifacts and the governed capability lifecycle are complete, the corresponding R5 TODO
items must remain open.
