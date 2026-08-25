# R6 Game workspace programmer audit

Status: recovery-safe architecture and implementation design; no governed publication or production mutation  
Date: 2026-08-24  
Primary owner: Game authoring domain

## Outcome

Axiom already has useful approved point capabilities for semantic input, trigger/objective execution, authored Events, AI scheduling and bindings, navigation, physics simulation, HUD layout/data binding, audio runtime, captions, camera shots, scene flow, Play forks, Project queries and standalone compilation. It does **not** yet have one durable Game authoring authority or complete creator editors for Objectives, Events, AI, Combat and Physics Rules. Several current panels compile or replace one small in-memory example; the Game AI and physics coordinators construct demo programs, navigation and bodies internally; the route editor is a JSON textarea; and the HUD editor replaces its previous owner with one widget or binding.

The correct rewrite is not a second gameplay runtime and not one universal graph interpreter. It is:

1. one canonical, versioned **Game document set** in `.axiom2`, containing stable typed identities and cross-domain references;
2. one DOM-free, revision-fenced **Game authoring session protocol** shared by UI and agents;
3. bounded document-kind compilers that reuse the approved runtime authorities;
4. graph, list, form and preview projections over the same immutable query result and selection;
5. isolated Play materialization and deterministic standalone lowering from the exact published Game revisions.

The shared session may safely unify lifecycle, identity, querying, preview/apply, Problems, receipts and undo. It must **not** merge Objective, Event, AI, Combat, Physics, HUD, Audio or Cinematic runtime state. Those remain typed compiler/runtime authorities, connected only by stable IDs and validated receipts.

## Current-state evidence

### Useful approved foundations

| Creator concern | Existing foundations | Honest coverage | Rewrite gap |
|---|---|---|---|
| Overview/readiness | Project/domain query snapshots, Problems, template readiness, reference closure, Play/build readiness | Immutable summaries and stable findings exist | No Game-focused readiness projection or guided setup receipt spanning the Game documents |
| Game Flow | game-flow inbox/routes, Scene handoff, route editor and recovery audit | Intent routing, target Scene validation and decision receipts | No independent Route ID/source Scene/condition/loading/rollback document, graph/list parity or pure simulation |
| Player & Controls | semantic input map/resolver/trace, input UI, controller/camera authoring | Deterministic actions, contexts, remapping and snapshots | No complete Player Profile document tying actions, controller, cameras, accessibility alternatives and spawn/start policy together |
| Objectives | trigger program/runtime, stable Objective state, objective UI/effect authority | Stable objective runtime state and isolated fork/reset | Current coordinator owns two hard-coded objectives/rules; no durable objective definitions, dependency presentation, completion policy, rewards or editor session |
| Events & Triggers | authored Event program/runtime, conditions/effect lanes, causal trace, dead letters, event authoring/debug UI | Bounded schedules, typed lanes, rollback and causal receipts | Current UI authority is separate from a complete Game document and shared revision-fenced commit; Scene trigger-volume references need explicit typed links |
| AI Behaviours | AI state scheduler, authored bindings, perception, navigation and AI graph UI | State/action/transition IDs and stable debug projection | Existing UI compiles only a two-state/self-transition draft; coordinator embeds a demo nav mesh and agent; no reusable behaviour document, parameter schemas or agent-profile binding |
| Combat | combat hit composition/execution, Play combat owner, typed event lanes | Runtime damage/objective/HUD receipts | No authored Combat Rules document/editor for factions, damage channels, health, weapons, cooldowns, targeting, hit policy or Data-backed tuning |
| Physics Rules | physics world/controller/contact/event/replay and Scene physics binding | Deterministic fixed-step physics and diagnostics | Current Game coordinator owns a demo sphere/plane/Scene binding; no global policy document or editor; instance bodies/colliders must stay Scene-owned |
| HUD | HUD data binding/layout/focus and draft UI; dedicated HUD recovery contract | Bounded primitives and single-record previews | No durable multi-widget document, responsive/localized/focus-aware compiler or shared Game commit |
| Audio | seven-bus runtime graph, voice/stream control, clock map, captions and Audio UI | Runtime buses, voice limits, captions and presentation-only rule | Six child buses are hard-coded runtime names; no authored routing hierarchy, snapshots, ducking, accessibility/caption policy or durable Game mix document |
| Cinematics | camera shots/rigs, cinematic sequencer, typed cinematic Event lane | Stable camera shot definitions and activation | No complete Game sequence document joining shots, animation/audio/caption/Event cues with Play-safe scrubbing |
| Project Settings / Build | Project-v2 authority, capability lock, compiled IR and build research | Some settings/query/build planning exists | Settings are not a miscellaneous Game dump; Project settings need a Project coordinator route and typed links to Game quality/input/save policy. Standalone runtime closure is incomplete |

### Authority problems to retire

- `createGameTriggerCoordinator` constructs a default two-rule program and persists runtime state as `axiom.trigger-state`; runtime progress is not an authored Objective/Event definition document.
- `createGameAiCoordinator` constructs demo states, a four-node navigation mesh and one agent. This is useful acceptance scaffolding, not reusable authored Game authority.
- `createGamePhysicsCoordinator` constructs a demo sphere, plane, static triangles and Scene binding. A Game physics editor must never make these placed bodies global policy.
- `initializeGameFlowRouteEditorUi` exposes raw JSON and replaces the catalog before its publication callback completes, so it is not the target preview/atomic-commit boundary.
- `applyAiGraphDraft` compiles a two-state program and mutates the coordinator; it has no Project/Game revision fence or durable receipt.
- `applyHudLayoutDraft` and `applyHudBindingDraft` each compile a one-record array and replace the previous in-memory owner.
- DOM UIs own listeners and useful projections, but DOM state, graph coordinates, selected tabs and preview products are not authored truth.

These components may remain compatibility/acceptance adapters until their replacements pass parity. They are not proof that R6 is complete.

## Domain ownership

The test is: cross-scene player behavior is Game; spatial instances are Scene; reusable content is Asset; structured durable values are Data.

| Concern | Game owns | Scene owns | Asset owns | Data owns |
|---|---|---|---|---|
| Flow | start Scene ID, Route IDs, transition conditions/policy, game modes, loading/rollback intent | Scene documents, portals and spatial entry points | transition overlays/media | campaign flags and condition values |
| Player/controls | player profile, semantic actions, contexts, controller/camera policy, remapping/accessibility policy | player spawn/entity and camera entities | controller/rig/animation/audio resources | tuning, presets and durable player values |
| Objectives | definitions, dependency/state policy, success/failure/reward intents | objective-linked entities/areas via typed IDs | icons/audio/VFX | localized text, counters, thresholds and reward tables |
| Events/triggers | Event IDs, condition/effect programs, scheduling/rearm/cooldown and authoritative causal policy | trigger volumes and entity/portal targets | presentation effect/audio/cinematic resources | flags, values and typed payload schemas |
| AI | behaviour graphs, action policy, agent profiles, abilities, goals and path request/follow/avoidance policy | placed agents, nav areas/modifiers/links/obstacles and spatial targets | reusable rigs/animation sets and derived nav products | blackboard schema, costs, faction and tuning tables |
| Combat | factions, damage channels, hit/reaction/death/rule policy and equipment semantics | combatant instances, collision placement and encounter areas | weapons, projectiles, animation/VFX/audio and physical materials | stats, item definitions, damage/tuning tables |
| Physics | fixed step, gravity, solver/CCD/sleep policy, collision matrix and controller defaults | bodies, colliders, joints, sensors and instance overrides | hulls/meshes/cooked products/physical materials | response/damage/tuning tables |
| HUD | widget tree, responsive/focus policy and typed bindings | optional explicit world target refs only | fonts/sprites/styles/audio cues | localization, value schemas, formatters and settings |
| Audio | bus/routing/snapshot/ducking, caption/accessibility and quality policy | placed sources/listeners/zones and instance sends | encoded audio and reusable mixer/profile resources | captions/localization and optional tuning tables |
| Cinematics | activation, branching and sequence cue policy | camera placements and spatial targets | animation/audio/video/LUT/shot resources | dialogue/captions/branch flags |

Project owns the container transaction, capability lock, target/platform profiles, save/open/history, readiness, Play and Build coordination. It is not a fifth authoring domain. Runtime values, dense handles, caches, graph layout, traces, thumbnails, decoded media and compiled products are derived and never durable authority.

Cross-domain references are `{domain, kind, id}` plus an exact query revision/digest at preview time. Names, array ranks, glTF indices and DOM selectors are never identity.

## Canonical Game document set

Use independent revisioned documents so unrelated edits do not conflict, while one Project transaction may atomically change several when a reviewed command requires it.

| Kind | Format | Primary stable identities |
|---|---|---|
| Game manifest/overview | `AXGAME2` | Game ID, player-profile ID, start Route/Scene refs, quality/input/save-policy refs |
| Flow | `AXFLOW2` | Flow ID, Route ID, condition ID; typed Scene/Data refs |
| Player & Controls | `AXPLAYER2` | Player Profile ID, Action ID, Binding ID, Context ID, Controller Policy ID, Camera Policy ID |
| Objectives | `AXOBJ2` | Objective ID, stage ID, condition ID, outcome/reward intent ID |
| Events | `AXEVENT2` | Event ID, condition ID, effect ID, typed trigger-volume/entity/Data refs |
| AI | `AXAI2` | Behaviour ID, State ID, Action ID, Transition ID, Agent Profile ID, blackboard-field ref |
| Combat | `AXCOMBAT2` | Combat Rules ID, Faction ID, Damage Channel ID, Health Policy ID, Weapon Policy ID |
| Physics Rules | `AXPHYSRULE2` | Physics Policy ID, collision layer ID, collision pair ID, Controller Defaults ID |
| HUD | `AXHUD2` | HUD ID, Widget ID, responsive-state ID, Binding ID, focus-group ID |
| Audio policy | `AXAUDMIX2` | Mix ID, Bus ID, Send ID, Snapshot ID, Duck Rule ID; caption-policy ID |
| Cinematics | `AXCINE2` | Sequence ID, Track ID, Cue ID, Branch ID; typed shot/Asset/Data/Event refs |

IDs are canonical UUIDv7 or the approved stable typed ID representation selected by the v2 Project authority. Rename, reorder, folder movement, reimport and graph relayout preserve IDs. Every resource header and list row displays the stable ID with Copy ID. Deletion requires an exact usage/repair preview.

Project Settings is a coordinator view over Project manifest/target/capability-lock settings and linked Game policies, not another catch-all Game document. Build & Export links to the R10 target/revision-fenced readiness and publisher; it must not implement a second builder inside Game.

## Shared Game authoring session

### Why one protocol is safe

Objectives, Events, AI and Flow need graph and list projections; Combat and Physics need list/matrix/form projections; Player, HUD, Audio and Cinematics mix hierarchy, timeline or canvas projections. All share the same control-plane needs:

- Project/Game/document identity and exact revision;
- bounded immutable queries and stable selection;
- typed reference resolution;
- candidate validation and Problems;
- preview effects and explicit commit;
- canonical receipt/inverse, reconciliation and close.

These can share one protocol without sharing semantics. The session delegates to a document-kind adapter whose compiler produces its own typed artifact. A generic session never executes arbitrary expressions, interprets nodes as universal gameplay, owns runtime state or permits one document kind to masquerade as another.

### Proposed boundary

Descriptive names only; discovery after catalog recovery must select approved equivalents or create governed requests.

```text
openGameAuthoringSession(projectId, gameId, documentId, kind, expectedProjectRevision,
                         expectedDocumentRevision, queryPorts)
  -> GameAuthoringSession

queryGameAuthoringDocument(session, query)
  -> frozen bounded rows/tree/edges/forms + selection keys + revisions

previewGameAuthoringCommand(session, command, expectedDocumentRevision,
                            referencedQueryDigests)
  -> authentic single-use GameCommandPreview

applyGameAuthoringPreview(session, preview)
  -> immutable GameMutationReceipt

reconcileGameAuthoringOperation(session, operationId)
  -> not-started | committed(receipt) | prior-authority | indeterminate(problem)

closeGameAuthoringSession(session)
```

The command is a closed discriminated union, for example `objective.create`, `event.effect.replace`, `ai.transition.connect`, `combat.damage-channel.update`, `physics.collision-pair.set`, never an executable callback or untyped patch. It carries Command ID, Operation ID, exact target IDs, complete candidate fields and expected revisions. Unknown fields, accessors, sparse arrays, prototypes, ambiguous Unicode, non-finite numbers and oversized graphs reject before allocation/publication.

Preview compiles the **complete affected document candidate**, re-resolves every typed reference from exact immutable query snapshots, and returns:

- exact prior/candidate hashes and revisions;
- normalized effects and no-op/changed partitions;
- added/changed/removed stable IDs and affected cross-domain references;
- typed Problems with stable diagnostic ID, code, severity, owner, resource IDs, explanation and repair action;
- Play/build invalidations and capability requirements;
- an authentic, Project/Game/document/session/input-hash-bound, single-use token.

Apply rechecks all identities, revisions, query digests, capability-lock pins and the token, then commits once through the Project v2 journal. Stale means re-preview; there is no implicit rebase or automatic retry. An exception is not evidence of no mutation, so callers reconcile by Operation ID. Undo/redo submit the canonical inverse/forward as new revision-fenced commands.

UI and agents call the same generated Game facade and receive byte/field-equivalent previews and receipts. The UI may maintain ephemeral graph positions, expansion, filters, zoom and tabs, but none can change candidate semantics.

### Projection contract

- One immutable document query drives graph, list, form/Inspector and Problems.
- One selection `{domain:"game", kind, resourceId, documentId, documentRevision}` synchronizes every projection without callback loops.
- Graph-only operations are forbidden. Every create/connect/delete/reorder action has a list/form and keyboard route using the same command.
- Projection order is canonical; virtualization cannot change accessibility count, identity or validation.
- Runtime Watch and traces are separately labelled isolated Play data and are read-only.

## Editor-specific implementation

### Overview

Compose a read-only Game readiness projection from the Game document set, typed reference closure, capability requirements, start route/Scene, input accessibility, unresolved Problems, Play smoke and last target build receipt. Actions such as **Choose start Scene**, **Set up controls** and **Create first objective** route to the owning document and invoke ordinary commands. A green state requires exact current revisions; unknown or stale evidence is not green.

### Game Flow

Implement the already documented `AXFLOW2` graph/list contract: independent Route IDs, source/target Scene IDs, ordered typed Data conditions, priority, transition/loading/cancellation and rollback policy. Compile to the existing route/inbox and Scene-handoff foundations. Pure simulation evaluates explicit fixture values and returns `would-transition|would-block|would-rollback`; it cannot load a Scene, write Data, fire Events or mutate Play.

### Player & Controls

The document joins semantic Action/Binding/Context IDs, device alternatives, remapping rules, player/controller profile and camera policy. Compile input through the approved semantic resolver and controller/camera foundations. Enforce an accessible alternative for required actions, conflicts/context ambiguity, release-all on focus/device loss and deterministic fixed-tick consumption. Scene owns the concrete spawn/entity; Data owns tuning. Preview includes keyboard/gamepad/touch layouts but never captures real input as authored state.

### Objectives

Use an accessible dependency graph plus complete ordered list and form. Objective definitions contain initial state, visibility, stages, typed completion/failure conditions, prerequisites, terminal policy and typed outcome intents. They reference Data localization/counters and presentation Assets but do not embed current progress. Compile definitions into trigger/Event artifacts; runtime Objective state remains in the isolated runtime/save profile. Detect missing refs, unreachable/cyclic dependencies, incompatible terminal paths, unsatisfiable conditions, duplicate rewards and unhandled failure. Objective reset is a Play/debug action, not an authored edit.

### Events & Triggers

Reuse authored Event runtime, typed condition/effect lanes, rollback and causal trace. The editor owns Event definitions, schedule/rearm/cooldown, typed conditions/effects and links to Scene trigger-volume IDs. Scene owns volume geometry. Effects use an allowlisted reversible lane; presentation VFX/audio can consume authoritative receipts but cannot feed gameplay authority. The list is the full graph alternative. Play debugger exposes fired/gated/failed, causal receipts and dead letters keyed by Event/Effect IDs without changing definitions.

### AI Behaviours

Author reusable Behaviour documents and Game agent profiles, not placed agents. States, Actions and Transitions retain stable IDs; actions are typed allowlisted tasks (`patrol|navigate|perceive|interact|combat` initially), with Data-backed parameters and typed Scene spatial targets. Compile candidate scheduler program + bindings + perception/navigation policy atomically before replacing a Play projection. Navigation meshes/walkability remain Scene/derived Asset authority. Validate hierarchy cycles, missing initial state, nondeterministic equal-priority transitions, unreachable states, undeclared blackboard/perception keys, impossible agent abilities and unsupported standalone actions.

### Combat

Create `AXCOMBAT2` list/matrix/form authority for faction relationships, damage channels, health/death policy, hit filtering, cooldown/resource policy, weapon/projectile semantics and typed outcome Events. Numeric stats/items remain Data; weapon/projectile/VFX/audio/animation resources remain Asset; colliders and combatants remain Scene. Compile into existing generic combat effect/execution owners. Combat never mutates HUD directly: it emits an authoritative receipt consumed by Objective/Event/Data and a presentation projection. Problems cover asymmetric faction policy, missing channel handlers, negative/overflow tuning, impossible resource references, presentation-to-authority feedback and deterministic-order conflicts.

### Physics Rules

Create `AXPHYSRULE2` for fixed frequency, time-scale policy, gravity, solver iterations, CCD/sleep defaults, collision layers/matrix and controller defaults. Concrete shapes/bodies/joints/sensors remain Asset/Scene. Compile a policy used when materializing the existing physics world; never create demo bodies in the authoring compiler. Changing fixed-step, collision layer removal or unit scale requires an affected-Scene/save/replay report. Matrix edits are keyboard-operable and express symmetric/asymmetric semantics explicitly. Problems include unsupported platform policy, dangling layer IDs, contradictory pair policy, budget excess and nondeterministic fallback.

### HUD

Adopt the complete recovery contract in `Documentation/HUD_VISUAL_EDITOR_RECOVERY_AUDIT_AND_CONTRACT_2026-08-24.md`: stable multi-widget tree, responsive states, typed Data/localization bindings, safe areas, sequential/directional focus and renderer-neutral previews. Reuse approved HUD primitives as compiler components. Do not claim the current one-widget canvas as completion.

### Audio

`AXAUDMIX2` owns stable authored Bus IDs, parent routing, sends, snapshots, duck rules, voice/decoded budgets, caption/accessibility, reduced-audio and device-failure policy. Compile common/default buses to the approved browser graph; request a new validated materializer if arbitrary authored buses/sends cannot be composed. Scene sources/zones and Asset media stay external. Audio remains presentation-only. Snapshot audition runs in disposable preview audio authority after explicit activation and stops on close; it cannot write gameplay state. Captions are available when audio is muted/unavailable.

### Cinematics

`AXCINE2` is a stable-ID sequence/track/cue/branch document. Tracks reference Scene camera IDs/targets and Asset animation/audio/video/LUT resources; captions/dialogue/branch values are Data; activation policy is Game. Compile to camera-shot, animation, Event and audio presentation lanes with one authoritative sequence clock. Scrubbing is preview-only and must not execute gameplay/save effects. Play-from-cue forks the current authoring revision. Missing resources, overlapping exclusive tracks, uncaptioned dialogue, unsafe flashes, unreachable branches and unsupported standalone codecs become Problems.

### Project Settings and Build links

Project Settings edits Project-owned title/slug/targets/capability requirements and links to Game-owned quality/input/save/accessibility policies using the Project coordinator command boundary. It must not duplicate Scene environment or Asset import settings. Build & Export displays R10 target-specific readiness and opens its pure plan/review/transactional publisher. A Game editor can locate a blocker; it cannot bypass license, capability, reachability, budget or offline gates.

## Play, simulation and reviewed apply

Play captures exact Project, all Game document, Scene, Asset, Data and capability-lock revisions, compiles candidates, then owns independent runtime state. Editing may continue, but the Play header shows its captured revision and never silently hot-reloads authoritative semantics.

Supported operations:

- **Play from Start** uses the published start route/Scene.
- **Play Current Scene** uses the same Game policies with the chosen Scene entry.
- **Simulate selected Objective/Event/AI/Flow** creates a bounded disposable fork with explicit fixture input; no authoring mutation.
- Pause/step/debug snapshots expose stable authored IDs and causal receipts.
- **Apply from Play** is limited to an allowlisted projection of editable authored fields, shows authored/runtime values and affected documents, and commits only through a fresh revision-fenced Game command. Objective progress, Event history, AI scheduler state, physics body state, combat health and audio voices are not silently applied.

Approval or Project capability adoption never resumes a blocked command. The originating command is re-previewed against current revisions and the creator explicitly resumes or cancels it.

## Problems and diagnostics

All compilers emit the same bounded diagnostic schema and resource locators. The Game Problems filter groups by creator meaning: Readiness, Flow, Controls, Objectives, Events, AI, Combat, Physics, HUD, Audio, Cinematics, Play and Build. Each Problem offers Locate, Fix where a safe typed command exists, Find Usages and Copy Diagnostic/IDs. Raw exceptions, paths and runtime internals are not creator diagnostics.

Required cross-document checks include unreachable flow/objectives/AI states, missing typed references, illegal domain direction, cyclic dependencies, conflicting inputs/events/transitions, missing accessibility alternatives/captions, presentation feeding authority, stale derived products, unsupported target capability and save/standalone incompatibility. Truncation is explicit and never reported as complete validation.

## Performance and allocation

Budgets below are proposed for governed calibration, not passing evidence:

- hard maximum per graph/list document: 65,536 resources/edges except Flow at 4,096 routes; per query page at most 512 rows;
- ordinary selection/filter/form projection: P95 <= 8 ms on the governed editor corpus;
- full 10,000-node graph validation/compile: P95 <= 50 ms cold; larger documents operate through bounded incremental indexes whose result must be byte-equivalent to full compilation;
- warm fixed-tick input/AI/physics/combat paths allocate zero proportional storage and use pre-owned scratch;
- preview reports exact owned bytes, diagnostic truncation and sample context;
- cancellation before commit publishes nothing; no input/query snapshot aliases retained output.

Hot-path candidates require A/B evidence against the simplest approved composition and representative/adversarial corpora. A failed candidate stays in `experiments/`; budgets may not be loosened to manufacture a pass.

## Standalone lowering

The standalone compiler starts at the Game manifest/start route, walks exact typed reachability through all Game documents into Scenes, Assets and Data, and pins every approved contract/version/evidence tuple. It lowers Game documents to editor-independent data/runtime IR; it does not ship authoring sessions, DOM, Problems UI, graph layout, history, Project stores or candidate code.

Acceptance requires deterministic bytes, offline launch, input remap/device loss, save migration, Objective/Event/AI/Combat/physics behavior, HUD localization/focus, audio unlock/failure/captions, cinematic fallback, WebGL loss/recovery, accessibility, capability/license closure and source-package separation. Unreachable documents/resources are excluded. Unsupported codecs/features produce build blockers with an explicit fallback; they are never silently dropped.

## Governed implementation sequence

1. Recover and read-only verify the catalog; repeat exact capability discovery. Current stale evidence means this document cannot authorize a request or production change.
2. Define and independently review the `AXGAME2` document-kind registry, stable ID/reference schema and Project-v2 codecs. Prove `.axiom2` round trips and no `.axiom` writes.
3. Attempt approved composition for the shared session. If unavailable, create one Project-bound capability requirement/request for the generic control-plane session, not a universal gameplay runtime.
4. Implement session candidate under `experiments/` with hostile input, stale/forged/replayed preview, race, reconciliation, undo and UI/agent parity tests; benchmark query/preview/apply.
5. Add document-kind adapters in creator value order: Flow; Player; Objectives + Events; AI; Combat; Physics; HUD; Audio; Cinematics. Each missing compiler becomes its own game-driven capability request so approval improves Axiom for later games.
6. Independently verify, approve, atomically publish and explicitly adopt exact capabilities into a Project lock. Re-preview and explicitly resume the originating command.
7. Mount routes in the shared R3 shell, preserving selection, tabs, Problems, keyboard/focus and legacy receipt continuity.
8. Prove isolated Play materialization and reviewed apply across the golden game corpus.
9. Lower every reachable document into the R10 compiled IR and pass offline standalone acceptance.
10. Archive old demo panels/coordinators only after route/control/capability parity and restore-map verification; never archive approval-bound evidence.

## Verification matrix

Completion requires evidence for:

1. every Game document codec, migration, Save/Open/checkpoint/recovery, deterministic bytes and stable rename/reorder identity;
2. UI and agent query/preview/apply producing identical normalized effects and receipts;
3. concurrent edits, stale revisions/references/capability locks, forged/replayed tokens, cancellation at every boundary, unknown-outcome reconciliation and undo/redo;
4. complete graph/list/form keyboard and screen-reader parity, 320 px/400% reflow, touch/drag alternatives, reduced motion, contrast, RTL and localization expansion;
5. cross-domain ownership and deletion/repair tests proving Game never mutates Scene/Asset/Data behind their commands;
6. Objective dependency, Event rollback/causal, AI hierarchy/priority, Combat ordering and Physics collision-matrix adversarial corpora;
7. Play isolation, pause/step, deterministic replay/save, authoring-during-Play and reviewed apply rejection/commit;
8. performance and allocation at maximum bounds, incremental/full equivalence, repeated open/close and leak checks;
9. offline standalone on target browsers/devices with no editor imports or implicit network;
10. golden first game, FPS, strategy, RPG, bowling, terrain, animation, Blender/fallback and corrupt-project workflows.

## Definition of R6 done

R6 is complete only when every named Game route is backed by durable v2 documents or an explicitly Project-owned coordinator view; Objectives, Events, AI, Combat and Physics Rules have complete accessible editors; all UI and agent mutations share revision-fenced commands and immutable receipts; stable IDs remain visible/copyable; typed domain ownership is enforced; Play is isolated; Problems and performance budgets are honest; reachable Game semantics compile into an editor-independent standalone; capability gaps follow request -> research -> contract -> experiment -> verify -> independent approval -> publication -> Project adoption -> reviewed resume; legacy demo surfaces are archived only after proven parity; and all required tests and acceptance evidence pass.

Until then Axiom may claim approved runtime primitives and partial authoring surfaces, not a complete Game workspace.
