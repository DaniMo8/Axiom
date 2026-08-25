# Axiom rewrite TODO

This is the active delivery plan. Work in phase order.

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

- [ ] Complete native Project v2 closure and schema-owned reference enumeration.
- [ ] Add cross-domain prepare/commit/reconcile with exhaustive failpoints.
- [ ] Prove autosave, checkpoint, crash recovery and two-window conflict behavior.
- [ ] Retire v1 writers only after golden migration parity.
- [ ] Add destructive-change impact reports and atomic repair transactions.
- [ ] Prove runtime/editor/generated/cache authority separation.

## 2. Capability and evidence v3

- [ ] Finish prospective TS/JS structural and directive digest tooling.
- [ ] Add public API, resolved dependency and focused test-set digests.
- [ ] Bind exact compiler configuration, TypeScript package bytes and Git provenance.
- [ ] Keep raw SHA-256 mandatory for binaries, builds, manifests, locks and receipts.
- [ ] Add append-only formatter-equivalence receipts for future v3 baselines.
- [ ] Revalidate the 2026-08-24 formatter incident as semantic patch releases; never
  claim unavailable historical semantic equality.
- [ ] Harden authenticated reviewer identity, role separation and one-use receipts.
- [ ] Harden release-set planning, publication journal and restart recovery.
- [ ] Migrate legacy approved exports into explicit four-domain manifests/facades.
- [ ] Reject deep imports, stale evidence, dependency cycles and partial publication.

## 3. Validation depth

- [ ] Add complete hostile accessor/proxy, aliasing, path and mutation corpus.
- [ ] Add deterministic Windows/macOS/Linux build evidence.
- [ ] Add performance budgets only after representative calibration.
- [ ] Measure peak memory, cancellation and long-session resource conservation.
- [ ] Run large entity, Asset, Data, graph and dependency corpora.
- [ ] Verify browser, offline, WebGL loss, audio denial and storage failure recovery.
- [ ] Verify keyboard, screen reader, reflow, contrast, reduced motion, captions,
  remapping, RTL and localization expansion across every creator workflow.
- [ ] Add security, dependency-license and provenance review for distributed output.

## 4. Release cleanup

- [ ] Replace remaining World-era terminology and compatibility routes.
- [ ] Archive superseded experiments, demos, generated residue and research with
  verified recovery manifests.
- [ ] Remove migration adapters only after their final supported source is retired.
- [ ] Prove zero unclassified production imports, selectors, routes and documents.
- [ ] Publish final architecture, game-creation guide, migration notes and release
  acceptance report.
- [ ] Run full catalog, governance, core, browser, standalone and golden-game gates.
- [ ] Check the completion rules only after all three phases pass.
