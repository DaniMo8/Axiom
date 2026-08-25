# R3 shared creator shell — creator UX design

Date: 2026-08-24  
Status: proposed implementation and acceptance contract  
Audience: product design, frontend implementation, accessibility review, command owners, migration reviewers

## Outcome

Axiom should feel like one game-making application, not four tools sharing a page. The persistent shell holds Project identity, navigation, global status, Play/Build entry points, selection context, history and Problems. Game, Scene, Asset and Data supply the task-specific browser, document and Inspector content inside that frame.

The shell is deliberately creator-facing. It uses ordinary game-development language, keeps engine lifecycle and storage machinery out of the primary interface, and never hides stable resource identity. Every action that can change authored content previews and commits through the same validated command used by agents, then presents the resulting receipt in human terms.

The proposed desktop frame is:

```text
┌ Project bar: Project / current resource    save     undo redo      Play ▾  Build ┐
├ Activity rail ┬ Context browser ┬ Open document / viewport ┬ Inspector           ┤
│ Game          │                  │                            │                     │
│ Scene         │                  │                            │                     │
│ Asset         │                  │                            │                     │
│ Data          │                  │                            │                     │
├───────────────┴──────────────────┴────────────────────────────┴─────────────────────┤
│ Problems | Tasks | Imports | Runtime Watch | Performance | History                 │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

This is a composition model, not a promise that all panes remain visible at every width. The semantic order and commands remain stable while panes collapse, become drawers, or stack.

## Design principles

1. **Start from creator intent.** Navigation names the thing being made: the game experience, a scene, reusable assets, or durable data.
2. **One authority, many views.** Browsers, editors, the Inspector, Problems, agents and automation all address the same typed resources and validated commands.
3. **Name for recognition; ID for identity.** Human names lead. Stable typed IDs are always one deliberate action away and remain visible in resource headers and the Inspector.
4. **Selection is contextual, not mysterious.** A selection always shows its type, owning domain, containing resource and Inspector target. Switching domains must not silently reinterpret it.
5. **No silent work.** Saving, importing, generating, testing, building and applying reviewed Play changes publish named states and outcomes.
6. **Errors preserve progress.** Invalid input leaves the last accepted authority intact, keeps the draft visible, explains the failed field, and offers Focus, Fix where deterministic, or Copy Diagnostic.
7. **Progressive disclosure without hidden capability.** Common tasks are obvious; specialist controls live in named views or advanced sections. Collapsing a section never becomes the only way to discover its route.
8. **Keyboard and reflow are primary layouts.** Pointer hover, drag/drop, colour and a wide monitor are enhancements, not requirements.

## Terminology contract

The creator-facing terms are singular and fixed:

| Use | Meaning | Do not present as |
|---|---|---|
| **Project** | Portable `.axiom2` container for the game and all four domains | workspace, solution, world |
| **Game** | Player experience, rules, flow, input, objectives, HUD, Play and Build policy | gameplay system workspace |
| **Scene** | Places, entities, components, cameras, lighting, terrain and navigation intent | World |
| **Asset** | Reusable source and derived content | Assets route, resource blob |
| **Data** | Schemas and durable records used by the game | database backend |
| **Inspector** | Properties of the current selection | editor shell, property grid |
| **Problems** | Actionable validation and readiness findings | errors console |
| **Tasks** | Long-running creator operations and their progress | jobs, workers |
| **Play** | Isolated game run that cannot silently alter authored content | runtime lifecycle |
| **Build** | Create and verify a standalone game | package/export pipeline |
| **Apply changes** | Explicitly publish selected reviewed Play changes | merge runtime state |

Use **Create** for new durable resources, **Add** for a component or child inside an existing resource, **Import** for bringing external source into Asset authority, **Place** for creating a Scene instance from an Asset, **Remove** for detachable components, and **Delete** or **Move to Trash** only where their actual reference and recovery semantics match.

Avoid vague buttons such as “Go”, “Do it”, “Apply” without an object, “Build instance”, or “Start renderer”. Use labels such as **Create Scene**, **Apply material changes**, **Test path**, and **Build standalone game**.

## Persistent shell regions

### Project bar

The top Project bar is global and does not change its geometry when switching domains. From logical start to end it contains:

- Axiom product mark, which returns to Project Home only after warning about uncommitted drafts that cannot be recovered.
- Project breadcrumb: `Project name / Domain / Resource / Subresource`. Each resolved segment is a menu button. At narrow widths it reduces to the Project name and current resource, with the complete path exposed through **Show location**.
- A compact status button: **Saved**, **Unsaved changes**, **Saving…**, **Save failed**, **Read-only**, or **Recovery available**. Status uses text and icon, never colour alone. Activating it opens Project status and recent checkpoints.
- Global **Undo** and **Redo**, including the next action name: `Undo Move Crate`. Their menus show the recent authored history scoped by command ownership. A tool with a genuinely local history, such as an uncommitted terrain stroke, labels that history explicitly and does not replace global controls.
- Global search/command button, displayed as **Search or run a command** with the current shortcut.
- **Play** split button and **Build** button. These remain global because creators test and ship the whole Project, although their menus respect current context.
- Project/account/help/overflow menu containing New, Open, Save As, Project settings, layout, accessibility, documentation and Developer mode. Destructive diagnostic tools never appear unless Developer mode is enabled.

The Project bar may show at most one compact background-task indicator beside status. Detailed task progress belongs in Tasks, preventing several spinners from shifting primary controls.

### Activity rail

The activity rail contains exactly Game, Scene, Asset and Data in that order. Project is the container, not a fifth authoring workspace. Each item has an icon and visible label at standard density; collapsing to icons is a creator preference, not an automatic desktop default. Tooltips repeat the label and one-sentence purpose.

Rail selection changes the visible domain but not Project authority. It preserves one last safe route and typed selection per domain. Returning to a domain restores the resource only if the ID still resolves; otherwise its Overview opens and a polite status explains that the previous target no longer exists. It never selects an object with a matching name.

Rail badges are bounded summaries: number of blocking Problems, active Tasks, or a changed-draft dot. They must not become four competing notification systems. Errors are announced once through Problems rather than repeatedly on every switch.

Keyboard behavior uses a vertical tablist: Up/Down move, Home/End jump, Enter/Space activate. A dedicated shortcut may switch directly by command ID, but unmodified letter keys are never captured while typing.

### Context browser

The browser answers “what can I work on here?” It has a domain heading, a primary creation action, search/filter controls, and one of these domain structures:

- **Game:** Overview, Game Flow, Player & Controls, Objectives, Events & Triggers, AI Behaviours, Combat, Physics Rules, HUD, Audio, Cinematics, Play, Build & Export, Project Settings.
- **Scene:** scene list followed by the active Scene hierarchy; task views for Environment & Settings, Lighting, Cameras, Terrain, Navigation, Physics Debug, Generators and Streaming.
- **Asset:** collections/folders and Browse, then Imports, model/material/texture/audio/rig/animation/VFX/physics editors, dependencies and Trash. Type-specific editor tabs appear only when relevant to a selected Asset.
- **Data:** Browse, Schemas, Tables, Items, Stats, Localization, Save Data, Narrative/records, References and Runtime Watch.

Search is scoped to the current browser by default. Its placeholder states scope, for example **Search this Scene** or **Search Assets by name or ID**. Search by complete typed ID is always supported. Filters appear as removable chips, and **Clear filters** is present whenever results are suppressed. “No results” must never use the empty-domain onboarding state.

Browser rows expose name, type icon, concise status and optional secondary ID. Tree rows use disclosure independently from selection. Single click selects; Enter opens the default editor; Right Arrow expands; a context menu mirrors all visible and shortcut actions. Reordering uses keyboard commands and reviewed previews where order is durable.

### Document area and tabs

The document area is the primary task canvas: overview, form, table, graph, timeline, asset preview or Scene viewport. Documents open in a tab strip with human names and type icons. A secondary line or tooltip exposes the typed ID. Dirty drafts use a text-accessible **Modified** state, not only a dot.

Tabs represent views onto durable resources, not duplicate copies. Opening the same resource focuses its existing tab unless the tool explicitly supports a second comparison view. Closing a tab never deletes a resource. If a draft has not entered governed recovery, Close offers **Keep editing**, **Discard draft**, and the precise available save/apply action.

Pinned tabs survive local layout restoration by typed ID. Preview tabs may be replaced by the next single-click selection; modifying or pinning converts them to ordinary tabs. The active tab is included in the breadcrumb and browser selection but focus stays where the user placed it unless navigation was explicit.

### Inspector

The Inspector answers “what is selected and what can I safely change?” Its resource header is uniform across all domains:

- editable human name;
- resource type and owning domain;
- full stable typed ID in selectable monospace text;
- **Copy ID**, **Locate**, **Find usages**, and more-actions menu;
- validation state and current authored revision;
- containing Project/Scene/Asset/Data breadcrumb where applicable.

Name and ID must never be visually confused. Renaming cannot alter identity. Copy ID confirms `Asset ID copied` or the actual type, not generic `Copied`.

Inspector sections order frequent properties first, then type-specific properties, references/dependencies, and advanced metadata. Each authored field shows its unit, valid range or reference type. Reference fields use searchable typed pickers with **Open**, **Locate**, **Clear** and visible target ID; pasting an ID is supported but not required.

Multi-selection is explicit: the header states `12 Entities selected`; common values are editable, mixed values say **Multiple values**, and the preview names the number of affected resources. Cross-domain selections are not merged into one ambiguous Inspector. The most recent primary selection remains the Inspector target while an optional selection tray lists the rest.

Draft validation is inline and summarized in Problems when it persists or blocks progress. Changing focus does not silently commit. Lightweight fields may commit on Enter or focus exit only when their contract is atomic and reversible; complex, destructive or cross-domain edits use a named **Review changes** action. Escape restores the last accepted value.

On narrow layouts the Inspector becomes an end-side drawer or full-width panel opened by **Inspector: [selection name]**. Closing it restores focus to the invoking resource.

### Bottom drawer

The shared bottom drawer contains Problems, Tasks, Imports, Runtime Watch, Performance and History. Tabs appear only for implemented surfaces, but Problems and Tasks are always discoverable. A collapsed status row shows totals and the latest important state without covering the document.

- **Problems** groups stable diagnostics by severity and creator meaning. Filters include Project/current domain/current resource. Rows show plain description, location, stable code, and only real **Focus**, **Fix**, **Open owner**, or **Copy Diagnostic** actions. Opening a Problem never applies a fix.
- **Tasks** shows import, generation, navigation rebuild, validation and Build phases with progress, elapsed state, safe cancellation availability, outcome and receipt. Cancellation language distinguishes **Cancel before publishing** from an operation whose result is already committed.
- **Imports** gives source-specific review, missing dependencies and reimport outcomes while Asset remains the durable owner.
- **Runtime Watch** is visibly Play-only observation. It cannot edit Data or authored Scene state.
- **Performance** uses the R11 evidence vocabulary and never displays uncalibrated values as passing.
- **History** lists committed authored commands and receipts. It distinguishes undoable actions, checkpoints, Play reviews and non-mutating inspections.

Opening the drawer does not steal focus when triggered by a background finding. The status announces the change and lets the creator open it. User activation moves focus to the selected tab heading or requested Problem.

## Selection, navigation and location model

The shell maintains separate concepts:

- **Route:** domain and named view.
- **Primary selection:** one typed authored resource inspected now.
- **Secondary selection:** additional same-context resources for batch work.
- **Runtime selection:** disposable object observed during Play, clearly labelled Runtime and never substituted for authored identity.
- **Focus:** current keyboard target, which is not changed merely because selection updates programmatically.

A normal selection updates the Inspector and browser highlight but does not open a new document until the interaction convention says so. **Locate** performs a governed resolve by typed ID, switches to the owning domain/view, selects the resource, then focuses its heading. Browser Back/Forward returns through meaningful routes and resource IDs, not every field selection.

Cross-domain references render as links with owner chips, for example `Asset · HeroCharacter` or `Data · WeaponStats`. Activating one preserves a return trail: the breadcrumb offers **Back to [origin]**. If a reference is stale, show its exact typed ID, the expected type and **Open Problems**; never bind by display name.

## Command palette and global search

`Ctrl/Cmd+K` opens a centered, non-modal command palette labelled **Search or run a command**. It searches:

1. available commands in current context;
2. views and settings;
3. Project resources by name or full typed ID;
4. help topics, visually separated from actions.

Results show name, category/path, shortcut, availability and a plain description. Destructive commands carry a visible warning and still require their normal review; the palette is not a confirmation bypass. Unavailable commands may appear only when the reason and next action are useful, such as `Build standalone game — unavailable: 2 blocking Problems` with **Review Problems**. Unimplemented placeholder commands do not appear.

Arrow keys navigate, Enter runs/opens, Escape closes, and focus returns to the invoker. Query text is session-only. Recent commands exclude sensitive resource names where privacy policy requires it and never enter the portable Project.

Command IDs, not English labels or key strings, own shortcuts. Shortcut conflicts have scoped resolution. Text editing, browser and operating-system reserved combinations win. A searchable **Keyboard shortcuts** screen supports reset and conflict review.

## Undo, history, drafts and receipts

Undo/Redo apply to committed authored commands in the current Project, across domains when the underlying transaction is cross-domain. The menu states domain and resource, for example `Undo Scene · Place OakTree`. An operation is disabled with a reason if its revision fence or external effect makes reversal unsafe; Axiom does not pretend all history is reversible.

Draft editing has three visible phases:

1. **Editing** — local fields or tool gesture not yet accepted as authority.
2. **Review** — exact resources, fields, references, side effects and blockers are shown.
3. **Committed** — receipt and new revision are published; Undo appears only if the contract supplies it.

Cross-domain changes never masquerade as a single-field save. Review groups changes by Game, Scene, Asset and Data, shows stable IDs, then commits atomically or changes nothing. A stale preview offers **Refresh review**, not automatic retry. Capability approval or Project adoption similarly never resumes the originating command; the creator re-previews and explicitly continues.

The ordinary UI calls receipts **Activity details** or **History details**, while the technical receipt ID and **Copy receipt ID** remain available. This preserves precise agent communication without forcing protocol vocabulary into every toast.

## Play states and reviewed changes

The global Play control has context-aware choices:

- **Play from Start**;
- **Play Current Scene** when a Scene is resolved;
- **Play from Here** only for tools with an approved deterministic entry contract;
- recent Play configurations.

The primary Play state machine is:

`Checking → Starting → Playing → Paused → Stopping → Stopped`, with explicit `Blocked`, `Failed` and `Recovering` outcomes. The top bar changes to a high-contrast Play strip showing **Pause/Resume**, **Stop**, current entry Scene and elapsed time. Domain authoring remains inspectable where safe, but controls that could imply editing the running fork are labelled or disabled with explanation.

Runtime selections have a **Runtime** badge. Any capturable changes collect in **Play changes**, never directly in authoring. Stop opens no dialog when there are none. When changes exist, a persistent **Review Play changes** action lists each supported change by authored target ID and excludes unsupported runtime state with reasons. The creator checks individual changes, previews current revisions, and activates **Apply selected changes**. Stale items require refresh; rejected or discarded changes cannot silently return.

Closing the application during Play follows the same Stop/isolation contract. A crash never promotes Play state to authored truth.

## Build states

**Build** opens Game › Build & Export rather than immediately writing output. The page is a short guided flow:

1. **Readiness** — target-specific blocking Problems, warnings and last verified build.
2. **Destination** — standalone output location and optional separate `.axiom2` source copy.
3. **Review** — Project revision, entry Game/start Scene, target, capabilities, licenses, estimated size and storage confidence.
4. **Build** — named phases in Tasks with safe cancellation semantics.
5. **Verify** — integrity and smoke outcomes.
6. **Complete** — **Run game**, **Open output folder** where supported, **Copy build details**, and **Build again** only through a fresh review.

States are `Not checked`, `Checking`, `Ready`, `Blocked`, `Building`, `Cancelling`, `Verifying`, `Complete`, `Failed`, and `Cleanup needed`. A prior good build remains clearly available after a later failure. Output and editable source are visually and semantically separate. The shell never calls runnable output a Project or suggests it can be reopened for editing.

## Empty, loading, offline, read-only and failure states

Every main region has a meaningful state that preserves orientation.

### Empty Project/domain

- Game: **Shape what the player does** — actions **Choose start Scene**, **Set up controls**, **Create game flow**.
- Scene: **Build a place to play** — actions **Create Scene**, **Open Scene**, **Place an Asset** when a Scene exists.
- Asset: **Add reusable game content** — actions **Import**, **Create blockout**, **Blender options**.
- Data: **Add the information your game uses** — actions **Create table**, **Create record**, **Add translations**.

An empty state explains the outcome of the first action in one sentence. Samples/templates are secondary and never displace New/Open.

### Loading and background work

Skeletons preserve layout only when content is expected within a short bounded interval. Longer work names the phase and appears in Tasks. Keep known resource names and IDs visible during refresh. Never replace the entire app with an indefinite spinner.

### No search results

State the active query/filter and offer **Clear filters**. Preserve the domain creation action. Do not imply the Project has no content.

### Read-only and storage unavailable

A persistent status states why editing is unavailable and what remains safe: browse, inspect, Copy ID, search, Play from accepted authority where possible, and copy diagnostics. Do not disable the whole application without explanation. **Save a copy** appears only when a valid `.axiom2` candidate can be reviewed.

### Failure

Show what failed, what was preserved, and the safest next action. The default pattern is:

`Could not [action]. Your [accepted Project/import/build] is unchanged.`

Then provide **Review Problem**, **Try again** only when retry is safe and fresh, **Copy diagnostic**, or **Choose another destination**. Raw stacks and source paths do not enter creator text.

### Missing or stale target

Keep the typed ID visible: `Entity AX-ENT-… is not present in this Project revision.` Offer **Copy ID**, **Browse Scene**, and **Open Problems**. Never substitute a similarly named resource.

## Quality-of-life behavior

- Universal Copy ID on every durable resource header, list context menu and reference picker.
- **Reveal in browser** and **Find usages** keep navigation bidirectional.
- Recent resources are per Project and local presentation only; pinning is available.
- Browser filters, pane placement and tab restoration are remembered by typed IDs, separately from portable authored content.
- Contextual creation carries safe context: **Create child Entity** knows the parent; **Place in Active Scene** knows Scene and Asset, but still previews the transaction.
- Drag/drop always has a keyboard/menu equivalent and a visible ghost/review before durable placement or import.
- Numeric fields accept expressions and unit suffixes only where the parsing contract is validated; the displayed canonical value follows commit.
- Batch rename, reimport, reference replacement and deletion show affected counts and exact stable IDs before commit.
- Toasts acknowledge success briefly but never contain the only copy of an error, receipt or recovery action. Important outcomes remain in Problems, Tasks or History.
- First-use hints are dismissible device preferences and link to the relevant command. They do not alter Projects or recur after every update.
- **Reset layout** previews which presentation preferences are reset and never touches authored content.

## Accessibility contract

The shell must pass without relying on bespoke canvas semantics for core navigation.

- Landmarks: banner/Project bar, navigation/activity rail, complementary/context browser, main/document, complementary/Inspector, and named bottom drawer.
- One visible `h1` names the current Project or projectless utility; views and resources follow a logical heading hierarchy.
- Domain rail and document tabs use correct tab semantics only when their panels behave as tabs. Trees, listboxes, grids, toolbars and menus use their respective keyboard patterns rather than generic clickable containers.
- A **Skip to document** link and **Skip to Problems** appear on keyboard focus. Focus indicators remain visible at high contrast.
- Status announcements are concise and deduplicated. Progress updates are throttled; completing or failing is announced immediately. Validation associates errors with fields and also provides a summary.
- Colour never carries selection, severity, dirty, Play or Build state alone. Icons have text alternatives; decorative icons are hidden.
- Targets are at least 24 CSS px and 44 px in touch/coarse-pointer layouts. Hover-only controls appear on focus and remain available through menus.
- At 200% and 400% zoom and down to 320 CSS px, there is no page-level two-dimensional scrolling. Data tables and timelines may have labelled local scrolling plus an equivalent record/form or list view.
- Logical start/end placement supports RTL. Graphs, timelines and 3D transforms keep domain-correct axes while surrounding UI mirrors appropriately.
- Reduced motion removes pane animation, selection fly-to and ornamental transitions. It does not change authored animation or game simulation unless Play accessibility settings explicitly request it.
- Screen-reader alternatives exist for Scene hierarchy, graph routes, performance charts, timelines and viewport selection. Canvas-only editing always has an operable structured list/form route.
- Keyboard shortcuts are discoverable, remappable where safe, and disabled during incompatible text entry or composition.

## Responsive layouts

### Wide desktop (>= 1280 CSS px)

Rail, browser, document and Inspector may coexist. Browser and Inspector use bounded resizable widths. The bottom drawer resizes vertically and cannot reduce the document below its useful minimum; past that point it becomes an overlay with explicit close.

### Compact desktop/tablet (768–1279 CSS px)

Rail may collapse to icon + accessible label. Browser and Inspector become mutually exclusive side panes toggled from the document header. Switching them preserves selection and focus. Project-bar actions group into Play, Build and overflow without changing command availability.

### Narrow/reflow (< 768 CSS px or high zoom)

The semantic order is Project bar, domain navigation, view/resource header, document, then contextual controls. Browser and Inspector are full-height drawers or full-width routes. Domain navigation remains directly reachable; it must not be buried below Project settings. Breadcrumb shows current resource with a **Show path** menu. Play/Stop stays persistent; Build remains in overflow and Game › Build & Export. The bottom drawer becomes a full-width sheet with named tabs.

Viewport gestures receive explicit Select/Move/etc. controls sized for touch, but all durable changes remain possible from hierarchy/Inspector forms. Do not force simultaneous viewport and Inspector visibility.

Responsive changes preserve route, selection, draft and scroll anchor by semantic IDs. They do not move keyboard focus unless the currently focused control is removed; then focus goes to its pane toggle or section heading.

## Global versus local ownership matrix

| Concern | Shell/global owner | Domain/local owner |
|---|---|---|
| Project name, save/recovery, `.axiom2`, checkpoints | Project bar/status | Project Settings supplies forms |
| Domain switching and route history | Activity rail/router | Domain defines valid views and Locate targets |
| Resource selection protocol | Shared selection service | Browser/editor supplies typed selections |
| Resource identity header | Shared component and commands | Domain supplies type, name, ID, status and actions |
| Inspector frame/multi-select rules | Shared Inspector host | Domain supplies sections and validated fields |
| Search/command palette | Shared palette | Domain registers context and availability, not DOM callbacks |
| Undo/Redo/History | Shared transaction history | Commands declare ownership, description and reversibility |
| Problems/Tasks/status announcements | Shared drawers | Commands project stable findings and progress |
| Play lifecycle and isolation | Global Play strip | Game supplies entry policy; Scene may supply current entry context |
| Build lifecycle | Global entry and Tasks | Game › Build & Export owns guided configuration |
| Pane/tabs/layout preferences | Shared editor-local presentation | Domain may provide bounded view metadata |
| Authored data | Never owned by shell | Game/Scene/Asset/Data documents only |

## Migration from the current shell

The present implementation already proves useful patterns: a four-item rail, command search, Problems, project status, Scene hierarchy, Inspector, isolated Play review and Asset/Data tools. R3 should extract and normalize these rather than clone them.

Migration requirements:

- Public route tokens become `game`, `scene`, `asset`, `data`; bounded read compatibility maps only `world → scene` and `assets → asset`.
- “World inspector/documents/settings” becomes Scene language. Existing stable Scene/Entity identity is preserved; text replacement is not an identity migration.
- Play controls move from the Scene-side `editor-shell` to the global Project bar/Play strip while preserving isolation and reviewed Apply receipts.
- The monolithic disclosure control panel is split by the ownership matrix. A missing domain tag is not evidence that a feature is dead.
- Existing projectless Asset Viewer remains a clearly projectless **Quick Asset Preview** until parity and retirement evidence exist.
- Problems, capability requests, readiness, authority status, diagnostics and recovery remain shared surfaces even if presentation changes.
- Layout migration stores user/device preference, Project-local presentation and session-only state separately. No layout state enters `.axiom2` authored truth or standalone closure.
- Restored selections use typed IDs only. Missing targets produce one migration summary and no guessed selection.
- Mid-gesture, Play, import publication, Build publication and cross-domain Apply are never automatically resumed.

The first migrated open should say: **Your tools have moved; your game content has not changed.** It lists restored route/selection, preserved drafts, discarded transient state and Problems, then offers **Continue** and **Review migration**.

## Implementation slices

1. **Shell frame:** semantic regions, responsive host, route tokens and local layout ownership; no domain feature movement yet.
2. **Shared identity and selection:** resource header, Copy ID, Locate/return trail, Inspector host and typed missing-target state.
3. **Shared command surfaces:** palette registry, availability reasons, global status, receipts/History and shortcut ownership.
4. **Problems and Tasks:** persistent bounded drawers, Focus/Locate behavior, progress/cancellation states and announcements.
5. **Play extraction:** global Play entry, Play strip, runtime selection badges, review/apply flow and crash isolation.
6. **Build extraction:** Game Build route, readiness, destination/review/progress/verify states and Tasks integration.
7. **Domain browser migration:** Game, Scene, Asset and Data route trees; remove placeholder cards only as real views land.
8. **Legacy panel retirement:** migrate each control through the R12 route-or-retire record, then archive bounded owners with restore evidence.

Each slice must keep the existing accepted authority usable. There must never be two enabled UI commands that mutate different stores for the same creator action.

## Acceptance journeys

1. Create/open a Project, move through all four domains, return to exact resources, Save and reopen with no authored mutation from layout restoration.
2. Select and rename a Scene Entity, Asset and Data record; Copy ID before/after and prove identity does not change.
3. Use Locate and Back across Asset placement, Scene instance, Game reference and Data record, including a stale target.
4. Complete a workflow with keyboard only: create Scene, import Asset, place it, configure a Game reference, add Data, inspect Problems, Play, review changes and Build.
5. Exercise command palette commands, unavailable reasons, destructive review, shortcut conflicts, Escape and focus restoration.
6. Commit single-domain and cross-domain edits, inspect History/receipt, Undo/Redo where valid, and prove stale review never retries automatically.
7. Run Play from Start and current Scene, select runtime/authored objects, Stop with and without changes, review/apply selected supported changes, discard others and crash/reopen without state leakage.
8. Build a standalone through readiness, destination, cancellation before publication, success, later failure with prior build retained, and optional separate source copy.
9. Trigger validation, import, storage, stale-reference and Build failures; prove accepted authority remains usable and every state names what was preserved.
10. Verify empty domain versus no-filter-results, loading, offline/read-only, missing target and recovery states with screen reader and keyboard.
11. Run at wide desktop, compact desktop, 320 CSS px, 200%/400% zoom, touch/coarse pointer, high contrast, reduced motion, LTR and RTL without loss of commands or page-level two-dimensional scrolling.
12. Migrate `world`/`assets`, old disclosure/layout preferences and missing selections; verify one-time explanation, semantic focus, typed-ID restoration and no old invisible controls.

## Definition of done for R3 shell

R3 is complete only when the shared shell is the sole production host for the four canonical routes; global and local ownership follows the matrix; resource identity/selection/Inspector behavior is uniform; command palette, Undo/History, Problems, Tasks, Play and Build states use validated commands and receipts; all empty/loading/error/read-only states are implemented; keyboard, screen-reader, reflow, touch, contrast, reduced-motion and RTL evidence passes; route/layout migration preserves typed identity without authored mutation; and every displaced legacy control has a tested new route or governed retirement record.

