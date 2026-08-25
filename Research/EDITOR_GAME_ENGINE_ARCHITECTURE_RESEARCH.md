# Axiom authoring and gameplay architecture research

Status: ACTIVE RESEARCH — NO FUNCTIONS APPROVED  
Updated: 2026-08-07

Cross-system evidence, experiments, and rejection gates are authoritative in
`RESEARCH_EVIDENCE_MATRIX.md`; this file owns the detailed editor/gameplay domain.

## Objective

Evolve Axiom from a model viewer/runtime into a usable game engine and editor
without weakening deterministic ownership, modular contracts, browser
compatibility, or frame budgets.

## Research conclusions

Mature engines separate reusable immutable resources from instantiated scene
state. Godot packs owned node trees as scenes while sharing referenced resources;
Unity uses asset data containers to avoid copying unchanged data into every
instance. Unreal separates world content into data layers and grid cells and can
toggle layers for gameplay or editor workflows. Axiom should adopt these ideas
at a smaller, inspectable scale rather than copying any engine API.

glTF remains the interchange format for meshes, materials, skins, animations,
and cameras. It must not become Axiom's editable project or gameplay format:
triggers, terrain generators, statistics, AI graphs, editor metadata, stable
identities, and cross-scene flags are outside core glTF.

### Milestone 21 evidence refresh

Current primary-source review narrows the first editor milestone as follows:

- The W3C tree-view pattern requires explicit tree/treeitem semantics, expanded
  and selected state, one managed focus stop, arrow/Home/End navigation, and a
  distinction between focus and selection. Axiom will use a single-selection tree
  with selection following focus because every entity activation updates the
  adjacent inspector and has no destructive side effect. Virtualized rows must
  publish `aria-level`, `aria-setsize`, and `aria-posinset` explicitly.
- WCAG 2.2 adds focus-not-obscured, non-drag alternatives, and minimum target-size
  constraints. Every gizmo manipulation therefore needs numeric inspector and
  keyboard alternatives; pointer dragging cannot be the sole authoring path.
- Godot's current editor documentation presents scene, inspector, project settings,
  and game embedding as separate editor surfaces. Unity's current hierarchy
  documentation likewise treats hierarchy ordering as authored scene structure.
  Axiom should expose familiar surfaces while keeping one document authority.
- Browser structured cloning recursively duplicates a graph and can transfer only
  transferable ownership. It is unsuitable as the default Play fork because a
  transfer would invalidate editor-owned buffers and a clone duplicates mutable
  storage. Page-granular copy-on-write remains the preferred hypothesis, with a
  deterministic deep clone as the correctness control and small-scene fallback.

Primary sources reviewed 2026-08-07:

- W3C WAI-ARIA tree view pattern:
  https://www.w3.org/WAI/ARIA/apg/patterns/treeview/
- W3C WCAG 2.2 changes:
  https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- Godot stable editor introduction:
  https://docs.godotengine.org/en/stable/tutorials/editor/index.html
- Unity 2022.3 Hierarchy manual:
  https://docs.unity.cn/Manual/Hierarchy.html
- MDN structured clone algorithm:
  https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm

### Milestone 21 selected boundaries

- The editor shell owns focus, selection, panels, document dirty state, and
  commands; it never owns renderer resources.
- The hierarchy is a flattened visible projection over immutable authored nodes,
  not a nested DOM mirror. Expansion changes the projection, and windowed rows
  keep DOM/accessibility cost bounded.
- Inspector edits parse and validate into one coalescible command before changing
  a project snapshot. Invalid or partial numeric input never reaches scene state.
- Selection is stored as stable project IDs. Renderer handles are disposable
  projections resolved after publication and context restoration.
- Play compiles a sealed authoring revision into an isolated runtime owner.
  Stopping destroys that owner; it never replays runtime mutations into authoring.
- A single explicit mode state (`edit`, `play`, or `paused`) owns shortcut routing.
  Text-entry focus suppresses viewport/editor shortcuts except Escape.

### Novel hypotheses and rejection gates

1. **Semantic windowed hierarchy.** Keep a complete typed visible-index buffer but
   render only overscanned rows. Reject if 100,000 nodes cannot filter and publish
   a new viewport within 50 ms P95 or if screen-reader position metadata drifts.
2. **Adaptive Play fork.** Deep-clone projects below a measured mutable-byte
   crossover; use fixed-size copy-on-write pages above it. Reject adaptive choice
   unless it saves at least 25% retained bytes or 2x fork time without changing
   deterministic state hashes.
3. **Transaction-scoped gizmos.** Pointer moves update a preview buffer, while one
   validated command commits on release. Reject if cancellation cannot restore the
   exact pre-drag canonical bytes or if a drag creates more than one undo entry.
4. **Selection bridge by generation.** UI publishes stable IDs plus a monotonically
   increasing selection generation; renderer resolves only when that generation
   changes. Reject if it adds measurable warm-frame allocation or stale highlights.

### Research-only M21 experiment contract

`runEditorIsolationExperiment(entityCount, mutationCount, sampleCount)` is a
non-production experiment, not an AX function and never importable by production.

- Inputs: `entityCount` integer `[1,100000]`; `mutationCount` integer
  `[0,entityCount]`; `sampleCount` integer `[5,100]`.
- Output: deeply frozen JSON-compatible record containing hierarchy filter P50/P95,
  deep-clone and copy-on-write fork latency, exact retained mutable bytes, page
  count, state-hash equality, and the selected/rejected hypothesis.
- Ownership: allocates all hierarchy labels, typed transform columns, samples, and
  copy-on-write pages; no owner escapes except the immutable report.
- Mutation: deterministic initialization and mutation of experiment-owned buffers
  only. It does not read or write project files.
- Failure: `RangeError` before allocation for invalid inputs; other allocation
  failure propagates.
- Complexity: `O(entityCount * sampleCount)` hierarchy scans; `O(entityCount)` deep
  clone; `O(mutationCount)` copy-on-write operations plus first-write page copies.
- Compatibility: Node's standards-compatible TypeScript stripping runtime;
  browser APIs are not required.
- Acceptance: at 100,000 entities, filter P95 `<=50 ms`; copy-on-write must produce
  the same deterministic state hash and improve either fork latency by `>=2x` or
  retained mutable bytes by `>=25%`. Otherwise select deterministic deep clone.

Experiment evidence on the reference host, 2026-08-07:

- 100,000-entity substring projection: P95 `2.66–4.53 ms` across four 25-sample
  runs, with the exact 280 matches stable.
- Deep-clone fork: `0.85–1.01 ms`, retaining `4,800,000` mutable bytes.
- Copy-on-write fork: `0.0013–0.0039 ms`. Ten dispersed edits retained `122,880`
  bytes; 100 retained `1,228,800`; 1,000 or more touched all 391 pages and retained
  the full `4,800,000` bytes.
- All compared state hashes matched. Copy-on-write is selected for Play startup,
  but must expose touched-page bytes so the future quality/memory governor can
  warn or convert a highly mutated fork. The hierarchy projection hypothesis
  passes with substantial headroom; browser DOM/windowing certification remains
  an implementation gate.

Event-driven AI and trigger evaluation avoid polling every rule every frame.
Unreal's behavior trees use a separate blackboard and event-driven observers;
StateTree combines hierarchical states, transitions, and selectors. Axiom can
use a deterministic reactive rule graph as the common substrate, then layer
patrol/state-machine AI on top.

## Recommended domains

### 1. Project and document domain

This is the missing foundation beneath the proposed layers. It owns project
identity, schema version, asset catalog, open documents, dirty state, undo/redo,
autosave, migrations, validation reports, and atomic import/export.

- Authored files use deterministic, versioned JSON plus separately hashed binary
  assets. Runtime builds use a compact generated package later.
- Every object receives a stable 128-bit project ID independent of array index,
  filename, or runtime handle.
- Commands are the only editor mutations. Each command carries validation,
  apply, inverse, affected IDs, and memory cost, enabling undo and crash replay.
- Save writes a new complete snapshot before replacing the prior file. Browser
  fallback downloads a file; supported browsers may additionally retain a
  user-approved file handle. IndexedDB is suitable for autosave/cache, not the
  only portable project copy.

### 2. World domain (the proposed main layer)

Owns scene documents and global settings: dimensions/coordinate policy,
environment, lighting, camera bookmarks, gravity/time scale, quality policy,
startup scene, scene dependencies, and global flags schema.

`New`, `Open`, and `Save` operate on project/scene documents, never directly on
live renderer owners. Play mode clones/compiles an immutable snapshot so editor
changes cannot corrupt a running game.

### 3. Asset domain

Owns source files, hashes, import settings, derived artifacts, thumbnails,
dependencies, compatibility diagnostics, and reference counts.

- One immutable source asset may have multiple derived products: full mesh,
  skin-aware LODs, collision proxy, animation clips, thumbnails, and bounds.
- Rig and animation editing use non-destructive layers. Never rewrite imported
  source bytes silently; store an Axiom rig/clip override and bake explicitly.
- Deduplicate by content hash while preserving distinct project IDs and names.
- Use staged residency: metadata -> CPU decoded -> GPU resident. A byte ledger
  and last-use/rebuild-cost score control eviction.

### 4. Scene-authoring domain

Owns entity hierarchy, components, indoor/outdoor generators, terrain edits,
object placement, layers, prefabs, lighting probes, navigation inputs, and
editor-only guides.

- Entities use stable IDs; runtime resolves them to compact generation handles.
- Components are typed data, not arbitrary objects. Initial set: Transform,
  Renderable, Camera, Light, Collider, TriggerVolume, Stats, AI, SpawnPoint.
- Prefabs are immutable templates plus sparse instance overrides.
- Terrain is a base procedural recipe plus ordered edit operations/tiles, not a
  monolithic rewritten height field. This permits undo, streaming, and compact
  saves.
- Indoor generation uses rooms/portals/connectors; outdoor generation uses
  deterministic seeded graphs and chunked terrain. Both output ordinary scene
  entities so generated content remains editable.

### 5. Gameplay domain

Owns triggers, conditions, effects, objectives, AI state, scene transitions,
and presentation outcomes.

Use a validated directed rule graph:

- Conditions are pure reads: flag/stat comparison, entity state, volume entry,
  elapsed timer, inventory/tag query, trigger state, and logical all/any/not.
- Effects are commands: set flag/stat, emit event, enable entity/layer, play
  animation, spawn/despawn, change AI state, show screen, load scene, or finish.
- Trigger-to-trigger dependencies are compiled into a graph. Instantaneous
  cycles are rejected; delayed/event cycles are allowed with an explicit budget.
- Evaluation is event-indexed: a stat or flag change wakes only dependent rules.
  A deterministic FIFO queue and per-tick execution ceiling prevent runaway
  graphs and make replays debuggable.
- Scene transition effects commit global state first, then load the target scene
  transactionally. Failure leaves the current scene and state intact.

AI initially uses hierarchical state machines with event-driven transitions,
shared read-only behavior definitions, per-agent blackboards, and navigation
tasks. Patrol routes are scene assets referencing stable waypoint IDs. Behavior
trees should be added only if state-machine authoring proves insufficient.

### 6. Data/stat domain

Owns typed schemas and runtime values for players, NPCs, quests, inventory,
health, mana, ammo, armor, relationships, and global decisions.

- Schemas define type, finite range, default, persistence scope, replication
  scope for a future network layer, and change events.
- Storage uses typed columns by schema at runtime; names resolve to numeric IDs
  at build time. No string lookup occurs in hot simulation.
- Values have scopes: entity, scene-session, game-session, save-slot, and
  profile/global. Scene transitions preserve only declared scopes.
- Derived stats form an acyclic dependency graph and recompute only when inputs
  change. Modifiers have stable source IDs, priority, stacking rule, and expiry.
- Save data records schema version and stable IDs, never transient handles.

## Layer relationship

The UI may present these as workspaces, but runtime dependencies must remain
one-way:

`project -> assets -> authored scenes -> compiled runtime scene -> gameplay/data -> renderer`

The renderer must not know about editor selection, filenames, trigger graphs, or
save slots. Gameplay references renderable entities by stable/runtime IDs and
emits commands; it never owns GPU resources.

## Novel improvements worth prototyping

1. **Event dependency index:** compile every condition's read-set. A change to
   `player.health` evaluates only rules that consume it.
2. **Dual identity:** stable 128-bit authoring IDs compile to dense handles.
   Saves remain durable while runtime iteration stays cache-friendly.
3. **Play-mode snapshot fork:** immutable shared asset data plus copy-on-write
   mutable component pages makes Play nearly instant and prevents editor leaks.
4. **Causal trace ring:** every trigger evaluation records event, inputs,
   decision, effects, and tick in bounded storage. Designers can answer “why did
   this happen?” without pausing the game.
5. **Transactional scene handoff:** prepare the target scene and assets under a
   memory budget, atomically publish it, then release the old scene.
6. **Generator provenance:** generated rooms, terrain, and foliage retain recipe
   and seed IDs. User edits become overrides, allowing safe regeneration.
7. **Budgeted AI wakeups:** event-driven agents receive deterministic priority
   and deadlines; distant non-critical agents may defer thinking without
   altering authoritative timers or queued events.

## Rejected early shortcuts

- One giant JSON object mixing assets, scene instances, save state, and editor
  layout.
- Using filenames or array indices as persistent identity.
- Polling every trigger and AI condition every frame.
- Mutating imported GLB files as the only rig/animation editing workflow.
- Allowing effects to call arbitrary JavaScript; it destroys validation,
  portability, deterministic replay, and safe project loading.
- Building terrain, AI, and trigger editors before command-based undo and stable
  project identity exist.

## Proposed implementation order

1. Finish current Milestones 9–13 validation and automation gates.
2. Project schema, stable IDs, command journal, validation, and deterministic
   scene serialization.
3. Editor shell with New/Open/Save, hierarchy, inspector, viewport selection,
   undo/redo, and play-mode snapshot.
4. Asset catalog, transactional import, thumbnails, dependency graph, and
   non-destructive rig/animation overrides.
5. Entity/component scene authoring, prefabs, cameras, lights, placement, and
   picking/gizmos.
6. Typed stat schemas, scoped blackboards, events, and save slots.
7. Trigger graph compiler/runtime and causal debugger.
8. AI state machines, patrol/navigation, then measured behavior-tree need.
9. Indoor generator, then chunked terrain/outdoor generator with provenance.
10. Packaging, multi-scene transitions, compatibility matrix, and standalone
    single-HTML player artifact; the editor remains modular multi-file source.

No new exported function may be specified until the project schema, stable-ID
representation, ownership limits, save compatibility, and browser storage
fallbacks have isolated research evidence.

## 2026-08-07 viewport selection and transform manipulation review

Primary-source review adds four constraints to the M21 viewport work:

- Pointer Events 4 defines one device-independent pointer stream and explicit
  pointer capture. Selection therefore tracks one primary pointer ID from down to
  up/cancel and never infers ownership from mouse-only events.
- A camera orbit and a selection click begin with the same left-button down. A
  bounded CSS-pixel movement threshold classifies the gesture only on release;
  camera motion remains live, but a moved/cancelled gesture cannot select.
- WCAG 2.2 SC 2.5.7 requires a non-drag single-pointer alternative for authored
  movement. Axiom's labelled X/Y/Z number inputs and snap field remain the exact
  alternative to a future gizmo drag; keyboard undo/redo remains separately
  required. Gizmo targets must also respect the 24 CSS-pixel target-size rule or
  provide equivalent adjacent controls.
- Current Godot documentation exposes move mode, local/global space, snapping,
  manual transform entry, camera field of view, and near/far configuration. This
  supports separating precise authored values from viewport convenience state;
  neither camera navigation nor a gizmo may silently rewrite imported source data.

### Selected design

Picking is a two-stage, allocation-free operation. The renderer writes a camera
ray from normalized device coordinates, then a pure selector tests conservative
world-space primitive spheres. The result is the nearest non-negative hit;
distance ties choose the smaller source node and then smaller instance. This is
stable across visibility queue ordering and resolves nodes with multiple
primitives deterministically. Conservative spheres intentionally favor false
positive candidates over false negatives; a later measured triangle/BVH phase is
permitted only when sphere mis-selection exceeds its documented threshold.

The editor bridge accepts a source node, expands all ancestors, clears filtering,
updates hierarchy focus/selection/inspector, and emits the existing selection
callback. It does not depend on renderer instance indices. A background miss does
not clear selection in the first phase, avoiding destructive accidental clicks.

### Novel hypotheses and rejection gates

1. **Visible-first refinement without semantic drift:** later test the prepared
   visibility queue first, then hidden instances only when an editor "select
   through" mode is requested. Reject if the chosen source node differs from the
   full stable scan in default mode.
2. **Screen-space adaptive broad phase:** cache projected sphere rectangles only
   when camera/pose generations change. Reject unless scenes above 10,000
   primitives improve median picking latency by at least 2x without frame
   allocations or more than 2 MiB auxiliary memory.
3. **Hybrid GPU identifier pass:** reserve only for dense overlapping scenes.
   Reject if readback stalls add more than 0.5 ms p95 or if context recovery needs
   a second authoritative selection representation.
4. **Constant-screen-size gizmo:** derive handle scale from depth and vertical FOV,
   so interaction targets remain usable across zoom levels. Reject any design
   whose projected primary handle falls below 24 CSS pixels without the inspector
   alternative remaining visible and operable.

Sources: W3C Pointer Events 4; W3C WCAG 2.2 Understanding SC 2.5.7 and 2.5.8;
Godot stable Introduction to 3D and Using 3D Transforms documentation.
