# Legacy shell retirement UX and migration audit

Status: recovery-safe UX and migration research only; not implementation, approval, or retirement authority  
Date: 2026-08-24  
Scope: current `index.html`, `styles.css`, `src/app/workbench-router.ts`, associated UI owners and tests; no production, archive, catalog, evidence, or TODO change

## Decision

Axiom must retire the legacy shell by **capability parity and creator continuity**, not by deleting old markup after a new navigation rail appears. The present application already exposes a four-button rail, but its internal route vocabulary is `world | assets | game | data`, its default and persisted route is `world`, and most Game/Data/Asset content still shares one large floating control panel. That is transitional composition, not the completed four-domain editor.

The replacement has exactly four public authoring routes:

- `game`
- `scene`
- `asset`
- `data`

Project Home, Settings, Problems, Performance, Capability Requests, Play, and Build are coordinated surfaces or task views. They are not additional authoring domains. Old `world` and `assets` route tokens are accepted only by a bounded preference/deep-link migration adapter and are never written again.

Retirement is allowed only after every live creator capability has one discoverable destination, old Project and preference state migrates deterministically, keyboard focus survives navigation, and the acceptance journeys below pass from both migrated and new profiles. “No test mentions this element” and “CSS currently hides it” are not sufficient evidence that a capability is obsolete.

## Evidence from the current shell

The current shell contains four useful layers that must be disentangled:

1. **Startup and projectless layer:** the Axiom hub, New/Open Project, Summit Rush launch, and projectless Asset Viewer.
2. **Transitional workbench layer:** four visual domain tabs, a top bar, command search, authority status, shared Problems, Capability Requests, and first-use help.
3. **Scene-first editor layer:** a real Scene hierarchy/component inspector plus older imported-GLB node hierarchy/inspector, viewport, transform controls, Play review, world settings, terrain, generators, navigation, lighting, and prefab controls.
4. **Monolithic tool layer:** Project files and most Game, Data, Asset, diagnostics, accessibility, audio, AI, physics, event, and readiness panels coexist inside `.control-panel`; visibility is partly controlled by `data-domain-tool`, while many panels have no domain visibility marker at all.

The router publishes one `data-domain` value and uses semantic tabs with arrow, Home, and End navigation. It persists `axiom.workbench.layout.v1` with schema version 2, a route token, and named `<details>` disclosure state. It does not persist selected resource, subview, pane widths, collapsed panes, open tabs, focus anchor, viewport, or project-scoped layout. Restoration accepts versions 1 and 2 and currently recognizes only `world | assets | game | data`.

This means route-label parity is not route-capability parity. It also means deleting the old storage key without a one-time migration would silently discard real creator preferences.

## Target route model

Use one typed route envelope, conceptually:

```text
ProjectRouteV1
  projectID
  domain: game | scene | asset | data
  view
  resourceID?       stable typed authored ID
  subresourceID?    stable field/component/clip/etc. ID
  presentation?     non-authoritative tab/pane/focus hint
```

Only stable typed IDs may identify authored selections. Display names, array indexes, imported-node indexes, DOM IDs, runtime handles, and generated paths are not restorable identity. A route can be shared with an agent as intent, but navigation itself grants no mutation authority.

Public URLs/history, command-palette navigation, Problems **Locate**, typed-reference **Locate**, and visible route buttons must resolve through the same navigation boundary and return the same focus/selection receipt. A missing target opens its owning workspace with a recoverable “resource unavailable” state and preserves the requested typed ID for Copy/repair; it must not guess by name.

## Route parity matrix

| Current entry or surface | Current route/owner | Required destination | Continuity requirement | Retirement disposition |
|---|---|---|---|---|
| `world` rail tab | router token `world` | **Scene** route | Migrate token to `scene`; preserve current Scene resource when resolvable | Retire token after bounded read compatibility |
| Scene list, entity hierarchy, component inspector | Scene workspace / world authority UI | Scene · **Scene** view | Stable Scene/Entity IDs, selection, expansion, filter and focus | Required; replace shell, not capability |
| World Settings | Scene subdocument | Scene · **Environment & Settings** | Preserve authored settings and open subsection | Rename/rehouse; do not delete |
| Terrain & Environment | Scene subdocument | Scene · **Terrain & Environment** | Preserve active tool only when safe; never resume a stroke | Required |
| Generators | Scene subdocument | Scene · **Generators** task view | Preserve draft only if governed; otherwise explicit discarded-draft notice | Required while generator capabilities remain supported |
| World partition | Scene settings panel | Scene · **Streaming/Partition** | Preserve authored document; convert preview/runtime focus to disposable state | Required capability, revised label |
| Lighting, weather, placed particles | Scene settings panels | Scene · **Lighting & Environment**; links to Asset VFX/Game policy | Route each edited owner explicitly in cross-domain review | Required, split by ownership |
| Navigation grid/walkable controls | Scene terrain panel | Scene · **Navigation intent** | Preserve authored walkable intent; derived grid is status, not authority | Required, replace misleading grid ownership |
| Prefab placement | Scene panel | Scene · **Place Asset** | Preserve Asset ID and resulting Entity ID; Locate both | Required |
| Imported model node hierarchy/inspector | legacy Scene details + `editor-shell` | Asset · model structure/preview, with Scene instance link where placed | Preserve source Asset ID and node identity mapping; do not translate node index into entity identity | Transitional but live; retire only after parity |
| `assets` rail tab | router token `assets` | **Asset** route | Migrate token to `asset`; restore selected Asset by typed Asset ID | Retire token after bounded read compatibility |
| Asset Library | monolithic control panel | Asset · **Browse** | Search/filter/collection/selection migration; Asset ID visible/copyable | Required |
| Rig/animation/collider/material overrides | Asset disclosures | Asset · type-specific editor tabs | Preserve selected Asset and subresource; dirty drafts require explicit recovery | Required; replace disclosure layout |
| Projectless Asset Viewer | separate application session | Project Home · **Quick Asset Preview**, clearly projectless | Preserve Open/Close and local inspection; no implicit Project publication | Required utility until Asset workspace can open without a Project with equal safety |
| `game` rail tab and placeholder browser | Game token + mixed panels | Game · Overview/Flow/Controls/HUD/Audio/AI/Physics/Play/Build | Route each capability into a named Game view; preserve current Game document ID | Required, substantial parity gap |
| Events, objectives, triggers, AI, physics policy, audio/captions, input/accessibility | mostly unscoped control-panel disclosures | Corresponding Game views; Data/Scene/Asset links follow ownership | No feature may disappear because its old panel lacked `data-domain-tool=game` | Required; currently easy to misclassify as unreachable |
| Project Readiness | Game-tagged panel | Game · **Build & Export** readiness step and persistent Problems | Same findings/IDs in both surfaces | Required coordinated view |
| `data` rail tab and placeholder browser | Data token + tagged panels | Data · Browse/Tables/Schemas/Localization/Save Data/Runtime Watch | Stable Data IDs, view, resource, query, scroll anchor and draft recovery | Required; substantial parity gap |
| Campaign flow routes under Data | Data-tagged narrative panel | Split: Game owns flow/conditions; Data owns referenced dialogue/objective records | Cross-domain review names every changed typed ID | Current placement obsolete; capabilities required |
| HUD data binding under Scene inspector | `data-domain-tool=data` inside Scene shell | Game · HUD with reusable typed Data picker | Preserve binding IDs; Locate either owner | Current placement obsolete; capability required |
| Project files/New/Open/template | global control panel + hub | Project Home and Project menu | `.axiom` opens only via explicit migration; `.axiom2` is sole writable authority | Required global flow |
| Problems | shared bottom disclosure | Persistent bottom drawer / side surface available from all routes | Stable Problem selection, filter and Locate target survive domain navigation | Required shared surface |
| Capability Requests | shared bottom disclosure | Game/Project coordinated Requests surface plus originating resource link | Card is status only; never retry authority | Required shared surface |
| Diagnostics/network controls | unscoped control panel | Performance/Diagnostics drawer and Project settings | Preserve safe evidence, not live session handles | Required until target R11 parity exists |
| Engine lifecycle tests (`Start renderer`, `Recover context`, `Destroy`) | visible creator disclosure | Developer diagnostics behind explicit developer mode | Creator Play uses ordinary lifecycle language; destructive test controls absent | Genuinely obsolete in creator UI once diagnostic parity exists |
| Viewport input guide | global overlay | Scene viewport contextual Help | Input method/locale aware; keyboard equivalent | Required guidance, replace static wording |
| Summit Rush featured demo | startup hub | Optional Project Home sample card or template | Never blocks New/Open; clearly sample, not creator Project | Product choice; not domain parity blocker |

## What is genuinely unreachable, obsolete, or still required

### Genuinely obsolete presentation after parity

- Public route tokens `world` and `assets`, once every stored route and inbound link has been migrated and telemetry-free compatibility tests prove the mapping.
- Placeholder domain-browser cards such as “Flow, input & HUD” and “Ship standalone” once their real views exist. Keeping both creates false duplicate navigation.
- The single floating `.control-panel` as a home for unrelated Project, Game, Data, Asset, diagnostics, and developer actions.
- “World inspector” and “World documents” naming after Scene route parity.
- Campaign-flow editing presented as Data-owned and HUD binding presented inside the Scene inspector.
- Visible creator-facing renderer lifecycle test buttons after equivalent safe Play recovery and diagnostic journeys pass.

### Visually legacy but still live and therefore not yet removable

- `.legacy-scene-hierarchy` and `.legacy-node-inspector`: `editor-shell.ts`, viewport selection, transform preview/history, and GLB scene replacement still depend on the imported-node model. The target may move it to Asset inspection, but removal first would break selection/inspection and transform workflows.
- Projectless Asset Viewer: it has a live hub entry, application-session teardown, GLB validation, animation/material preview, texture work, diagnostics, overlays, and tests. It needs an explicit keep/merge decision plus parity evidence.
- Axiom hub: it owns discoverable New/Open/Asset Viewer startup and session transition. It may be redesigned as Project Home but cannot simply vanish.
- Editor Play/Review/Apply: these encode Play isolation and reviewed authored apply. A new toolbar must provide identical isolation and receipt behavior before old controls retire.
- Problems, Capability Requests, authority status/history, recovery/checkpoint, command search, first-use help, accessibility/input, readiness, diagnostics and responsive behavior: presentation may change; the capabilities remain mandatory.
- Any untagged control-panel feature. Lack of a domain marker means weak routing, not proof of dead code.

### Candidate dead markup/code classification rule

An item is archive-eligible only when all six facts are proven:

1. no startup, navigation, command, Locate, Project-open, recovery, Play, or Build path reaches it;
2. no production owner queries its element or calls its public UI function;
3. no active capability relies on its state, callback, receipt, accessibility announcement, or teardown;
4. no acceptance journey needs it and an approved replacement covers the same outcome;
5. old Project/preference/deep-link migration does not need it;
6. removal passes focused browser/accessibility evidence plus complete core gates.

Static search is discovery evidence only. Runtime reachability instrumentation and journey coverage must confirm the result. Tests that merely assert old markup exists should be migrated to outcome-level tests before removal, not treated as product requirements forever.

## Creator migration and continuity contract

### Projects

- Opening `.axiom2` never rewrites authored content merely because the shell changed.
- Opening `.axiom` remains an explicit previewed migration. The creator chooses a new `.axiom2` destination; cancellation and failure preserve the original and publish nothing.
- The first new-shell open explains that tools moved but content did not. It shows a short migration summary: Project format, restored route, restored selection, preserved drafts, discarded transient state, and Problems.
- Recent Projects migrate by Project identity and safe display metadata. Missing paths remain visible as unavailable entries with Remove/Locate; Axiom does not search arbitrary storage automatically.

### Resource and route continuity

- `world → scene`, `assets → asset`, `game → game`, `data → data` is the only legacy token mapping.
- Legacy subviews map by a versioned table. Unknown subviews open the domain Overview and announce “This view moved; your Project was not changed.”
- Persist stable Scene/Entity/Asset/Data/Game document IDs. If the target was deleted, retain the canonical ID in the migration report and open the nearest owning browser without selecting a lookalike.
- Runtime selections, node indexes, render handles, active paths, particle instances, transient previews and Play state are intentionally not restored.
- An in-progress pointer gesture, terrain stroke, gizmo drag, import publication, build commit, schema migration or cross-domain Apply is never automatically resumed. Recover a governed draft/plan when supported; otherwise explain exactly what was not resumed.

### Layout and preference migration

Read `axiom.workbench.layout.v1` once through a strict bounded parser. Accept only known v1/v2 fields, primitive booleans, bounded disclosure count, unique bounded keys, and recognized route tokens. Ignore unknown disclosure keys without creating DOM/state. Accessor-bearing or oversized decoded structures are rejected before mutation. Write a new namespaced preference record only after successful normalization; never overwrite the old key until the new record rereads and verifies.

Suggested new separation:

- **Device/user preference:** UI scale, density, theme/contrast integration, reduced motion choice when explicitly overridden, keyboard shortcut profile, pane widths, rail collapse, Inspector/Problems placement.
- **Project-local presentation:** last domain/view, open resource tabs by typed ID, browser query/sort, selected resource, safe expansion keys, scroll anchor ID. This is editor metadata and never enters Play or standalone closure.
- **Session only:** focus, hover, open menus/dialogs, pointer tools, transient previews, Play/Runtime Watch state and runtime handles.

Do not migrate raw pixel geometry blindly. Clamp pane widths to new min/max, preserve logical start/end rather than left/right for RTL, and fall back to the target layout when the viewport, zoom, or writing direction makes the old arrangement unusable. At 200%/400% zoom and 320 CSS px, content order and access matter more than reproducing a desktop split.

Disclosure mapping must be explicit, for example:

- `world.imported-node` → Asset model structure panel when an Asset ID resolves;
- `assets.model-editors` → Asset editor selected type tab;
- `assets.physics-editor` → Asset Physics tab.

Unmapped disclosure state is discarded and listed once under “Layout updated”; it is not an error and never changes authored state.

Keyboard shortcut migration uses command IDs, not key strings. If a legacy binding maps uniquely, carry it forward. If the command was retired, remove it and list the command name. If two commands collide under the new context model, retain neither silently: choose the safe default and show a review screen. System-reserved and text-entry shortcuts cannot be claimed. Keyboard layout and locale changes trigger revalidation.

### Focus continuity

- Domain navigation moves focus only when the creator activates it; programmatic Locate focuses the destination heading/resource after the route and selection receipt succeeds.
- On migration, focus begins at a “Workspace updated” heading with **Continue to [resource]** and **Review changes**, never inside a hidden old control.
- Closing migration messaging returns focus to the selected resource or domain heading.
- Dialogs, drawers and menus restore focus to a surviving invoker. If it no longer exists, use the nearest stable route heading.
- Focus restoration keys are semantic command/resource anchors, never DOM order or element IDs from the retired shell.

## Deprecation and empty-state language

Deprecation messaging is temporary, dismissible, non-blocking, and precise. It must not describe an unimplemented destination as available.

### First migrated open

**Your tools have moved; your game content has not changed**  
“Axiom now organizes creation into Game, Scene, Asset, and Data. We restored **[destination]** from your previous workspace. Review the items below or continue working.”  
Actions: **Continue**, **Review migration**, **Copy migration summary**.

### Moved view

**This tool now lives in [Domain › View]**  
“The same Project resource is selected. Opening this view does not change your game.”  
Actions: **Open [View]**, **Learn why**. Do not retain a second working copy of the old panel.

### Removed developer tool

**Renderer tests moved to Developer Diagnostics**  
“Play starts and recovers the game automatically. Enable Developer mode only when diagnosing the engine.”  
Actions: **Open Play help**, and **Open Developer settings** only when authorized.

### Unresolved former target

**We could not restore the previous selection**  
“The saved target `[typed ID]` is not present in this Project revision. Nothing was selected or changed.”  
Actions: **Copy ID**, **Browse [Domain]**, **Open Problems**.

### Empty domains

- Game: **Shape what the player does** — Set a start Scene, controls, rules, HUD, and game flow. Actions: **Choose start Scene**, **Set up controls**, **Create game flow**.
- Scene: **Build a place to play** — Create a Scene or open an existing one. Actions: **Create Scene**, **Open Scene**, **Place an Asset**.
- Asset: **Add reusable game content** — Import a source, create a blockout, or connect Blender. Actions: **Import**, **Create blockout**, **Blender options**. Asset ID appears immediately after governed creation.
- Data: **Add the information your game uses** — Create a table, record, translations, or save data. Actions match the established six-view Data design.

“No filter results” is always distinct from an empty domain and offers **Clear filters**. Read-only, offline, unavailable storage, stale migration, and failed restoration states keep inspection, Copy ID and Problems available and explain why Apply is unavailable.

## Retirement acceptance journeys

Every journey runs with a fresh profile and a migrated profile, keyboard-only and pointer, at desktop and 320 CSS px reflow, 200% zoom, reduced motion, high contrast, LTR and RTL where applicable. Screen-reader results are independently reviewed.

1. **Legacy route continuity:** seed every supported v1/v2 layout route and disclosure combination; open; prove exact route mapping, bounded parse, one-time message, verified new preference, and no authored mutation.
2. **Corrupt/hostile preference:** malformed JSON, accessor/proxy test adapter, duplicate/unknown keys, huge arrays/strings, bad route, unsafe pane values and storage failures; prove safe defaults, no partial new preference and usable navigation.
3. **Scene creation:** open a migrated `world` selection, find the same Scene/Entity IDs, edit a component through Review/Apply, undo/redo, save/reopen, Play in isolation, review/apply selected changes, and Build the same authority.
4. **Imported model continuity:** open an old imported-node selection; reach the Asset model structure and placed Scene instance; verify node mapping, transform ownership, Copy Asset ID, and no guessed entity identity.
5. **Asset continuity:** migrate `assets` with a selected model and disclosure state; search by full Asset ID, inspect source/dependencies/Used By, reimport without changing ID, place in Scene, return via navigation history.
6. **Projectless preview:** from Project Home open a GLB without a Project; inspect animation/material/diagnostics; close and return focus; prove no Project state or publish authority was created.
7. **Game authoring parity:** from Game empty state configure start Scene, controls, objective/flow, HUD binding, audio/captions, physics policy and Play; every Locate crosses domains by typed ID and returns predictably.
8. **Data authoring parity:** create schema/table/records, copy Data IDs, use typed picker from Game, test localization/save migration and Runtime Watch isolation; restore query/scroll anchor by ID.
9. **Cross-domain system journey:** create VFX/physics/camera/lighting/navigation content across proper owners; review exact typed IDs and atomically publish or roll back; UI never implies the currently viewed domain owns all changes.
10. **Problems and missing target:** select a Problem, Locate across every domain, delete/repair under review, then use browser history. A stale or missing target keeps its ID and never binds by name.
11. **Capability request continuity:** originate unavailable behavior from a resource, inspect the shared request status, approve/adopt only through the governed external lifecycle, return to the Project-bound requirement, re-preview, and explicitly resume. The status card never auto-retries.
12. **Draft/crash recovery:** crash with safe drafts in each domain and with unsafe mid-gesture/transient state; recover only governed drafts, list discarded transient state, preserve last published `.axiom2`, and never resume a commit automatically.
13. **Keyboard/layout migration:** migrate disclosure, pane and shortcut preferences across viewport/zoom/RTL changes; verify clamping, logical pane placement, conflict review, focus order, no keyboard trap and deterministic Reset Layout.
14. **Responsive complete workflow:** New/Open, all four domains, Inspector, Problems, command search, Copy ID, Play and Build remain reachable at narrow width without page-level two-dimensional scrolling or pointer-only controls.
15. **Retired-tool proof:** exercise every old public entry, shortcut, command-palette item and deep link; each resolves once to a real new destination or a precise retired message. No invisible focusable old panel or duplicate mutation command remains.
16. **Standalone independence:** build and run a migrated Project offline without Axiom; prove editor layout/preferences, legacy tokens, hub, Asset Viewer and migration UI are absent from runtime output.

## Evidence required before deletion

- A machine-readable old-entry → new-route/capability inventory with no unexplained live entry.
- Route migration corpus for every supported storage schema, subview and disclosure key, including hostile/oversized cases and storage fault injection.
- Runtime reachability coverage from startup, Project open, navigation, command palette, Problems/Locate, Play, Build, browser history and recovery.
- Outcome-level parity tests for each row in the matrix; old markup-presence tests replaced only when equivalent outcomes are covered.
- Authored-byte/hash comparison proving shell and preference migration does not modify the Project.
- Keyboard, focus, screen reader, touch, 320 px, 200%/400%, reduced-motion, contrast, localization-expansion and RTL evidence.
- Memory/listener/session teardown evidence for navigation, hub, Projectless Viewer, Play and repeated Project switching.
- Performance evidence for cold startup, route switch, selection restore and large browser restore against declared budgets.
- Standalone closure proof excluding editor-only migration/layout state.
- Independent UX/accessibility review and an explicit retirement receipt naming removed routes, panels, commands, preference keys, compatibility window and archive location.

## Recommended migration order

1. Inventory and instrument current entries before changing visibility.
2. Introduce canonical `game | scene | asset | data` route envelopes and exact legacy token adapters.
3. Build Scene parity first while retaining imported-node compatibility; then Asset, Data and Game views using their established specifications.
4. Move shared Problems, Requests, command search, authority/recovery, Play and Build into route-independent chrome.
5. Add preference/layout/shortcut migration and the creator-visible migration report.
6. Run complete parity and continuity journeys; fix gaps without hiding the old capability.
7. Disable old entries behind an internal retirement flag and run the same journeys plus reachability instrumentation.
8. Only then remove genuinely unreachable presentation, archive it with the retirement receipt, and retain the bounded legacy preference/deep-link reader for the declared compatibility window.

Until those gates pass, the correct product state is a visibly transitional shell. Axiom should not claim that the legacy UI is retired merely because the four-domain rail is present.
