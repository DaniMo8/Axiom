# R5 Scene workspace programmer audit

Date: 2026-08-24  
Status: recovery-safe architecture and implementation design; not approval or publication evidence

## Recommendation

Build one **Scene workspace host** over the existing approved Scene/World authorities. Do not
create a second hierarchy, component store, viewport engine, terrain engine, navigation runtime,
physics runtime, prefab store, or undo stack. The current product already has strong point
capabilities; its rewrite gap is a coherent, stable-ID, revision-fenced composition that exposes
the same queries, previews, commands, receipts and Problems to creators and agents.

The first production vertical slice should be:

> choose Scene → query active hierarchy → select stable Entity/component → inspect → preview and
> apply one transform or component edit → receive one World-session receipt → persist Scene v2 →
> run an isolated Play fork → discard or explicitly review/apply → reopen with the same typed IDs.

Only after that slice is complete should the specialized Lighting, Cameras, Physics Debug,
Navigation, Terrain, Environment, Generators and Streaming documents move under the host. This
sequence tests the authority boundary before adding presentation breadth.

## Current-state audit

### Durable authority and identity

- `src/world/world-scene-document.ts` supplies the canonical v1 Scene document validation and
  encoding. `src/world/world-scene-session.ts` owns candidate-first mutation, bounded inverse
  history, monotonic revisions, undo/redo, entity creation/rename/reparent/delete, component
  assembly and multi-selection edits.
- AX-WLD-062–067 add `WorldSceneAuthorityV2`, a complete component-instance identity ledger,
  deterministic v1 migration, typed component lookup and Scene/Entity/component resources for
  Project reference closure. This is the correct durable identity model.
- The live session still consumes the v1 document rather than the v2 authority. Consequently,
  stable component IDs exist for persistence/closure but are not yet carried by every mutation,
  Inspector selection or receipt. R5 must adapt the existing session; it must not fork a parallel
  v2 store.
- AX-PRJ-179 and AX-PRJ-182 prove the intended domain-neutral Project query/command boundary for
  hierarchy and rename. These are useful canaries, not complete Scene workspace coverage.

### Scene list and hierarchy

- AX-APP-202–204 and AX-PRJ-067/068 already provide stable-ID multi-Scene create, rename,
  duplicate, reorder, delete and start-Scene controls with journaled Project edits.
- AX-WLD-019 provides bounded deterministic hierarchy windows with expansion and name, layer and
  collection filtering. AX-WLD-020 provides schema-derived multi-selection Inspector summaries,
  mixed values and lock state. AX-APP-155–157 bind these to the current Outliner/Inspector.
- The current UI splits the Scene list from active hierarchy and exposes a four-document legacy
  `WorldWorkspaceDocument = "scene" | "settings" | "terrain" | "generators"`. It lacks the final
  Scene browser information architecture, unified typed selection, component-ID header, complete
  type/state/problem filters, and domain-neutral route lifecycle.
- AX-APP-360/361 persist a scene-keyed selection hint. This must remain an editor-only reopen hint;
  it cannot become authored truth and must resolve against current stable IDs on Open.

### Viewport and transform authoring

- The renderer, picking, camera projection/orbit, selection binding, transform preview/commit,
  constant-screen gizmo and world-point projection are approved and tested. AX-WLD-045–049 and
  AX-WLD-057 cover multi-entity translate/align/distribute/rotate/scale with hierarchy-aware
  transforms and one history entry.
- The old imported-node editor still owns source-node selection and transform history in parallel
  with durable Scene Entity selection. It is a migration adapter only. The final viewport must
  target Scene Entity/component IDs; imported Model Node IDs stay Asset-owned and map to an exact
  placed instance explicitly, never by glTF node index or name.
- Missing composition includes a single Scene viewport state projection for tool, transform space,
  pivot, snap, shading, camera, overlays, framing, isolate/fullscreen and paint modes. View state is
  editor-only. Consequential edits are validated Scene commands.

### Placement, prefabs and overrides

- AX-AST-143 plus AX-WLD-031/035/036 provide an approved model/prefab typed placement vertical
  slice with stable Asset ID, preview, one-command Scene commit, replay/stale protection and durable
  outcome lookup. AX-APP-234/239 expose current prefab placement UI.
- AX-WLD-040, AX-WLD-050/051 and AX-WLD-055/056 cover prefab position overrides, prefab creation,
  override summaries, propagation and unpacking.
- AX-WLD-068 defines typed Audio/VFX emitter placement. Runtime materialization and packaging are
  still incomplete, so Scene must show an honest adapter/product blocker instead of pretending a
  placed definition is playable.
- A placement registry is missing for all supported Asset kinds. It should be a small validated
  dispatch contract keyed by Asset kind and placement capability ID, not a universal coercion to
  prefab. Every adapter returns a ghost preview, exact target Scene/revision, affected typed IDs,
  warnings, commit token and final receipt. Keyboard **Place in Active Scene** uses the same port as
  drag/drop.

### Specialized Scene capabilities

| Area | Approved foundations | Integration gap |
|---|---|---|
| Cameras | orbit/pan/projection, authored camera rigs, shot authority and camera UI commands | one Scene camera document keyed by Scene Entity/component ID; Game activation/follow/blend remains separate |
| Lighting | photometric light set, bounded renderer binding, Scene light UI, Project Save/Open | light records must become Scene Entity/component truth; quality projection may degrade runtime output but never authored values |
| Environment | authored profile UI and Project commit | bind profile to active Scene and expose fog/sky/weather-derived state without giving Scene ownership of Game time/weather policy |
| Terrain | document authority, commands, encode/decode, brush session/history, procedural graph and runtime integration | exact Scene component/product reference, shared Scene history/receipt indexing, dirty-product Problems and standalone closure |
| Navigation | grid/cost/link authoring, runtime mesh/query, debug viewport and Play owner | durable walkable intent and baker/publisher are not approved; NAVINT01 remains experimental and cannot be treated as production |
| Physics | bodies, colliders, joints, trigger and Scene binding/runtime diagnostics | component editors and four-owner references need round-trip; Physics Debug is read-only runtime projection, not authored solver policy |
| Generators | indoor recipes/plans/blockout/prefab publication and terrain procedural tools | one job/preview/apply lifecycle with stable generated Entity/product provenance and explicit regeneration receipts |
| Streaming | partition, layers, portals, reference classification, scene dependencies/residency runtime | consolidate authored partition/streaming settings, preview budget and runtime window without storing active cells as authoring |

### Runtime, Problems and performance

- AX-WLD-025/026/043 compile and replace dense runtime projections candidate-first. SceneEngine
  frame preparation/submission has allocation and performance evidence. Multi-Scene runtime
  activation and Scene streaming have acquire-before-publish rollback.
- Existing runtime diagnostics are fragmented. Physics Debug borrows a simulation; navigation,
  light budgets, partition cells and renderer statistics each expose separate projections. The
  Scene workspace needs a single bounded debug-overlay registry. Debug owners remain runtime or
  editor derivatives and never enter authored documents.
- The approved Problems store currently replaces one whole list. Until producer-scoped aggregation
  from R3 exists, each Scene feature must preserve other producers or use an explicit compatibility
  merger. A specialized editor may not clear unrelated Problems.
- Current tests cover many point contracts, including a 10,000-root bounded hierarchy query,
  100,000-entity compilation, renderer allocation tripwires and Scene light budgets. There is no
  end-to-end Scene-host performance envelope across list, hierarchy, selection, Inspector,
  viewport and Problems.

## Authoritative ownership decisions

| Concern | Primary authored owner | References/derivatives | Rule |
|---|---|---|---|
| Scene list, active Scene, Entity hierarchy, layers and collections | Scene, coordinated by Project | Game references start/route Scene IDs | Project changes the Scene map transactionally; Scene owns entity content |
| Entity transform and component instances | Scene | runtime ECS/renderer/physics are projections | all edits use stable Entity/component IDs and World-session history |
| Reusable model, material, texture, audio, VFX, prefab, collider, rig, clip, nav/bake bytes | Asset | Scene stores typed Asset ID plus instance overrides | never duplicate source bytes or reusable definitions into Scene |
| Camera placement/projection/clipping | Scene | Game owns activation, follow, shake, blend and cinematics policy | Scene camera is a stable component target; runtime selection is Game behavior |
| Lights, fog, probes and environment placement | Scene | Asset owns HDRI/cookies/LUTs/bakes; Game owns time/weather/quality policy | runtime quality may change projection only, never authoring |
| Rigid body/collider/joint/trigger instance | Scene | Asset owns shapes/materials; Game owns gravity, layers, solver and response policy; Data may tune tables | Physics Debug cannot mutate policy or persist runtime handles |
| Walkable surfaces, modifiers, obstacles, links and bounds | Scene | Asset owns immutable derived nav product; Data owns area costs; Game owns agent profiles and requests | automated route choice/follow/replan/avoidance is Game/AI, never Scene |
| Terrain placement and authored terrain document reference | Scene + Asset product | Scene owns bounds/instance; Asset owns derived meshes/textures; Data may own biome tables | dirty derivations are explicit and Build/Play gated |
| Prefab instance, sparse override and unpack state | Scene | Asset owns template and variants | propagation is reviewed; rename/reimport preserves Asset and Entity IDs |
| Particle/VFX emitter placement | Scene | Asset owns effect graph/products; Game owns trigger, authority/cosmetic and accessibility policy | cosmetic VFX can consume authoritative event receipts but cannot emit gameplay/physics authority |
| Runtime preview, active partition cells, nav paths, contacts and renderer statistics | Runtime/editor derivative | may point at Scene IDs | disposable, bounded and absent from Save/standalone authoring |

## Consolidated Scene workspace contract

### 1. Context browser

Use one virtualized browser with two vertically resizable regions:

1. **Scenes**: name, full Scene ID on demand, start marker, active marker, dirty/valid state,
   readiness count and create/rename/duplicate/reorder/delete commands.
2. **Active Scene**: searchable hierarchy with expansion and multi-selection. Filter chips cover
   layer, collection, Entity/component type, enabled/visible/locked state, prefab/override state
   and producer-scoped Problems.

The query snapshot includes Project ID/revision, Scene ID/revision, filter digest, expansion IDs,
window cursor, total count, ordered stable Entity IDs and row summaries. It does not expose the
session, DOM nodes or mutable arrays. The Scene list and hierarchy acknowledge separate revisions;
switching Scene cannot accidentally apply an old hierarchy command.

The Add menu and context menu are views over the command catalog. Add Empty, Child, Asset,
Prefab, Camera, Light, Audio, VFX, Trigger, Navigation intent and Generator preview are distinct
commands with honest availability. Shortcuts resolve the same descriptors. Do not maintain a
second hard-coded command inventory.

### 2. Stable selection and resource header

Selection members are typed resources: Scene, Entity or component instance. The selection
snapshot carries Project/Scene revisions, ordered IDs, anchor ID, primary ID, source surface and
generation. Hierarchy, viewport, Inspector, Problems Locate, references and specialized documents
publish through one loop-safe selection service.

The shared header shows human name, resource kind, full stable ID, **Copy ID**, validation state,
Scene breadcrumb, prefab/Asset source, Find Usages, Locate and latest receipt. Names, hierarchy
order, reimport and runtime recompilation cannot alter identity. Component cards use the v2
component ID, not `(entityId, kind)` as presentation identity; that tuple is only a validated lookup
locator while component multiplicity rules remain schema-defined.

### 3. Viewport

The viewport controller consumes immutable Scene/runtime/selection projections and emits either
editor-only view actions or validated command previews:

- Select, Move, Rotate and Scale; local/world; individual/median pivot; translation/rotation/scale
  snap with temporary modifier override.
- Perspective and authored camera views, shading and lighting modes, grid, bounds, colliders,
  joints, triggers, nav intent/product, paths, light budgets, partition cells, streaming residency,
  overdraw/performance and Problems overlays.
- Frame selection/all, focus camera, isolate, hide/show, lock, safe frame and fullscreen.
- Terrain/nav paint and volume/path capture modes with visible mode ownership and Escape cancel.

Drag/drop never commits on pointer-up without a validated placement preview. The ghost shows
bounds, surface/vertex/grid snap, orientation, parent, target Scene and blockers. Commit creates
one undoable transaction; Escape, route switch, Scene revision drift and operation cancellation
discard it. Keyboard placement reaches identical preview/apply bytes.

### 4. Inspector

The Inspector queries schema metadata and current stable selection. It renders Transform first,
then reusable ordered component cards. Search filters cards and fields but does not change the
selection. Multi-selection shows common components, mixed values and applicability counts.

Each consequential action—field edit, reset, add/remove, copy/paste, enable/visibility/lock,
prefab apply/revert/unpack—has a non-mutating preview with exact typed targets, current revisions,
validation findings, reference impacts and disabled reason. Apply revalidates the preview and
returns one receipt. Clipboard payloads are canonical schema/version-bearing data with no runtime
handles; paste previews migration, missing references and partial applicability before mutation.

Unknown components remain losslessly preserved and visible as unsupported, never silently
dropped. Advanced displays source values, derived/runtime values and override provenance without
making the UI depend on raw JSON.

### 5. Specialized documents

Scene document tabs are **Scene**, **Lighting**, **Cameras**, **Physics Debug**, **Navigation**,
**Terrain**, **Environment**, **Generators** and **Streaming**. Tabs are routes over the active
Scene, not new authorities. All share header, selection, command, history, Problems and receipt
services.

- Lighting edits light Entity/components and environment bindings, displays budget/degradation
  separately, and locates bake Assets.
- Cameras edits camera Entity/components, safe frames and previews. Game behavior/cinematic
  activation is linked, not edited as Scene truth.
- Physics Debug is visibly read-only during Play. Authoring component edits return to Scene;
  global gravity/solver/layers deep-link to Game Physics Rules.
- Navigation edits walkable intent and displays product staleness. **Test Path** is a disposable
  query using a selected Game agent profile and Data costs. It does not author automated pathing.
- Terrain owns the placed terrain/document workflow and explicit regeneration jobs; derived
  products are Asset references.
- Environment edits Scene atmosphere/sky/fog bindings and previews selected Game quality/time
  policies without absorbing them.
- Generators use Preview → Review stable IDs/provenance → Apply transaction. Regeneration never
  silently replaces hand-edited entities.
- Streaming edits partition, layers, portals and residency budgets; active cells and loader state
  are debug projections only.

### 6. Runtime preview, history and Problems

**Preview Scene** is an isolated runtime fork bound to exact Project, Scene, Asset/Data revisions
and capability locks. The header always states Authoring or Play. Runtime selection can map to
stable authored IDs but cannot publish authored commands. Stop discards by default. Review shows
stable-ID changes and explicit selectable apply operations; applying creates new authored receipts
against current revisions and never imports runtime history.

History is the World session lane plus Project transaction receipts for Scene-map/cross-domain
edits. Undo/Redo preview the affected IDs and current applicability. Placement and multi-selection
edits create one entry. Specialized editors must not maintain hidden parallel undo stacks; terrain
stroke history may remain a child owner only while its publication is reconciled into the Scene
receipt index.

Every producer publishes a bounded immutable Problems snapshot identified by producer and
generation. Problems include stable resource/property target, severity/code, plain-language
message, Locate, optional validated Fix preview, docs route and related receipt/product. Missing
Assets/Data, stale nav/terrain/bake products, unsupported placement adapters, invalid references,
budget excess and runtime-only failures remain distinguishable.

## Reuse versus missing validated functions

### Reuse directly or behind thin adapters

- AX-WLD-005–020, 021–031, 035–057 and 062–067 for Scene authority, queries, mutations,
  identity, history, prefabs and runtime projection.
- AX-PRJ-053, 066–068, 079, 083/084, 093/094, 179, 182, 188 and Project-v2 coordination for
  persistence, Scene map, environment/lights, dependencies and reference repair.
- AX-APP-202–205, 234/239, 360/361, 373, 400/401, 405–407, 413–415, 438/439 and 456/457 for
  existing visible/callable Scene operations.
- Existing approved renderer, viewport picking/gizmo, terrain, navigation grid, physics binding,
  light, partition/streaming, generator and isolated Play functions through their public facades.
- AX-AST-143 and AX-WLD-068 only for the exact placement kinds/contracts they declare.

### Discover, compose, then request only if genuinely missing

1. A v2-aware Scene document session adapter that carries stable component IDs through every
   query, preview, mutation, receipt and inverse without duplicating the v1 store.
2. A bounded consolidated Scene workspace projection joining Scene list, active hierarchy,
   selection, resource header, active document, history preview, Problems summary and viewport
   mode. It owns presentation data only.
3. A shared typed Scene command preview/apply adapter covering current World-session operations
   with UI/agent byte parity and receipt lookup.
4. A typed Asset-placement adapter registry and missing component-specific adapters. One request
   per materially different ownership/runtime contract; no generic unsafe placer.
5. A schema-versioned component clipboard preview/apply contract if approved composition cannot
   provide cross-selection copy/paste safely.
6. The NAVINT01 walkable-intent plan only after its benchmark, round-trip, staleness, Play,
   standalone and independent-review evidence; then separately request the baker/publisher.
7. A producer-scoped Problems aggregator and domain-neutral selection/route/history services from
   R3. Reuse those shared contracts rather than creating Scene-local substitutes.
8. Runtime materializers/packagers for placed Audio/VFX and any other definition whose placement
   currently cannot produce a playable standalone product.

Do not request one “Scene editor” capability. Each missing boundary has different authority,
performance, failure, fallback and approval evidence.

## Implementation sequence

### R5.0 — characterize and map

1. Pin every reachable legacy World/Scene control to an approved contract or explicit gap.
2. Add acceptance fixtures for Scene switch, hierarchy selection, transform, component edit,
   placement, prefab override, Undo/Redo, Save/Open, Play/discard/review and Problems Locate.
3. Record legacy imported-node selection mappings and reject ambiguous mappings.

### R5.1 — authority adapter

1. Introduce one v2 Scene session composition around the existing `WorldSceneSession` and complete
   component ledger; no duplicate document bytes.
2. Add immutable Scene list/hierarchy/selection/Inspector query snapshots and command receipts.
3. Make Project persistence checkpoint exact v2 authority and verify component-ID continuity on
   Save/Open, undo/redo, duplication, component reset/remove/add and migration.

### R5.2 — headless host

1. Implement the DOM-free Scene host adapter to R3 coordinator ports.
2. Prove UI and agent callers produce identical previews and receipts.
3. Add stable selection reconciliation, route/document state, active history, receipt lookup and
   producer-scoped Problems integration.

### R5.3 — core creator surface

1. Mount the consolidated Scene browser, viewport, resource header and Inspector under scoped
   roots with symmetric teardown.
2. Replace hard-coded command inventory with catalog-backed Add/context/shortcut descriptors.
3. Wire transforms and component assembly/editing first; retain legacy panels behind compatibility
   routes until parity passes.

### R5.4 — placement and prefab workflow

1. Register model/prefab placement through AX-AST-143 and existing Scene commands.
2. Add Audio/VFX only with honest runtime readiness; implement additional adapters through the
   capability lifecycle when required.
3. Complete keyboard placement, ghost preview, cancellation, stale/replay, rollback, outcome
   lookup, override review and reference repair.

### R5.5 — specialized documents

Migrate Lighting, Cameras, Physics Debug, Terrain, Environment, Generators and Streaming one at a
time. For Navigation, keep the current grid tools as fallback and do not represent NAVINT01 as
approved. Each route needs round-trip, Play, standalone, accessibility, performance and teardown
evidence before its old panel is removed.

### R5.6 — runtime comparison and retirement

1. Bind isolated Scene preview to exact revisions and locks; add authored/runtime comparison and
   reviewed apply.
2. Run the complete route-capability and old-project migration corpus.
3. Retire imported-node and legacy World shell only when zero live command, selector, style,
   test, documentation or evidence dependency remains; archive with hashes and restore manifest.

## Required verification

### Contract and identity

- Scene v2 Save/Open/checkpoint/undo/redo preserves every Scene, Entity and component stable ID.
- Rename, reparent, reorder, duplicate, prefab propagation, reimport and runtime recompilation do
  not change existing identities; explicit duplication produces a complete new-ID receipt.
- Reject stale Scene/Project/Asset/Data revisions, foreign owners, duplicate IDs, ambiguous legacy
  mappings, accessors/Proxies and malformed component clipboard payloads without partial mutation.
- UI and agent preview/apply receipts are byte-identical for every exposed mutation.

### Workflow and failure

- Scene list and hierarchy revision drift cannot cross-apply; failed activation retains prior Scene.
- Hierarchy, viewport, Inspector, Problems and Locate converge on one selection generation.
- Placement cancel/stale/replay/unsupported adapter/rollback and cross-domain reference failures
  preserve all authorities and expose plain-language Problems.
- Undo/Redo target the active authored history, produce receipts and never affect disposable Play
  history. Approval/adoption never automatically retries a failed placement or edit.
- Missing/stale nav, terrain, light-bake, Audio or VFX products block the exact affected preview,
  Play or Build path; there is no silent fallback to another product.

### Round-trip, Play and standalone

- Golden projects cover empty, dense hierarchy, multi-Scene, prefab overrides, terrain,
  navigation, lighting/environment, cameras, physics and Audio/VFX placement.
- Save/Open retains authored truth and permitted view hints only—never DOM state, runtime handles,
  active paths/contacts/cells, caches, ghosts or open operations.
- Play binds exact Project/Scene/Asset/Data revisions and capability locks, runs isolated, discards
  by default and applies only selected reviewed stable-ID changes as new receipts.
- Standalone closure includes required source/derived Assets, Data and capability pins but no
  editor shell, debug owner, imported-node adapter or authoring session.

### Accessibility and browser evidence

- Keyboard-only Scene switching, hierarchy traversal/multi-selection, Add, placement, transform,
  Inspector editing, component menus, document tabs, Problems Locate/Fix and Play review.
- Pointer/touch drag placement has a keyboard equivalent; paint modes have non-pointer numeric or
  volume/list alternatives; viewport tool state is announced without noisy live regions.
- Correct tree, tab, toolbar, dialog and status semantics; focus restoration after route switch,
  deletion, cancel, error and Play stop.
- 320 CSS px, 200–400% zoom, high contrast, reduced motion, RTL, long translations/IDs and screen
  reader acceptance. IDs remain selectable/copyable and never truncate the copied value.

### Performance budgets to establish before approval

- Query and render bounded windows, never the full hierarchy. Measure 1k/10k/100k Entities with
  deep, broad, filtered and problem-heavy corpora.
- Establish P95 budgets separately for hierarchy query, selection projection, Inspector summary,
  viewport pick-to-highlight, command preview, receipt publication and Scene switch first-useful
  paint. Do not hide an O(Project) scan inside a sub-millisecond UI action.
- Benchmark 1, 64 and 512-Entity component/transform edits and inverse history; measure allocation
  and rollback.
- Verify inactive specialized documents allocate no renderer/runtime owner and repeated
  mount/unmount/Open returns memory/listener counts to a bounded baseline.
- Keep existing renderer and 100,000-entity compiler budgets; add end-to-end Scene-host memory and
  input latency evidence rather than inferring it from point tests.
- Long bakes/builds are cancellable before publication, show progress and reconcile interruption;
  cancellation never publishes a partial derived Asset or stale authored product key.

## Stop conditions

- Catalog verification or governed publication remains stale: continue recovery-safe design/tests,
  but do not regenerate evidence, approve, publish or claim a candidate is available.
- A proposed host needs mutable implementation imports across Game/Scene/Asset/Data: stop and add
  a typed query/command adapter.
- A selection or reference relies on a name, glTF index, array position, DOM ID or runtime handle:
  stop migration.
- UI and agent commands differ, component IDs are lost, a preview mutates, Play writes authoring,
  or standalone requires editor state: do not adopt or retire the legacy route.
- A specialized document would make Scene own Game policy, Asset source/product authority or Data
  records: retain a typed reference and deep-link to the owner instead.

## Conclusion

R5 should consolidate approved code around stable Scene v2 identity and the shared R3 coordinator.
The major technical risk is not rendering a new layout; it is accidentally preserving three
competing identities and histories: imported Asset nodes, v1 `(entity, component kind)` locators,
and v2 stable component resources. Resolve that seam first. Once every surface targets the same
Scene/Entity/component IDs and every mutation reaches the same session command and receipt, the
existing viewport, terrain, lighting, navigation, physics, prefab, generator and streaming
capabilities can move into a creator-focused workspace incrementally without losing validated
behavior.
