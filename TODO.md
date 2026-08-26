# Axiom rewrite TODO

This is the active delivery plan. Work in phase order.

Phases 1–3 record the implemented engine capability baseline. Phase 4 is the
current product-readiness phase: turn that capability into a focused creator
experience and a compact agent authoring interface. A completed capability is
not considered creator-ready merely because its controls exist somewhere in the
page.

The engine must become usable before advanced systems or exhaustive governance are
allowed to block progress. A validated function remains the preferred production
boundary, but missing hardening evidence is recorded as technical debt unless it
creates immediate data loss, security exposure, broken standalone output, or an
unrecoverable project format.

The previous detailed roadmap is preserved at
`Archive/2026-08-25/planning/TODO_PRE_THREE_PHASE_REWRITE.md`.

## Completion rules

- A checked item has executable evidence or a creator-visible working result.
- UI and agent actions use the same command path wherever that command exists.
- Stable Project, Game, Scene, Asset and Data IDs are used from the start.
- Experimental code cannot silently become approved production code.
- Phase 1 favors simple, replaceable implementations with explicit limitations.
- Phase 3 strengthens evidence and validation without rewriting working creator
  workflows merely to satisfy governance machinery.

# Phase 1 — minimal functioning engine

Goal: a creator can create, edit, play, save, reopen and export a small game.

## 1. Product shell and navigation

- [x] Start Axiom through one documented command and show a useful failure message
  when prerequisites are missing.
- [x] Present exactly four creator workspaces: Game, Scene, Asset and Data.
- [x] Keep Project as the container, not a fifth authoring workspace.
- [x] Add a clear project header with project name, save state, Play, Stop and Build.
- [x] Provide consistent resource headers with full typed ID and Copy ID.
- [x] Provide Problems, Tasks and History surfaces with plain-language errors.
- [x] Preserve keyboard navigation, visible focus and usable 320-pixel layout.
- [x] Remove or hide dead routes, duplicate panels and nonfunctional demo controls.

## 2. Project lifecycle

- [x] Create a new native project with stable Project ID and four domain roots.
- [x] Open an existing project without executing project content.
- [x] Save and Save As atomically; preserve the prior file on failure.
- [x] Reopen a saved project and reproduce authored documents and stable IDs.
- [x] Add recent projects and a simple recoverable autosave.
- [x] Detect corrupt, unsupported and newer project versions with safe recovery
  choices.
- [x] Keep generated output, caches and runtime state outside authored project truth.

## 3. Game workspace

- [x] Create and rename a Game document.
- [x] Select the start Scene.
- [x] Define players and basic keyboard/mouse input actions.
- [x] Define basic rules, objectives, win/lose conditions and scene transitions.
- [x] Add a minimal event/trigger editor using closed, typed conditions and actions.
- [x] Add a simple HUD text/image binding workflow.
- [x] Add basic audio playback policy and captions fields.
- [x] Show missing references and unsupported behavior before Play.
- [x] Round-trip Game documents through save/open and standalone compilation.

## 4. Scene workspace

- [x] Create, rename, duplicate and delete Scenes with dependency preview.
- [x] Create entities with stable Entity and component IDs.
- [x] Add hierarchy, selection, rename, duplicate, group and delete.
- [x] Edit transforms with numeric fields and viewport gizmos.
- [x] Add model, camera, light, collider, audio-source and spawn-point components.
- [x] Place Assets into a Scene by Asset ID.
- [x] Add one active camera and basic perspective/orthographic settings.
- [x] Add directional, point and ambient/environment lighting.
- [x] Add simple walkable-area markup and baked navigation output.
- [x] Save/open Scenes without serializing renderer or physics handles.

## 5. Asset workspace — primary detailed workflow

- [x] Build an Asset Library with search, type filters, thumbnails and stable Asset ID.
- [x] Import GLB/glTF models, textures/images and common audio formats.
- [x] Preserve source bytes, import recipe, license/provenance fields and dependencies.
- [x] Show import status, Problems, source location, derived products and usages.
- [x] Provide Asset detail tabs: Overview, Source, Materials, Geometry, Rig,
  Animation, Physics, Audio, VFX, Dependencies and History.
- [x] Preview models, materials, textures, animation and audio.
- [x] Add primitives/blockout Assets when Blender is unavailable.
- [x] Add material assignment and basic parameter overrides.
- [x] Add collider generation and manual box/sphere/capsule collider editing.
- [x] Add rig mapping and animation clip metadata.
- [x] Create reusable Prefabs from selected Scene entities.
- [x] Drag/place an Asset or Prefab into the active Scene.
- [x] Reimport while preserving Asset ID and reporting affected Scenes.
- [x] Prevent deletion until usages are reviewed and repaired.
- [x] Copy Asset ID from every Asset surface and accept Asset ID in agent commands.

## 6. Data workspace

- [x] Create schemas, tables and records with stable typed Data IDs.
- [x] Provide typed string, number, boolean, enum and reference fields.
- [x] Add table list, basic sort/filter, record form and validation errors.
- [x] Add JSON import/export and formula-safe CSV import/export.
- [x] Add basic localization keys and locale values.
- [x] Add simple save-profile schema and version field.
- [x] Provide Copy ID, Find Usages and typed reference pickers.
- [x] Keep Runtime Watch read-only and visibly separate from authored Data.
- [x] Round-trip Data through save/open, Play and standalone output.

## 7. Play mode

- [x] Compile the selected Game and reachable Scene/Asset/Data closure.
- [x] Start Play in an isolated runtime fork.
- [x] Render placed models with camera and lighting.
- [x] Run basic input, movement, collision, triggers, objectives, HUD and audio.
- [x] Support scene transition, pause and Stop.
- [x] Ensure Stop discards runtime changes.
- [x] Surface compile/runtime failures through Problems without corrupting authoring.
- [x] Add one small playable reference game proving the complete loop.

## 8. Standalone build

- [x] Export a project-specific web folder that runs without Axiom.
- [x] Include only reachable runtime code, Assets and Data.
- [x] Emit integrity manifest, licenses and readable build report.
- [x] Make repeated unchanged builds byte-identical.
- [x] Provide Loading, Running and safe Failure states.
- [x] Verify the reference game in a real browser with no editor imports or network.
- [x] Keep optional reopenable source separate from runnable output.

## 9. Agent workflow and validated functions

- [x] Keep `AGENTS.md` as the short mandatory entry point.
- [x] Document the end-to-end new-game workflow in
  `Documentation/CREATING_A_GAME_WITH_AXIOM.md`.
- [x] Organize discoverable functions by Game, Scene, Asset and Data workflow.
- [x] Require agents to search approved functions before writing new engine behavior.
- [x] Allow a game to record a missing-function request without blocking unrelated
  authoring work.
- [x] Keep candidate code isolated until focused tests and review pass.
- [x] Let approved capabilities be adopted explicitly; never auto-retry a game edit.
- [x] Make UI and agent commands return the same stable receipt for core workflows.
- [x] Record known evidence debt without preventing Phase 1 experimentation or UI
  work unless production safety is directly affected.

## 10. Blender connection and fallback

- [x] Document supported Blender discovery and connection steps.
- [x] Send a governed Asset task with stable Asset ID and one-use task identity.
- [x] Import Blender result as a new derived generation after explicit review.
- [x] Cover mesh export, scene assembly, rigging, skinning and authored animation.
- [x] Report Blender version/add-on mismatch and task failure clearly.
- [x] Provide honest fallbacks: direct GLB/glTF import, primitives, material
  overrides, collider generation, rig mapping and clip metadata.
- [x] Never claim fallback sculpting, weight painting or full keyframe authoring.

## Phase 1 acceptance

- [x] A new user can create a project, import or create an Asset, place it, add a
  camera/light/collider, define input and an objective, Play, Stop, save, reopen
  and export without editing source code.
- [x] The same reference game runs in Axiom and as standalone output.
- [x] All durable resources used by the reference game expose copyable typed IDs.
- [x] Core failures preserve prior authored data and explain recovery plainly.
- [x] Phase 1 setup and creator workflow are documented for humans and agents.

# Phase 2 — advanced features added after the engine works

Goal: expand Axiom into a capable general-purpose creation environment without
destabilizing the Phase 1 workflow.

## 1. Advanced Game systems

- [x] Visual scripting with graph/outline parity, debugging and reusable functions.
- [x] Behavior trees, hierarchical state machines and perception authoring.
- [x] Combat, abilities, inventory, quests, dialogue and narrative flow.
- [x] Multiplayer command model, rollback/replay and network diagnostics.
- [x] Advanced input contexts, rebinding, gamepad, touch and accessibility profiles.
- [x] Cinematic timeline with shots, animation, audio, captions and safe frames.
- [x] Advanced HUD layout, responsive states, focus graph and localization preview.
- [x] Audio buses, snapshots, ducking, concurrency and voice budgets.

## 2. Advanced Scene systems

- [x] Multi-scene additive loading, streaming and world partition.
- [x] Terrain sculpt/paint/import, foliage, water and environment tools.
- [x] Navigation profiles, modifiers, links, obstacles and automated pathing policy.
- [x] Physics joints, materials, layers, constraints and debug visualization.
- [x] Camera rigs, blending, rails, shake, split-screen and cinematic integration.
- [x] Lighting probes, shadows, fog, reflection and bake workflows.
- [x] Scene variants, layers, collections and prefab overrides.
- [x] Large-scene virtualization and background compilation.

## 3. Advanced Asset systems

- [x] Asset collections, favorites, tags, saved searches and project/shared libraries.
- [x] Batch import/reimport and dependency-aware background processing.
- [x] Mesh optimization, LODs, impostors and platform variants.
- [x] Material graph, shader variants and texture processing.
- [x] Rig retargeting, animation state assets, blending, masks and root motion.
- [x] Particle/VFX graph, emitters, trails, decals and cosmetic event bindings.
- [x] Physics Assets, destruction recipes and complex collider products.
- [x] Audio editing metadata, streaming/compression variants and waveform tools.
- [x] Prefab variants, nested prefabs and reviewed override propagation.
- [x] Blender round-trip task history, live compatibility lanes and batch jobs.

## 4. Advanced Data systems

- [x] Schema designer with declarative migrations and affected-record preview.
- [x] Virtualized 100,000-row table editing and atomic bulk operations.
- [x] Equipment/stats/modifier editors and derived-value graphs.
- [x] Narrative content, localization matrix, pseudo-locales and RTL tooling.
- [x] Save migration preview, corrupt-save preservation and profile management.
- [x] Data reference graph, impact analysis and repair transactions.
- [x] Runtime telemetry/watch filters with bounded capture and export.

## 5. Advanced build and platform support

- [x] Budgeted single-file HTML output.
- [x] Desktop packaging and additional approved targets.
- [x] Build cache, incremental reachability and deterministic reuse.
- [x] Target quality profiles and resource-budget diagnostics.
- [x] Crash reports, save migration, input/audio/device recovery.
- [x] Expanded FPS, strategy, RPG, bowling, terrain, animation and Blender corpus.

# Phase 3 — data hardening, validation and release governance

Goal: make the functioning engine durable, secure, reproducible and independently
verifiable. This phase strengthens working boundaries instead of repeatedly
redesigning creator workflows.

## 1. Project and transaction hardening

- [x] Complete native Project v2 closure and schema-owned reference enumeration.
- [x] Add cross-domain prepare/commit/reconcile with exhaustive failpoints.
- [x] Prove autosave, checkpoint, crash recovery and two-window conflict behavior.
- [x] Retire v1 writers only after golden migration parity.
- [x] Add destructive-change impact reports and atomic repair transactions.
- [x] Prove runtime/editor/generated/cache authority separation.

## 2. Capability and evidence v3

- [x] Finish prospective TS/JS structural and directive digest tooling.
- [x] Add public API, resolved dependency and focused test-set digests.
- [x] Bind exact compiler configuration, TypeScript package bytes and Git provenance.
- [x] Keep raw SHA-256 mandatory for binaries, builds, manifests, locks and receipts.
- [x] Add append-only formatter-equivalence receipts for future v3 baselines.
- [x] Revalidate the 2026-08-24 formatter incident as semantic patch releases; never
  claim unavailable historical semantic equality.
- [x] Harden authenticated reviewer identity, role separation and one-use receipts.
- [x] Harden release-set planning, publication journal and restart recovery.
- [x] Migrate legacy approved exports into explicit four-domain manifests/facades.
- [x] Reject deep imports, stale evidence, dependency cycles and partial publication.

## 3. Validation depth

- [x] Add complete hostile accessor/proxy, aliasing, path and mutation corpus.
- [x] Add deterministic Windows/macOS/Linux build evidence.
- [x] Add performance budgets only after representative calibration.
- [x] Measure peak memory, cancellation and long-session resource conservation.
- [x] Run large entity, Asset, Data, graph and dependency corpora.
- [x] Verify browser, offline, WebGL loss, audio denial and storage failure recovery.
- [x] Verify keyboard, screen reader, reflow, contrast, reduced motion, captions,
  remapping, RTL and localization expansion across every creator workflow.
- [x] Add security, dependency-license and provenance review for distributed output.

## 4. Release cleanup

- [x] Replace remaining World-era terminology and compatibility routes.
- [x] Archive superseded experiments, demos, generated residue and research with
  verified recovery manifests.
- [x] Remove migration adapters only after their final supported source is retired.
- [x] Prove zero unclassified production imports, selectors, routes and documents.
- [x] Publish final architecture, game-creation guide, migration notes and release
  acceptance report.
- [x] Run full catalog, governance, core, browser, standalone and golden-game gates.
- [x] Check the completion rules only after all three phases pass.

# Phase 4 — creator experience and agent authoring simplification

Goal: a first-time creator can understand, create, edit, test and build an Axiom
game without seeing engine internals, while agents can perform the same work
through a small task-oriented command layer backed by the detailed validated
catalog.

## 1. Repair the critical creator journey

- [x] Fix **New Project** failing with `Cannot access 'dataAuthoringUi' before
  initialization`, including the rollback failure.
- [x] Add a browser regression test that starts at Home and completes New Project.
- [x] Verify Open Project reaches an editable project and preserves all four domain
  documents and stable IDs.
- [x] Verify Save, close, reopen, Play, Stop and Build from the visible creator UI.
- [x] Make every lifecycle failure recoverable and explain it without implementation
  names or stack details.
- [x] Keep the last valid project active if creation, opening or synchronization
  fails.

## 2. Establish a real two-surface product boundary

- [x] Define **Creator Mode** as the default and **Agent/Developer Tools** as an
  explicit separate surface.
- [x] Inventory every current control and assign it to Creator, contextual Advanced,
  Agent/Developer Tools, or archive/removal.
- [x] Remove hashes, generations, ownership details, runtime record formats,
  performance counters and governance terminology from Creator Mode.
- [x] Move raw JSON, graph-source text, diagnostics, workers, network inspection and
  validation evidence into Agent/Developer Tools.
- [x] Ensure moving a control does not create a second command path; creator and
  agent actions must still share the validated command and receipt.
- [x] Persist the chosen developer visibility per user, never as authored game data.

## 3. Rebuild the application shell

- [x] Make Home, Project Editor and Play three genuinely isolated screens.
- [x] Apply `hidden`/`inert` or equivalent lifecycle ownership so inactive screens
  are absent from keyboard navigation and the accessibility tree.
- [x] Add one consistent project toolbar: project name, save state, Undo, Redo,
  Save, Play/Stop and Build.
- [x] Remove duplicate New/Open/Save/Play controls from subordinate panels.
- [x] Keep exactly four primary workspaces: Game, Scene, Assets and Data.
- [x] Make workspace navigation visibly and semantically switch the active editor;
  only the active workspace may expose interactive controls.
- [x] Use a consistent three-region editor shell: resource browser, main editor or
  viewport, contextual inspector.
- [x] Make Problems appear prominently only when action is required; keep Tasks and
  History available without occupying the default workspace.
- [x] Preserve useful focus across workspace changes and support complete keyboard
  operation.
- [x] Provide responsive desktop, tablet and 320-pixel layouts without stacking the
  entire application into one continuous page.

## 4. Create a guided project experience

- [x] Replace the landing-page technology claims with clear actions: New Project,
  Open Project and Play a Sample.
- [x] Build a short New Project flow: template, project name, location/target and
  Create.
- [x] Give every template a plain-language purpose, preview, included features and
  estimated complexity.
- [x] After creation, open a project Overview rather than a raw settings form.
- [x] Show Continue Editing, Play, recent Scenes, Assets needing attention, open
  Problems and last successful Build.
- [x] Add a dismissible first-game checklist driven by actual project state.
- [x] Use helpful empty states with one primary next action instead of displaying
  every possible editor.
- [x] Confirm destructive actions with affected resources and plain-language undo or
  recovery behavior.

## 5. Simplify the Game workspace

- [x] Default to an Overview containing game name, start Scene, players, objectives,
  input summary, HUD/audio summary and readiness.
- [x] Replace pipe-delimited multiline fields with structured list editors and
  Add/Edit/Remove actions.
- [x] Provide focused pages for Rules, Input, Objectives, UI, Audio and Flow.
- [x] Show AI, multiplayer, replay and cinematics only when the creator enables or
  adds those systems.
- [x] Replace raw event/runtime rows with sentence-like trigger editing and typed
  pickers.
- [x] Keep raw graph, runtime and JSON debugging exclusively in Developer Tools.
- [x] Validate locally as fields change and summarize readiness without requiring a
  separate validation vocabulary.

## 6. Simplify the Scene workspace

- [x] Make the viewport the dominant Scene surface.
- [x] Keep Scene/entity hierarchy on the left and selection-specific properties on
  the right.
- [x] Show only components attached to the current selection, with **Add Component**
  for additional behavior.
- [x] Provide creator-friendly inspectors for Transform, Model, Camera, Light,
  Collider, Audio, Navigation and VFX.
- [x] Support drag/drop or explicit Place in Scene from the Asset Library.
- [x] Provide clear Edit/Play state, with Play changes reviewed only when changes
  actually exist.
- [x] Keep renderer, physics and navigation diagnostics behind per-tool Advanced or
  Developer views.

## 7. Simplify the Asset workspace

- [x] Default to a visual Asset Library with Import, search, type filter, collection
  and sort.
- [x] Keep Asset ID visible and copyable on cards/details without making it the
  primary title.
- [x] Show only useful Asset detail tabs for the selected Asset type; do not display
  empty Rig, Audio, VFX or Physics editors for unrelated Assets.
- [x] Make Overview answer: what it is, preview, source, validation state, usages and
  primary actions.
- [x] Make Import a guided review flow with progress, problems and an explicit final
  result.
- [x] Make Reimport preserve Asset ID and preview affected Scenes/Prefabs.
- [x] Make Place in Scene a primary action for placeable Assets.
- [x] Group source rights, recipes, platform variants and dependency repair under
  contextual Advanced sections.
- [x] Keep Blender round-trip understandable as Edit in Blender → Review Result →
  Apply, with honest fallback actions when unavailable.

## 8. Simplify the Data workspace

- [x] Default to schema/table selection and a familiar table or record editor.
- [x] Use friendly field editors and typed resource pickers instead of raw IDs when
  choosing references.
- [x] Keep Data ID visible and copyable in the resource header and record details.
- [x] Separate schema design, records, localization and save profiles into focused
  views.
- [x] Keep migrations, large-table diagnostics, runtime telemetry and raw import
  reports in contextual Advanced or Developer Tools.
- [x] Make Runtime Watch visibly read-only and available only while Play is active.

## 9. Build the compact agent authoring layer

- [x] Define a versioned high-level command facade organized by Project, Game,
  Scene, Asset and Data.
- [x] Provide task commands for project inspect/create/open/save/play/build; game
  configure; Scene create/edit/place; Asset import/inspect/reimport; and Data
  schema/table/record operations.
- [x] Make each command expose availability, required stable IDs, preview when
  meaningful, validation, undo policy and a stable receipt.
- [x] Make high-level commands compose approved functions internally and prevent
  agents from needing to browse 1,981 low-level entries for ordinary authoring.
- [x] Add intent and synonym search that returns a small ranked set of high-level
  commands before low-level functions.
- [x] Add `project.summary` and `project.nextActions` so agents can orient without
  scraping the creator UI.
- [x] Add `resource.find`, `resource.inspect`, `reference.findUsages` and copyable
  typed-ID results across all domains.
- [x] Add a bounded capability-gap response that explains the missing behavior,
  usable fallback and request path without blocking unrelated work.
- [x] Keep capability research, experimentation, approval and publication in the
  detailed backend workflow.
- [x] Update `AGENTS.md` and the game-creation guide to lead with high-level commands
  and send engine contributors—not ordinary game-building agents—to the full
  validated catalog.

## 10. Language and visual-system cleanup

- [x] Create a creator-language glossary and ban internal governance terms from
  default UI copy.
- [x] Use names as primary labels and typed IDs as secondary copyable identity.
- [x] Establish a restrained hierarchy for page title, resource title, sections,
  fields, help and status.
- [x] Limit each view to one primary action and a small number of relevant secondary
  actions.
- [x] Standardize loading, empty, saved, changed, warning, error and success states.
- [x] Replace persistent instructional paragraphs with concise labels, examples,
  tooltips and learn-more help.
- [x] Ensure advanced controls are discoverable without overwhelming first-time
  creators.

## 11. Creator and agent acceptance testing

- [x] Add browser journeys for New Project, Open Project, edit each domain, Play,
  Stop, Save, reopen and Build.
- [x] Add an existing-game editing journey: rename a Game, modify a Scene, reimport
  an Asset, edit Data, verify references, save and reopen.
- [x] Test first-use comprehension with no documentation: users can identify the
  next action and distinguish Game, Scene, Asset and Data.
- [x] Verify inactive screens and collapsed Advanced sections contain no focusable or
  accessibility-tree controls.
- [x] Verify screen-reader landmarks, focus order, reflow, contrast, reduced motion,
  captions, remapping, pseudo-locales and RTL in the simplified shell.
- [x] Run the same representative game edits through creator UI and agent commands
  and compare command IDs, affected documents and receipts.
- [x] Have an agent create and revise a small game using only the high-level facade;
  record every forced low-level escape as facade backlog.
- [x] Verify existing `.axiom2` projects and Summit Rush remain editable and build to
  standalone output.
- [x] Measure time and interaction count for create, place Asset, add objective,
  Play, save/reopen and Build; establish and meet usability budgets.
- [x] Run catalog, governance, core, browser, standalone and golden-game gates after
  the UX rewrite.

## Phase 4 acceptance

- [x] New Project succeeds from a fresh browser session with no console error or
  exposed inactive editor controls.
- [x] A first-time creator can build the reference loop without opening Developer
  Tools or editing raw JSON/IDs.
- [x] An existing Axiom game can be opened and meaningfully edited without source
  code or engine terminology.
- [x] Default Creator Mode never shows hashes, internal generations, memory budgets,
  raw runtime rows or governance machinery.
- [x] Asset ID and other stable typed IDs remain consistently visible, copyable and
  accepted by agent commands.
- [x] An agent can create, inspect, edit, Play and Build a game through the compact
  facade, using the full catalog only for capability development.
- [x] Creator and agent operations share validated commands and equivalent receipts.
- [x] All Phase 4 browser journeys, accessibility checks, project round trips and
  standalone builds pass on the exact release commit.

# Phase 5 — Blender integration and agent skills

Phase 5 turns the prototype Blender workbench into a general Asset-domain DCC gateway. Blender is optional and untrusted; Axiom owns identity, review, publication and recovery.

## 1. Agent skills and workflow

- [x] Add a Blender content-authoring skill covering model, material, rig, animation, scene assembly, collision, LOD and bake modes.
- [x] Add a separate bridge-development skill for validated engine capability work.
- [x] Document connected, offline handoff and honest no-Blender workflows.
- [x] Expose Blender preflight, send, inspect, review, publish, reject and fallback tasks through the compact agent facade.
- [x] Forward-test both skills on representative model, character and scene requests and record forced low-level escapes.
- [x] Add one governed `asset.blender.author` command accepting an existing Asset ID/generation, operation, recipe, limits and intent.
- [x] Diagnose rig, skin and animation readiness before Blender launch and offer a separate reviewed rigging derivative.
- [x] Convert Blender tracebacks, missing completion markers and exporter warnings into structured Axiom Problems even when Blender exits successfully.
- [x] Provide first-class deterministic offline task packages and a one-command result verifier.
- [x] Automatically render review frames, clean-reimport the result, run Axiom validation and capture evidence.

## 2. Discovery and compatibility

- [x] Replace open-ended `Blender >= 4.3` acceptance with tested exact major/minor lanes.
- [x] Add read-only configured/standard-install discovery without recursive executable search.
- [x] Probe full Blender version, build hash, platform and Python version.
- [x] Negotiate protocol, extension digest/version, supported operations and byte ceilings before task issue.
- [x] Show Available, Degraded, Untested and Blocked states with useful fallbacks.

## 3. Blender Extension

- [x] Replace the legacy single-file add-on boundary with one self-contained Blender Extension package.
- [x] Match code, manifest and packaged versions; declare explicit file permission and no unnecessary network permission.
- [x] Preserve Asset, node, mesh, material-slot, rig, bone, clip, morph, socket, collision, LOD and derived-product IDs.
- [x] Validate identity, units, axes, transforms, bounds, dependencies, rigs, animation, textures and budgets inside Blender.
- [x] Build and install-test the extension reproducibly on every supported lane.

## 4. Task, worker and result boundary

- [x] Define versioned authenticated task/result packages with one-use nonce, expiry, Asset generation/digest and exact recipe.
- [x] Use private per-job directories, bounded child processes and output containment; keep secrets out of Projects, logs and command lines.
- [x] Add a durable queue with leases, cancellation, timeouts, restart recovery and reviewed retry.
- [x] Verify every returned digest and parse the actual GLB before exposing a candidate.
- [x] Quarantine invalid, partial, stale, replayed or ambiguous results without changing the published Asset.

## 5. Review and publication

- [x] Produce stable-ID semantic diffs for model, material, rig, animation, collision, LOD and bake products.
- [x] Add portable validated lightning and energy-projectile VFX recipes with explicit runtime-lighting and particle boundaries.
- [x] Export explicit clip ranges, semantic roles, loop/root-motion policy and events alongside GLB output; animated bounds remain part of candidate validation.
- [x] Report affected Assets, Prefabs, Scenes, Game/Data links, Play/Build readiness and standalone reachability.
- [x] Add side-by-side preview, Problems, performance deltas and explicit Publish/Reject.
- [x] Publish only through the ordinary Asset/Project transaction; keep Place in Scene separate.
- [x] Preserve exact prior state through cancellation, rejection, publication failure and recovery.

## 6. Creator UI and accessibility

- [x] Replace pool-specific Blender UI with an Asset-focused status, task history and staged-review surface; retain the pool only as a collapsed reference demo.
- [x] Provide Edit in Blender → Review Result → Publish as the primary creator journey.
- [x] Keep stable Asset/subresource IDs visible and copyable while hiding protocol and digest detail by default.
- [x] Provide keyboard, screen-reader, high-contrast, reduced-motion, RTL, narrow-layout and 200%-zoom equivalents for visual tools.
- [x] Keep unrelated Asset editing usable during long Blender jobs.

## 7. Acceptance

- [x] Test real background and interactive runs on every supported Blender lane.
- [x] Cover rename/reorder identity and model, material, rig/skin/animation, prefab, collision, LOD and bake corpora.
- [x] Inject disconnect, crash, timeout, partial output, stale generation, replay, restart and publication failures.
- [x] Prove creator and agent paths produce equivalent commands, candidates, diffs and receipts.
- [x] Verify Project Save/Open, Play isolation and reproducible standalone output contain only reviewed published Assets.
- [x] Run catalog, governance, core, Blender matrix, browser and standalone gates on the Phase 5 release commit.

## 8. Independent remake findings (Ryu intro, 2026-08-26)

- [x] Remake the scene after the first workflow improvements and keep both rig and animation products quarantined.
- [x] Record before/after ease scores, forced low-level escapes, objective inventories and prioritized feedback.
- [x] Make the Extension execute `AXBLENDTASK2` and emit authenticated `AXBLENDRESULT2` rather than requiring task-local Python.
- [x] Count unweighted vertices only on armature-bound meshes and validate normalized nonzero weights; joint indices, inverse binds and animated bounds remain candidate checks.
- [x] Reject unsupported required glTF extensions before export and keep Blender preview lights separate from runtime-light products.
- [x] Investigate the extra unskinned mesh created when the rig derivative is reimported.
- [x] Bind Extension source identity to the governed task and never infer it from the `.blend` filename.
- [x] Turn triangle, texture, key, joint, byte and render-time budgets into actionable Problems.
- [x] Bind exported animation channels/actions to their clip contracts in candidate review.
- [x] Add reviewed articulated rig templates and label one-bone products as presentation-only.
- [x] Let a loose GLB enter the ordinary Asset transaction and receive a legitimate Asset ID before Blender authoring.
- [x] Repeat the remake on installed Blender 4.5 and 5.2 lanes before claiming supported-lane completion.
