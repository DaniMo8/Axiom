# R6 Game workspace creator UX design

Status: rewrite design; no production or approval authority  
Date: 2026-08-24  
Scope: creator-facing Game workspace, shared UI/agent interaction model, and its relationship to Scene, Asset, Data, Play, Problems, Project Settings, and Build

## Product decision

The Game workspace answers three creator questions in order:

1. **What is the player meant to experience?**
2. **Does that experience work from beginning to end?**
3. **Is it ready to share or ship?**

It must feel like a guided game-making tool, not a collection of engine subsystems. The permanent navigation is:

1. **Overview**
2. **Flow**
3. **Players & Controls**
4. **Objectives**
5. **Events & Triggers**
6. **AI**
7. **Combat**
8. **Physics Rules**
9. **HUD**
10. **Audio**
11. **Cinematics**
12. **Build & Export**
13. **Project Settings**

Use the short label **AI** in navigation and the explanatory heading **AI behaviours** in the document. Use **Physics Rules**, never “physics world”; bodies, colliders, joints and trigger volumes are edited in Scene, reusable collision shapes and physical materials in Asset, and numeric tuning may come from Data. Use **Events & Triggers** because creators understand an event as “something happened” and a trigger as “when this is true, do these things.” Do not expose “runtime,” “program,” “DAG,” “owner,” or “facade” in ordinary creator language.

All pages use the shared shell: Project bar, Game browser, document header, editor canvas, contextual Inspector, Problems/Tasks drawer, History, and global Play strip. A document header presents human name first, type and validation second, and the full stable typed ID in visible selectable text with **Copy ID**, **Find usages**, and **Locate references**. Names can change; IDs cannot.

## First-run journey

New Project opens Overview with one short setup path, not thirteen empty pages:

1. **Choose a starting point** — Blank, First-person, Third-person, 2D platformer, Top-down adventure, Strategy, or Narrative. A template is a reviewed composition of ordinary Game/Scene/Asset/Data documents, never privileged hidden code.
2. **Choose the first Scene** — create a starter Scene or select an existing Scene by name and visible Scene ID.
3. **Choose how the player controls the game** — Keyboard & mouse, Controller, Touch, or Point & click. The choice creates editable semantic actions and accessible alternatives.
4. **Choose the first goal** — Reach a place, Collect items, Defeat targets, Survive, Score points, Complete dialogue, or No objective yet.
5. **Play the first loop** — a readiness preview explains anything missing, then **Play from start** uses an isolated fork.

Each step previews exactly what will be created across domains and uses one reviewed transaction. Cancel creates nothing. Failure names the failed step and what remains unchanged. The checklist can be dismissed and reopened; it never becomes authored game truth.

Templates must stay editable and honest. They show every created resource, stable ID, dependency, capability requirement, and fallback. A template may suggest optional Assets but cannot silently download, overwrite, or adopt capabilities.

## Overview

Overview is the calm home page and the only page that summarizes the whole playable experience. Its top region contains:

- **Play from start** as the primary action;
- **Play current Scene** as a secondary action when a Scene is active;
- start Scene picker with thumbnail, name, full Scene ID, validation, and **Open in Scene**;
- readiness state: Ready, Needs setup, Has warnings, or Blocked;
- current quality target and platform family;
- Save state and last successful standalone build.

Below it, use four cards in semantic reading order:

- **Make it playable:** player, controls, start Scene, camera, first route.
- **Make a game loop:** objective, success/failure, event connections, ending or continuation.
- **Make it understandable:** HUD feedback, captions, pause/menu and input alternatives.
- **Make it shareable:** readiness, tested devices, performance budget, last build and Build action.

Checklist rows state an outcome, not a subsystem: “The player can move,” “The game explains the current goal,” “Winning leads somewhere.” Each row has status, plain-language reason and one action. Optional rows are labelled Optional. A completed row may open the responsible resource; it does not vanish.

Recent work is stable-resource based and grouped by Game/Scene/Asset/Data, with **Back to previous location**. The last Play card shows start source, duration, Problems, applied/discarded runtime changes, and receipt. The last Build card shows target, exact Project revision, output location label, verification result, and **Open results**. Missing history is an empty state, not an error.

## Shared document pattern

Every Game editor follows the same progression:

1. **Choose or create** a resource from the bounded browser.
2. **Describe the intent** using plain-language fields or a guided recipe.
3. **Preview changes** with Before/After, affected resources, Problems and fallbacks.
4. **Apply** through the validated command shared with agents.
5. **Try it** using side-effect-free simulation or isolated Play.
6. **Review evidence** through Problems, History and the exact receipt.

Unsaved drafts are visually distinct from applied authority. Leaving a dirty document offers **Apply**, **Discard draft**, or **Stay**; it never silently commits. Stale previews disable Apply and say what changed, then offer **Refresh preview**. Approval or adoption of a requested capability never automatically retries a creator action.

The Inspector describes the selected Game resource and its references, not internal runtime objects. Its consistent sections are Summary, Identity, Rules/Properties, Connections, Accessibility, Validation, and Advanced. Advanced is collapsed by default but remains searchable. Multi-selection exposes only safe common operations and names the number of affected stable IDs.

## Flow

Flow shows how Scenes, endings, menus and checkpoints connect. It uses one authoritative document with two equal views:

- **Map** — spatial graph optimized for understanding relationships.
- **List** — complete structured, virtualized, keyboard and screen-reader authoring view.

The Map is never the only way to perform an action. Map and List share selection, filters, ordering, Problems, draft and command receipts. Switching views preserves selected Route ID, focus intent, zoom/list anchor and Inspector state.

Scene cards show thumbnail, name, full Scene ID, start marker, reachability, loading state and validation. Route connections show full Route ID, source, destination or ending, concise condition, priority, loading policy and failure/rollback policy. Connections use creator language such as **When**, **Go to**, **Load**, and **If loading fails**.

Map keyboard behavior: Tab enters/leaves the graph controls; arrow keys move among connected items; Enter selects; Space opens actions; Delete opens reviewed removal; `F` frames selection. A **Show selected in List** control is always available. Reduced motion disables animated layout. Node positions are presentation preferences and never affect route semantics.

List groups Routes under their source Scene with columns When, Destination, Loading, Failure handling, Status, and ID. It supports the entire create, duplicate, reorder/priority, reconnect, disable and delete workflow without drag. Dragging a connection has **Connect from fields** parity.

**Simulate flow** takes an explicit start Scene and editable sample Data values, then returns a bounded step trace: condition result, selected route, would-load, would-rollback, stop reason. It does not load Scenes, fire Events, change Data, play Audio, mutate Play, or publish effects. **Play from selected Scene** is a separate isolated Play action.

Problems cover missing start/destination, unreachable Scenes, ambiguous equal-priority routes, impossible conditions, cycles without an exit, incompatible loading, and absent rollback/fallback. Every Problem targets a Scene or Route ID and focuses it in both views.

## Players & Controls

Organize this page around player intent rather than devices:

- **Players** — player profiles and controller/camera pairing;
- **Actions** — Move, Look, Jump, Interact, Pause and creator-defined semantic actions;
- **Bindings** — keyboard, mouse, controller, touch, switch and alternative inputs;
- **Feel** — sensitivity, inversion, dead zones and response curves;
- **Test controls** — live semantic values with explicit device-evidence status.

A guided **Add playable character** flow chooses a player profile, controller style, Scene camera reference and required actions. It previews which Game resources are created and which Scene camera is referenced. Camera selection uses name plus full Scene/Entity IDs and **Open in Scene**; it never guesses by name.

Binding capture is optional. Every binding can also be chosen from a searchable, keyboard-operable descriptor picker. Capture has a visible countdown, Cancel, timeout, ignored-noise explanation and pointer-release cancellation. It never persists browser device index or raw device identity.

Conflict language distinguishes **Alternative for the same action**, **Used by another action**, and **Only overlaps in another context**. Resolve offers replace, keep as alternative, change context, or cancel with an exact preview. Dead zones visually compare raw and processed curves but state where processing occurs; Axiom must not silently apply it twice.

**Test controls** is read-only and labels device states Tested, Connected but not tested, Emulated, Blocked, or Unsupported. It never upgrades presence to compatibility. Runtime player remaps are displayed as a Data/save-profile overlay, while authored defaults remain Game authority. **Reset player override** targets the owning Data record through a reviewed cross-domain command.

## Objectives

Objectives answer “What is the player trying to achieve?” The default view is an ordered outline with optional parent/child goals. Each row shows name, full Objective ID, initial visibility, success/failure summary, HUD visibility and validation. Supported states use friendly labels Hidden, Available, Completed and Failed while the technical mapping remains inspectable in Advanced.

Create Objective begins with recipes: Reach a place, Collect, Defeat, Survive, Score, Keep something safe, Complete dialogue, Composite goal, or Custom conditions. A recipe creates ordinary conditions and outcome effects shown before Apply.

The document has four sections:

- **Goal:** description, category, optional parent and start state.
- **Becomes available when:** activation conditions.
- **Completed/failed when:** exact conditions and progress source.
- **Then:** next objective, Event, route/ending intent, HUD/audio/cinematic feedback.

Cross-links display the full target ID and owning domain. Gameplay completion is authoritative; HUD, Audio and VFX are feedback only. An outcome preview lists ordered authoritative effects separately from cosmetic feedback.

**Simulate objective** evaluates explicit sample values and presents a no-effect explanation tree. **Try in Play** watches the selected objective and causal trace in the isolated fork. Problems include unreachable objectives, no completion path, contradictory terminal conditions, missing Data references, recursive immediate dependencies, hidden goals with required progress, and outcomes pointing to missing resources.

## Events & Triggers

Use two creator concepts:

- **Event:** a typed fact that happened, such as Player defeated target or Objective completed.
- **Trigger:** “When these conditions are met, perform these ordered actions.”

The default **Rules list** is the complete editor. An optional **Connections map** visualizes Event → Trigger → Action relationships with exact list parity. Do not force creators to author a general-purpose node graph.

Create Rule uses a sentence builder:

**When** [event/change/condition] **and if** [conditions] **then** [ordered actions] **once / whenever / after cooldown].

Conditions are typed blocks with All/Any/Not groups and searchable Data/Objectives/Event references. Actions come from a closed catalog: update Data, change Objective, send typed Event, enable/disable Trigger, request Scene transition, choose ending, request authoritative combat action, or request cosmetic HUD/Audio/VFX/Cinematic feedback. Arbitrary scripts and arbitrary method names are not options.

Each Trigger shows Trigger ID, enabled scope, read dependencies, rearm/cooldown, execution ceiling and effect order in progressive disclosure. Reordering effects is accessible through Move up/down as well as drag. Immediate cycles are blocked with the exact cycle path; delayed cycles are visibly labelled **Uses previous step**.

**Explain this rule** presents the latest Play causal trace in plain language with tick, parent cause, evaluated conditions, staged effects, outcome and truncation notice. **Simulate** consumes explicit immutable sample inputs and publishes no effects. Problems distinguish invalid rule, unreachable trigger, missing reference, immediate cycle, excessive cascade, ambiguous scene/ending intent and cosmetic-to-authoritative dependency.

## AI

AI is organized by **Agent profiles**, **Behaviours**, **Perception**, **Navigation & movement**, and **Debug in Play**. A first-use wizard offers Guard/patrol, Chase and return, Friendly follower, Ranged enemy, Melee enemy, Civilian wander, and Custom. Templates create readable ordinary records and disclose required Scene navigation, Assets and Data tuning.

Behaviour editing uses an accessible **States list** as authority and an optional **State map** for comprehension. Each state has a stable State ID, purpose, entry/exit actions and ordered transitions. The list supports every create/connect/reorder action. Conditions and actions use the same typed closed catalogs as Events, but AI decision authority stays separate from cosmetic effects.

Agent profiles define capabilities such as radius, height, step, slope, speed, turn, avoidance and allowed traversal areas. Scene owns walkable intent, links and obstacles; Data may own area costs/faction modifiers; Asset owns derived navigation products. The AI page shows those references with IDs and Locate actions, plus stale/missing bake status. **Open Navigation in Scene** is the repair route.

**Simulate decisions** steps immutable sample observations through the behaviour without moving an Entity or firing effects. **Debug in Play** shows selected state, transition reason, target, requested path, path status and causal history as read-only runtime information. It can highlight the owning Scene Entity by stable ID but never persists runtime handles.

Problems include unreachable states, no fallback transition, transition ambiguity, missing agent profile/navigation support, impossible perception range, unbounded loops, absent path fallback and behaviour references to missing Data/Assets/Events.

## Combat

Combat starts with a guided loop: **Who can act? What can they do? What can be hit? What happens on a hit? How does combat end?** Navigation groups Combatants, Actions, Damage & health, Teams & targeting, Reactions, and Debug.

Combat Action recipes include Melee, Projectile, Hitscan, Area, Heal, Block, Dodge and Custom. Each creates an editable contract: input/Event, wind-up, active/recovery timing, target rules, authoritative hit/damage effects, resource/cooldown costs, animation/audio/VFX feedback and interruption policy. Reusable animation/audio/VFX/model content is selected from Asset; placed sockets/origins are Scene references; damage/team/stat tables are Data references.

The editor visually separates **Gameplay result** from **Feedback**. Cosmetic particles, renderer visibility, Audio or camera shake cannot produce hits or damage. Hit preview shows ordered validation: initiator → eligibility → target query → hit receipt → damage/effect receipt → feedback request.

**Test calculation** evaluates selected sample attacker/target Data and returns a deterministic breakdown without changing state. **Combat sandbox in Play** uses an isolated Scene fork and presents hit, damage, cooldown and objective/event traces by stable IDs. It offers no “Apply runtime damage” operation.

Problems cover missing stats/actions, circular damage effects, friendly-fire ambiguity, no target filter, invalid timing, unbounded target count, authoritative dependency on cosmetic feedback, missing fallback animation/media and absent death/outcome route.

## Physics Rules

Physics Rules contains only cross-scene policy:

- simulation step and time scaling policy;
- gravity profiles;
- collision layer/mask matrix;
- controller rules;
- solver and sleep limits;
- continuous collision policy;
- trigger/event policy;
- quality/platform fallback.

The collision matrix has complete table and rule-list parity. Cell toggles show both layer IDs, consequence and affected Scene count. Bulk edits preview every changed pair. Touch and keyboard users edit a pair form; the matrix is never the only interaction.

Plain-language links route instance work to **Open Physics in Scene**, reusable colliders/materials to **Open Asset**, and numeric surface/damage tuning to **Open Data**. No Physics Rules control mutates placed bodies or collider Assets.

**Estimate impact** reports affected Scenes, bodies, controllers and Build targets from immutable indexes. **Try in Play** overlays authored policy versus active quality/device projection; runtime contacts, impulses and handles are read-only. Dangerous changes such as fixed-step, layer deletion or solver-limit reduction require affected-resource review and rollback strategy.

Problems include orphaned layer references, asymmetric policy where unsupported, incompatible controller profiles, unstable budget estimates, unsupported target fallback and attempts to persist runtime physics state.

## HUD

HUD is a visual document editor with an always-available structured **Outline** and **Properties** alternative. Preview contexts include target aspect ratio, safe area, text scale, locale, input method and state. Preview is renderer-neutral and never the only editable representation.

Create HUD begins with gameplay recipes: objective tracker, health/resource, score, interaction prompt, reticle, subtitles/captions, pause menu, dialogue choices and touch controls. Widgets have stable Widget IDs visible in the header/outline. Bindings use typed pickers for Game/Data/Objectives/input prompts and state what happens when data is absent.

Responsive rules use constraints, anchors, min/max sizes and named layout states rather than per-device copies. Focus order has a list/editor with sequential and directional paths, trap detection, default focus and restore behavior. Localization preview covers fallback, pseudo-locale, expansion, RTL and missing placeholders. Safe area, contrast, text scale, reduced motion and non-color cues are first-class checks.

Play preview consumes isolated runtime values. Applying a Play value to HUD is only possible for supported authored properties through reviewed diff; live score/health and focus handles never become authoring data.

## Audio

Audio is organized around **Buses**, **Snapshots**, **Rules**, **Captions**, **Voice limits**, and **Preview**. Reusable clips and sound definitions remain Assets; Scene owns placed emitters/zones; Game owns when sounds play, bus policy, priorities, accessibility and cross-scene music/state.

The Bus view uses a readable tree plus flat list parity. Rows show Bus ID, parent, level, mute/solo preview, effects reference and budget. Snapshot comparison presents changed values as a table. Rules use “When [typed Event/state], play/change [Asset/bus/snapshot]” and disclose authoritative cause versus cosmetic response.

Every meaningful spoken or information-bearing sound can link a caption/localization record. The page reports missing captions, overlapping reading load, speaker, duration and non-speech cue. Preview provides caption display and loudness/priority information; it must not claim physical-device or surround compatibility that was not tested.

Voice budgets show maximum concurrent voices, priority, stealing/fallback and platform estimates. Failure preserves the last accepted mix. Audio unavailable fallback is honest: captions/visual cues remain where authored, but Axiom does not claim audio was heard.

## Cinematics

Cinematics combines a sequence browser, multitrack timeline, structured track list, Preview and Inspector. Tracks include Shots, Scene cameras, Animation, Audio, Events, HUD/letterbox and optional cosmetic VFX. Every Sequence, Track, Clip and Key exposes a stable typed ID.

Timeline gestures have complete form/list equivalents: add clip, set start/duration, move, trim, split, reorder track, change blend and delete. Keyboard users can move by exact time increments; timecode is always editable text. Zooming does not change values. Reduced motion affects editor animation, not authored timing.

Camera clips reference Scene camera entities by Scene/Entity IDs; animation/audio/VFX clips reference Asset IDs. Cinematic activation and sequencing remain Game authority. Missing references keep the sequence inspectable, mark the affected clip and provide Locate/Replace; they never silently retarget by name.

Preview is isolated, scrub-safe and labels side effects as suppressed. Event tracks display whether an event is preview-only, cosmetic or authoritative; authoritative effects are not committed while scrubbing. Safe-frame, captions, localization, flashing/motion warnings and skip policy are visible. **Play sequence in context** runs inside isolated Play.

## Project Settings and Build & Export

Project Settings remains under Game navigation because creators look there for the playable product, but Project is the coordinating container rather than a fifth authoring domain. Settings groups General, Entry & startup, Display, Input & accessibility, Saving & privacy, Build defaults, and Capabilities. Capability pins show exact IDs/versions and status; candidate code is never selectable.

Build & Export follows the already selected creator sequence: **Readiness → Target → Contents → Destination → Build → Results**. It offers Web folder and budget-qualified Single HTML honestly, separates runnable output from optional source copy, shows reachable Game/Scene/Asset/Data resources by full IDs, and never publishes a partial generation. A failed build retains the prior verified build. Approval/adoption never automatically resumes a blocked build; the creator reviews a fresh revision-fenced preview.

## Problems, validation and repair

Every editor publishes to the shared Problems surface using stable codes, severity, owning domain, document ID, target ID, plain-language explanation and one or more safe actions. Severity vocabulary is **Blocked**, **Needs attention**, and **Suggestion** in creator UI; technical Error/Warning/Info remains available to agents and diagnostics.

Inline validation appears next to the field and is summarized in Problems; it never relies on color alone. Activating a Problem opens the correct Game page, selects the exact stable resource, focuses the invalid control and establishes a **Back** trail. Cross-domain Problems offer **Open in Scene/Asset/Data**, not embedded duplicate editors.

Repair actions are explicit commands. Destructive repair previews references, affected standalone closure, undo/rollback support and preserved authority. Missing capability offers **View requirement**, **Use fallback**, or **Request capability**. It never offers “run candidate.” Disabled controls remain focusable/readable where needed and always expose a reason.

## Empty, loading, offline and error states

Every page distinguishes:

- **First use:** what this page helps create, one recommended action, templates and Learn more.
- **No search results:** current query/filter, Clear filters, no Create implication unless appropriate.
- **Loading:** named operation and cancellability; retain the last accepted document when safe.
- **Read-only:** why, what can still be copied/inspected, and how to regain editing.
- **Missing reference:** exact missing ID, last known name/type, Find usages, Replace or Remove reference.
- **Stale preview:** what changed and Refresh preview; never apply or retry automatically.
- **Failure:** failed operation, unchanged/preserved state, Problem ID, Retry only when safe, Copy diagnostics.
- **Offline/unavailable adapter:** available local authoring, unavailable integration, honest fallback and queued work only when a durable queue actually exists.

Blank canvases never show a dead empty rectangle. They explain the next creator outcome, while expert users retain Create from the command palette.

## Simulation, Play and authored truth

Use **Simulate** only for pure, no-effect evaluation of an immutable document and explicit sample inputs. Use **Play** for a real isolated runtime fork. The two must be visually and semantically distinct.

In Play, the global strip shows Playing/Paused, start source, elapsed time, selected authored/runtime identity and Stop. Game documents may expose read-only runtime traces beside authored values. Stop discards runtime authority. Supported authorable changes return only through a reviewed Before/Runtime/After selection and the original validated command. Unsupported values explain why they cannot be applied. Runtime IDs, dense handles, contacts, paths, current health, trigger queues and device handles never become durable authored IDs.

## Responsive, touch and accessibility contract

At wide widths, Game browser, document and Inspector may coexist. At compact widths, Browser and Inspector are mutually exclusive drawers. Below 768 CSS px or high zoom, semantic order is Project bar, Game navigation, document header, document, contextual controls, then Problems/Tasks. Navigation remains directly reachable and preserves route, selected stable ID, draft and scroll anchor.

Graph, timeline, matrix, curve and canvas editors all require complete structured list/form alternatives using the same commands and receipts. No durable operation depends on drag, hover, double-click, pinch, precise pointer, color, animation, audio, or simultaneous panes.

Minimum requirements:

- keyboard operation with visible focus, logical order, no trap, Escape behavior and focus restoration;
- target sizing and spacing appropriate for coarse pointer; destructive actions are not adjacent to frequent primary actions;
- screen-reader landmarks, headings, concise accessible names, status announcements and bounded virtualized accessibility trees;
- 200% and 400% zoom without page-level two-dimensional scrolling for ordinary forms;
- high contrast, forced colors, reduced motion, text spacing and non-color validation;
- localization expansion, RTL and locale-aware number/time presentation without changing canonical stored values;
- switch, touch, keyboard/mouse and controller alternatives where a game requires them; untested hardware/assistive technology remains labelled Not tested.

Keyboard shortcuts are discoverable and never override typing. Global Play/Stop and command palette remain shell-owned. Page shortcuts are scoped, configurable where appropriate, and shown in action menus.

## Quality-of-life features

- persistent **Create** menu filtered to the current page, plus global intent search;
- recipe search by outcome (“make a locked door”, “show health”, “enemy patrol”) that previews composed ordinary resources;
- duplicate with new IDs and explicit reference-copy policy;
- Favorites and Recent resources as presentation state only;
- breadcrumbs and **Back to previous location** across typed references;
- Copy name, Copy full ID, Copy reference and Copy receipt as separate labelled actions;
- bulk rename/tag/enable only when it is safe and previewable;
- searchable typed pickers showing type, owning domain, name, full ID, validation and compatibility;
- draft autosave only as recoverable editor state, never silent authority publication;
- contextual examples that insert a draft, not hidden production behavior;
- Undo/Redo and History phrased as creator outcomes and backed by exact receipts;
- optional compact/expert density without hiding validation or IDs.

## UI and agent parity

The UI is a presentation client of the same immutable query, non-mutating preview, explicit apply and receipt boundaries used by agents. Every creator action has:

- stable action ID and target typed IDs;
- exact Project/Game and referenced-domain revision fences;
- availability plus identical plain-language disabled reason;
- preview containing effects, Problems, fallback, affected IDs and reversibility;
- explicit apply with immutable receipt;
- stale, cancellation, failure and reconciliation behavior.

Agents receive the structured projection and codes; creators receive plain-language labels over the same facts. UI-only DOM state, list index, graph coordinates, display name, browser device index and runtime handle cannot become command authority. A visible successful state is not evidence without the matching receipt.

## Recommended implementation sequence

1. Land the Game browser, document identity header, route/selection protocol and Overview shell over existing accepted surfaces.
2. Implement Flow Map/List and no-effect simulation on one Game Flow document.
3. Implement Players & Controls projection and guided player setup using existing semantic input capabilities where lawfully available.
4. Implement Objectives and Events & Triggers together so stable references, condition blocks, causal explanations and Problems are shared rather than duplicated.
5. Implement AI, Combat and Physics Rules with strict ownership links to Scene/Asset/Data and isolated Play debug.
6. Implement HUD, Audio and Cinematics using common responsive preview, typed picker, timeline/list and accessibility infrastructure.
7. Integrate Project Settings and the transactional Build & Export journey.
8. Retire legacy JSON/text-area and scattered diagnostic panels only after every capability has a mapped route and acceptance journey.

Each slice must preserve the existing accepted authority and must not introduce a second enabled writer for the same action.

## Acceptance journeys

1. Start from Blank and a genre template, complete the checklist, Play from start, Save/Open and prove stable IDs and authored content round-trip.
2. Build a three-Scene Flow using Map and List interchangeably, simulate conditions/rollback, resolve an unreachable Scene and verify graph/list/agent parity.
3. Add a player, keyboard/controller/touch alternatives, resolve a contextual binding overlap, test semantic values, pair a Scene camera and retain honest device evidence.
4. Create a multi-stage objective and typed Trigger effects, simulate them with no mutation, then inspect the authoritative causal trace in isolated Play.
5. Create patrol/chase AI using Scene navigation and Data costs, diagnose a stale nav product and prove runtime path handles never persist.
6. Create a combat action with Asset feedback and Data damage, prove cosmetic VFX cannot cause damage, and inspect deterministic calculation and Play receipts.
7. Edit collision rules through matrix and list, review affected Scenes, test quality fallback in Play and preserve placed bodies unchanged.
8. Build localized responsive HUD, captions/audio mix and a skippable cinematic using canvas/timeline and structured alternatives, including RTL, text expansion and reduced motion.
9. Trigger missing references, stale drafts, unsupported targets, unavailable adapters and capability gaps; verify each state names preserved authority and offers safe repair/fallback.
10. Complete the principal workflows at wide desktop, 320 CSS px, 200%/400% zoom, keyboard only, touch/coarse pointer, screen reader, high contrast and reduced motion.
11. Compare UI and agent previews, disabled reasons, Problems and receipts for every consequential editor family.
12. Build a standalone, cancel before publication, fail a later build, retain the prior verified output, and reopen the exact source Project without Axiom-derived runtime state.

## R6 completion evidence

R6 is complete only when all thirteen routes use the shared shell and stable typed identity; graph/canvas/timeline/matrix editors have complete accessible list/form parity; templates and wizards create only disclosed ordinary authored resources; simulation is side-effect free; Play isolation and reviewed apply are proven; cross-domain ownership is enforced; every UI action has validated agent parity and immutable receipts; Problems and all empty/error/stale/read-only states are implemented; responsive, touch, keyboard, screen-reader, localization and reduced-motion journeys pass; Project-v2 Save/Open and migration round-trip; and a project-specific standalone reproduces the accepted Game behavior without editor authority.

