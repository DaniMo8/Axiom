# R3 shared editor shell — programmer architecture audit

Date: 2026-08-24  
Role: Axiom programmer review  
Scope: Project coordinator and the shared Game, Scene, Asset, and Data editor shell  
Constraint: research and extraction design only; no governed catalog, evidence, or production bytes changed

## Executive finding

Axiom has enough validated pieces to migrate to a shared shell without replacing its
domain authorities, but it does not yet have a shared shell architecture. The current
application is one statically materialized page whose activity rail changes a
`data-domain` attribute. Almost every editor is initialized eagerly by a 3,018-line
`src/app/main.ts`; `index.html` contains the complete Scene inspector, control stack,
Game/Data forms, Asset library, Problems, Requests, and engine tools at the same time.

The safe rewrite is therefore an **adapter-first strangler migration**:

1. preserve validated domain commands and owners;
2. add immutable, domain-neutral projections for route, selection, command availability,
   receipt history, Problems, and document state;
3. introduce a Project-scoped coordinator that owns shell-level sequencing but no domain
   documents;
4. mount one workspace at a time behind a shared shell contract;
5. move Scene, Asset, Data, then Game composition out of `main.ts`;
6. retire old markup only after route and capability parity is demonstrated.

Do not turn `editor-shell.ts` into the new shared shell. It is a GLB imported-node Scene
editor with node-index selection and transform-only history. It should be renamed or
adapted as a legacy Scene/imported-model feature and later retired once stable Scene
Entity/component editing reaches parity.

## Current architecture inventory

### Composition and markup

- `src/app/main.ts` is 3,018 lines and directly initializes more than forty UI owners.
  It also owns cross-feature publishers, Project materialization, Play construction,
  Play review/apply, Problems replacement, route changes, persistence callbacks, and
  teardown order.
- `index.html` statically declares the entire product. The four workspace buttons and
  workbench bar appear near the top, but the document then continues through a Scene
  hierarchy and inspector, dozens of Scene tools, Project controls, Game and Data forms,
  the Asset library, Requests, Problems, onboarding, and engine lifecycle controls.
- `workbench-router.ts` exposes only `world | assets | game | data`; it writes a root data
  attribute and roving-tab state. There is no route ID, open document, resource ID,
  history entry, route parameters, deep link, guarded transition, or mount lifecycle.
  `world` is still the implementation term for the creator-facing Scene domain.
- `workbench-router.ts` persists only selected domain and `<details>` disclosure state.
  Its storage key says v1 while its payload is version 2. Layout state is coupled to
  markup queries and cannot express pane sizes, drawer tab, Inspector visibility,
  document tabs, presets, or responsive state.
- `application-session-group.ts` hard-codes exactly three sessions in a fixed order:
  project-session, asset-viewer, and hub. It is not a general workspace lifecycle or a
  shell teardown coordinator.

### Existing reusable foundations

- The activity rail has correct tab semantics, roving focus, arrow/Home/End navigation,
  and the desired Game, Scene, Asset, Data presentation order.
- `workbench-operation-fence.ts` provides one active lease, busy snapshots, and terminal
  complete/failed receipts. It is useful as a primitive for shell command exclusion but
  lacks Project/revision/command/target identity and cancellation/reconciliation.
- `workbench-action-catalog.ts` provides bounded immutable command descriptors, search,
  exact invocation, and a small invocation receipt. It is a useful presentation index,
  not command authority: callbacks can run arbitrary code and the receipt does not bind
  the underlying validated command receipt.
- `workbench-qol-ui.ts` already provides command-palette presentation, capability search,
  a dirty/status line, recovery history, and checkpoint UI. However, Undo/Redo is wired
  directly to `WorldSceneSession`, so it cannot represent the active Game, Asset, or Data
  document and cannot safely implement global history.
- AX-APP-276–283/390 Problems foundations compile bounded immutable records and present
  filtering/focus/fix affordances. They should be retained, with `world` migrated to
  `scene` at an explicit compatibility boundary.
- AX-APP-342/343 retain bounded advisory layout state and can be compatibility input to a
  richer layout document. They must not become Project authority.
- `project-ui.ts` has robust New/Open/Save operation receipts, rollback after failed
  synchronization, `.axiom2` Save, autosave ownership state, and external-busy support.
  These are valuable Project coordinator inputs.
- Project normalized query/mutation envelopes and real four-domain adapters already
  establish the correct shared UI/agent command boundary. The shell must consume those
  receipts instead of inventing UI-only mutations.
- The isolated shared resource-header candidate proves the shape required by all four
  domains, including full typed ID, Copy ID, validation, usages, Locate, primary action,
  enabled/disabled reason, keyboard order, and strict owned descriptors. It is not yet
  approved and must remain isolated until its lifecycle completes.

### Selection and history are currently fragmented

- `viewport-selection.ts` selects a decoded GLB source-node integer and calls
  `selectEditorShellSourceNode`. It cannot express Scene Entity ID, component instance,
  Asset subresource, Game graph node, Data record/cell, multi-selection, or selection
  origin.
- `editor-shell.ts` maintains imported-node selection and transform history internally.
  Its Undo/Redo buttons and shortcuts apply only to that transform history.
- `world-scene-session.ts` exposes separate Scene undo/redo and is the history wired into
  the top workbench status.
- Asset bulk selection is maintained inside the Asset library. Data tables, graphs, and
  specialized editors keep their own focused values. There is no canonical active
  selection projection or breadcrumb resolver.
- A shell-wide Undo must never simply choose whichever owner has a non-empty stack. It
  must target the active document's exact history lane and expose the command/receipt
  that will be reversed. Cross-domain atomic commands need one Project transaction
  history entry whose inverse is coordinated across the original participants.

### Play and Build are not shell services

- Play construction and review/apply are embedded in `main.ts`. They assemble numerous
  runtime owners, snapshot World and Asset state, create an isolated runtime document
  fork, collect changes, and apply selected reviewed changes.
- The isolation concept is correct, but entry-point selection, readiness, launch,
  lifecycle, review, and apply are not exposed behind one Project-scoped Play boundary.
- There is no equivalent shared Build port. Template Play and other specialized Play
  actions coexist with the main path, making route-dependent behavior difficult to
  reason about.
- The shell must display Play and Build, but the Project coordinator must resolve exact
  Project revision, Game entry, Scene start/selection, capability lock, readiness report,
  and standalone plan before enabling them. A UI button is never launch authority.

## Required target boundaries

### 1. Project editor coordinator

Create one DOM-free `ProjectEditorCoordinator` per open Project. It owns coordination,
not Game/Scene/Asset/Data truth. Its ports should be explicit adapters:

- Project session: New/Open/Save/checkpoint/autosave status and portable bundle revision.
- Four domain adapters: immutable route tree, resource query, selection resolution,
  command preview/apply, history query/inverse, Problems projection, dirty state, and
  close/reconcile.
- Reference closure: typed cross-domain dependency snapshot and repair plans.
- Play: readiness, isolated launch, stop, review diff, selected explicit apply.
- Build: readiness, preview, transactional standalone generation, terminal receipt.
- Capability requirements: missing-capability fallback/status and reviewed resume only.

Every operation envelope must bind at least Project ID/revision, domain, command ID,
stable target IDs, expected document revisions, capability-lock digest, actor/context,
and a unique operation ID. Preview produces immutable effects, blockers, disabled reason,
and confirmation policy. Apply accepts that preview identity, rechecks fences, calls the
validated command, and records its canonical receipt. The shell only renders this state.

The coordinator may serialize consequential Project operations through the existing
operation-fence concept, but ordinary read queries and independent editor previews must
remain concurrent. It must never expose mutable domain owners or retry a command after
approval/adoption without a fresh reviewed preview.

### 2. Route registry and workspace hosts

Replace domain-only routing with a generated/compiled immutable registry:

```text
WorkspaceRoute = {
  routeId, domain, documentKind, title, icon,
  resourceKind?, requiredCapabilities[],
  createHost, canOpen, resolveBreadcrumbs
}
```

Use creator vocabulary (`scene`, `asset`) at the public boundary. Maintain a temporary
compatibility map from `world -> scene` and `assets -> asset` only while old selectors,
Problems, and stored layout records remain reachable.

A route instance binds `routeId + Project ID + resource typed ID + optional subresource
typed ID`, never an array index, display name, DOM ID, or runtime handle. Route changes
must support preview/guard (dirty document, active modal, in-flight apply), deterministic
focus target, history, and restoration. Hash/deep-link serialization should contain only
portable typed identities and view hints, never document content or authority tokens.

Each workspace implements a common host lifecycle:

```text
prepare -> mount -> activate/deactivate -> reconcile(snapshot) -> close
```

Preparation can query immutable state but cannot mutate. `mount` binds a scoped root,
not the entire `Document`. `deactivate` preserves only allowed view state. `close` removes
listeners, cancels previews, releases derived resources, and rejects closure while an
unreconciled consequential apply is active.

### 3. Shared selection service

Selection is editor view state, represented by stable typed IDs:

```text
SelectionSnapshot = {
  projectId, routeInstanceId, domain, documentId, documentRevision,
  primary: SelectionTarget | null,
  members: SelectionTarget[],
  anchor: SelectionTarget | null,
  origin: browser | viewport | graph | table | inspector | problem | receipt,
  generation
}
```

`SelectionTarget` contains a supported typed resource/subresource ID and optional property
path governed by the owning document schema. Adapters translate source-specific concepts:
GLB node index -> Asset Model Node ID, renderer pick -> Scene Entity/component ID, table
row -> Data Record ID, graph item -> Game stable node ID. Failed translation produces no
selection change and a diagnostic; it must never guess by name/index.

Selection publication is revision-fenced and loop-safe. Browser, viewport, Inspector,
Problems, Find Usages, Locate, and document tabs subscribe to snapshots and acknowledge
the same generation. Persist only a reopen hint containing stable typed IDs. On Open or
revision drift, resolve again; clear stale targets with an understandable reason rather
than retaining dead owners.

### 4. Command, receipt, and history services

Separate four concepts currently blurred together:

1. `CommandDescriptor`: discoverable label, shortcut, target policy, risk and help.
2. `CommandPreview`: exact current targets/revisions, effects, Problems, confirmation and
   disabled reason.
3. `ValidatedCommandReceipt`: authoritative domain/Project result.
4. `ShellReceiptEntry`: immutable presentation index pointing to the authoritative receipt.

The palette, toolbar, context menus, Inspector, agent interface, and Problems Fix all
invoke the same preview/apply port. No `run: () => arbitrary callback` descriptor should
be sufficient for a mutation. Existing workbench actions can remain for navigation and
non-mutating UI commands; mutation actions need a validated-command binding.

History is per document plus a Project transaction lane. The active route determines
which lane the top-bar Undo/Redo previews. Undo and Redo are commands with exact original
receipt IDs, inverse availability, current revision fences, effects, and failure receipts.
Runtime Play history is separate and disposable. Applying reviewed Play changes creates
new authored receipts; it never imports the runtime undo stack.

### 5. Problems and shared bottom drawer

Retain the approved Problems owner/UI and add a Project-level aggregator that accepts
immutable producer snapshots identified by producer ID and generation. Replacing one
producer must not erase another producer's records, which the current whole-list
`replaceWorkbenchProblems` use can do. Aggregate and sort deterministically by severity,
domain, route/resource identity, and code.

Normalize domains to Project/Game/Scene/Asset/Data/Runtime. Each problem should carry
stable resource target, optional property target, producer generation, related receipt,
Locate action, optional validated Fix command, documentation route, and Copy Diagnostic.
Fix must preview and revalidate like every other consequential command.

The shared drawer owns tabs for Problems, Console, Runtime Watch, Imports, Tasks, and
Performance. These are projections over bounded stores, not six new domain authorities.
Console and diagnostics require redaction/privacy ceilings; Runtime Watch exists only
during Play; Imports and Tasks show durable job receipts; Performance shows bounded
reports. Closing/reopening the drawer must not stop jobs or discard receipts.

### 6. Shell view model

The DOM-facing shell consumes one immutable projection:

- Project and resource breadcrumbs;
- save/autosave/checkpoint state;
- active route and document tabs;
- active selection and resource header;
- Undo/Redo preview summaries and disabled reasons;
- search/palette state;
- Play/Build state and readiness blockers;
- pane geometry/preset and drawer tab;
- notification queue and operation progress;
- accessibility announcements and focus restoration target.

The shell does not import domain mutable owners. Every button is either a route/view
action or binds a command descriptor to coordinator preview/apply. Disabled buttons stay
focusable where the disabled reason must be discoverable; native `disabled` remains
appropriate only when no explanatory interaction is required.

## Concrete extraction sequence

### Phase R3.0 — pin compatibility before extraction

1. Inventory every reachable old route/panel and map it to Project, Game, Scene, Asset,
   Data, drawer, or archive candidate. Use the R12 capability/import counts as the no-loss
   baseline.
2. Add characterization tests for current rail navigation, saved layout migration,
   Project New/Open/Save, Scene selection, Scene Undo/Redo, Problems Locate/Fix, Play
   launch/stop/review/apply, Asset opening, and Data editing.
3. Record route-capability acceptance fixtures. No old panel is removed until a new route
   reaches the same validated command and receipt.

### Phase R3.1 — DOM-free contracts and compatibility adapters

1. Implement candidate contracts for route registry/instance, selection snapshot,
   document status, command preview binding, receipt index, history lane, Problems producer,
   layout document, workspace host, Play port, and Build port.
2. Add adapters around existing approved ProjectWorkspace, WorldSceneSession, Asset library,
   Data session, Problems, workbench action catalog, and operation fence. Do not duplicate
   stores.
3. Add explicit `world/assets` compatibility decoding, while all newly emitted state uses
   `scene/asset`.
4. Benchmark selection/route/command projection on realistic 1k/10k/100k resource and
   Problems sets before requesting approval.

### Phase R3.2 — Project coordinator and headless conformance

1. Create the coordinator with four injected domain adapters and no DOM dependency.
2. Prove same preview/apply/receipt bytes for a simulated UI caller and agent caller.
3. Implement operation fencing, Project/revision/capability locks, close reconciliation,
   producer-scoped Problems aggregation, receipt lookup, and active-history resolution.
4. Integrate Project Save/checkpoint against immutable domain snapshots. A failed domain
   prepare or Save leaves all authorities and shell projections unchanged.

### Phase R3.3 — shell frame and route lifecycle

1. Extract activity rail, top bar, context browser host, document host, Inspector host,
   and drawer host into bounded DOM owners with scoped roots and symmetric teardown.
2. Implement route registry, one mounted active workspace, guarded transition, focus
   restoration, and route history.
3. Migrate old layout records through AX-APP-342/343-compatible decoding into a bounded
   layout projection. Add split sizes, drawer state, Inspector state, density and named
   presets; never persist owners, selections, receipts, or runtime state in layout.
4. Keep old static panels reachable behind compatibility routes during migration.

### Phase R3.4 — resource header, selection, tabs, and history

1. Complete the shared-resource-header capability lifecycle before production use.
2. Add canonical selection adapters in this order: stable Scene Entity/component, Asset
   and Model subresource, Data schema/record/field, Game document/graph node.
3. Synchronize browser, viewport/graph/table, Inspector, Locate, and Problems using one
   generation-fenced selection service.
4. Add tabs with route instance identity, dirty/validation state, recents, reopen closed,
   preview tab, pinned tab, and bounded history. Tabs never own document bytes.
5. Replace Scene-only top Undo/Redo with active-history command previews. Retain legacy
   transform Undo inside the imported-node adapter until migration.

### Phase R3.5 — shared drawer and consequential UX

1. Move Problems into producer-scoped aggregation without losing approved semantics.
2. Add Console, Runtime Watch, Imports, Tasks, and Performance adapters with bounded
   windows, redaction, cancellation policies, and receipt links.
3. Centralize notifications, actionable empty states, disabled reasons, progress,
   confirmations, focus return, and Copy Receipt/Diagnostic.
4. Require confirmation based on command risk/effects, not button location or label.

### Phase R3.6 — Play and Build boundary extraction

1. Move the existing isolated Play assembly out of `main.ts` behind a Project Play port.
   Preserve fork isolation and explicit reviewed apply.
2. Resolve Play Current Scene versus Play From Start through immutable route/selection and
   Game entry projections; never let selection mutate Game start Scene.
3. Extract Build readiness/preview/publish behind the same coordinator operation model.
4. Bind top-bar Play/Build and Game routes to these ports. Specialized editors request
   scoped preview sessions; they do not create alternate Project Play authorities.

### Phase R3.7 — workspace-by-workspace composition extraction

Extract in risk-reducing order:

1. **Scene host:** it currently owns most shell coupling. Wrap stable Scene authority UI,
   hierarchy, viewport, component Inspector, specialized Scene routes, and imported-node
   compatibility. Remove direct `Document` queries from feature initializers as each route
   moves to scoped roots.
2. **Asset host:** reuse the strongest existing vertical slice and asset identity surface;
   register Asset editor subroutes and placement commands through coordinator ports.
3. **Data host:** mount schemas/tables/records and Runtime Watch separately; use stable
   Data selections and existing table sessions, not a new table engine.
4. **Game host:** move overview, Flow, input, objectives/events, AI, physics policy, HUD,
   audio policy, cinematics, Play and Build routes after their coordinator ports exist.
5. Reduce `main.ts` to bootstrap dependencies, open the Project, create coordinator and
   shell, register adapters/routes, and perform symmetric top-level close.

### Phase R3.8 — retirement

1. Run route-capability parity and browser acceptance over every old reachable function.
2. Remove old static markup and direct wiring only for accepted routes.
3. Archive retired shell/panel files with recovery manifest, hashes, reason, replacement
   route, and restore verification.
4. Remove `world/assets` public vocabulary after stored-layout and Problems migration
   corpus proves no live producer emits it.
5. Delete imported-node shell only after stable Asset Model Node and exact Scene instance
   selection/transform parity; never infer glTF node index to Entity ID.

## Exact capability gaps

The following should be catalog-discovered first and requested only if no approved
composition satisfies the contract:

1. Domain-neutral workspace route registry and guarded route-instance lifecycle.
2. Project-scoped editor coordinator over four domain adapters.
3. Stable typed cross-surface selection projection and reconciliation.
4. Validated-command UI binding that joins descriptors, preview, apply, and canonical receipt.
5. Per-document plus cross-domain transaction history resolver.
6. Producer-scoped Problems aggregation with stable Locate/Fix targets.
7. Document tab/recents/reopen projection independent of document storage.
8. Shared resource header (existing isolated candidate; complete its lifecycle rather than
   creating another semantic duplicate).
9. Versioned pane/drawer/preset layout projection and migration.
10. Project-scoped Play readiness/lifecycle/review/apply port extracted from current code.
11. Project-scoped Build readiness/preview/transactional publisher port.
12. Bounded shared notification/progress/task/receipt presentation store.

Do not request a generic “editor framework” capability. These contracts have different
ownership, performance, failure, accessibility, and lifecycle requirements and should be
validated independently, then composed.

## Required tests and evidence

### Contract and hostility tests

- reject foreign/mutable/accessor/Proxy-backed descriptors without invoking getters;
- reject unknown domains, routes, document kinds, typed-ID grammars, duplicate route IDs,
  duplicate selection members, stale revisions, mismatched Project IDs, and invalid locks;
- prove deep ownership and deterministic serialization/projection;
- prove close/destroy idempotence and listener/subscription/resource release;
- prove no adapter exposes mutable domain state or runtime handles.

### Route and lifecycle tests

- rail, palette, deep link, breadcrumb, recents, Problems Locate, Find Usages, and receipt
  links resolve the same route instance;
- dirty/in-flight transitions block or explicitly reconcile; failed mounts retain prior
  route and focus;
- only active workspace is mounted; deactivated hosts cannot publish selection/commands;
- old `world/assets` layout and route hints migrate exactly once to `scene/asset`;
- refresh/Open restores valid stable targets and clears missing targets with a reason.

### Selection tests

- browser <-> viewport, graph, table, Inspector, Problems, and Locate convergence;
- multi-selection order/anchor, route switch, resource rename/move, reimport, deletion,
  undo/redo, Project Open, and revision drift;
- no glTF index/name, DOM ID, row index, or runtime handle survives as durable identity;
- stale or ambiguous translation cannot select a different resource.

### Command/receipt/history tests

- UI and agent callers produce the same validated command envelope and receipt;
- preview is non-mutating; stale preview apply fails; failure retains all authorities;
- disabled reason is always available and focusable when relevant;
- Problems Fix, toolbar, palette, context menu, and Inspector converge on one command;
- per-document Undo/Redo targets active lane; cross-domain inverse is atomic; Play history
  remains isolated; failed inverse returns a receipt without corrupting history;
- capability approval/adoption never automatically retries an originating command.

### Project, Play, Build, and recovery tests

- New/Open/Save/checkpoint with each workspace mounted and with no workspace mounted;
- autosave read-only/failed/ready states and external busy coordination;
- Play Current Scene and From Start bind exact revisions/locks, run in a fork, discard by
  default, review stable changes, and apply selected changes as new authored receipts;
- Build readiness blocks incomplete closure and never publishes a partial generation;
- interruption and close during preview, apply, Play, Build, import, and checkpoint;
- Save/Open round-trip preserves authored documents and allowed view hints, but not DOM,
  runtime owners, caches, transient selection generations, or active operations.

### Browser and accessibility evidence

- keyboard-only traversal of rail, panes, tabs, resource header, Inspector, drawer and dialogs;
- roving tab semantics, landmarks, names, live-region restraint, focus restoration, skip
  paths, and screen-reader announcements for route/selection/operation changes;
- pointer, touch, drag/drop plus keyboard-equivalent placement; pane resize also has
  keyboard controls;
- 200–400% zoom, 320 CSS px viewport, high contrast, reduced motion, RTL, density modes,
  and long translated labels/IDs;
- modal focus trap/return and consequential confirmation with exact target IDs/effects.

### Performance budgets to establish before approval

- route/selection/header projection P95 under a fixed sub-millisecond UI budget with no
  allocation proportional to total Project size;
- route switch time split into shell transition, host mount, first useful paint, and
  deferred content; test cold/warm and 1k/10k/100k resources;
- virtualized browser, tabs, Problems, Console and task lists with bounded rendered rows;
- no eager construction of inactive workspace UIs or runtime owners;
- input-to-selection and input-to-Inspector update P95 under interactive latency budget;
- memory returns to bounded baseline after repeated mount/unmount/Open cycles;
- Play/Build preparation reports progress and cancellation before publication.

### Architecture/conformance gates

- production workspace hosts may import only approved domain facades and coordinator ports;
- shell package cannot import Game/Scene/Asset/Data mutable implementation modules;
- feature UIs query only their scoped root, not global `document`;
- `main.ts` remains within a small bootstrap responsibility/size budget;
- standalone output contains no shell/editor modules or editor-only state;
- route-capability matrix proves every retired legacy control has a replacement or an
  explicitly approved archival disposition.

## Stop conditions

- Stop if catalog verification is stale or a proposed capability would require governed
  publication; use the existing recovery/publication workflow.
- Stop extraction if characterization reveals a reachable command without a mapped
  validated boundary or replacement route.
- Stop a workspace mount migration if it needs mutable cross-domain imports.
- Stop publication if UI and agent receipts differ, selection uses unstable identity,
  Play can mutate authoring without review, Build can publish partially, or layout stores
  domain/runtime authority.
- Do not remove old markup merely because the new route renders. Removal requires command,
  failure, accessibility, round-trip, Play, standalone, and route-capability parity.

## Programmer recommendation

Begin with R3.0 and R3.1, not visual shell rearrangement. The current UI already resembles
the intended frame; its risk is hidden ownership and wiring, not absence of panels. A
small DOM-free coordinator plus route/selection/command adapters lets the team preserve
approved code, exposes precise missing capabilities for the agent contribution loop, and
allows each workspace to migrate independently. The first production-facing vertical
proof should be one stable Scene Entity route with shared header, synchronized hierarchy/
viewport/Inspector selection, active-lane Undo/Redo, producer-scoped Problems, isolated
Play, and Save/Open. Once that slice passes, repeat the same contracts for Asset, Data,
and Game rather than building four bespoke shells.
