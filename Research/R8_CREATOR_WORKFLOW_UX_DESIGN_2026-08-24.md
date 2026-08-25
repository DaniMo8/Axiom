# R8 creator workflow and ownership design

Status: recovery-safe UX research; not an implementation or approval artifact  
Date: 2026-08-24  
Scope: particles/VFX, physics, cameras, lighting, automated pathing, walkable areas, and navigation

## Decision

Axiom should not add feature workspaces for these systems. Creators encounter each system in one of
four places that owns the thing they are changing:

- **Asset** answers “what reusable resource is this?”
- **Scene** answers “where is it, what is placed here, and what spatial intent applies here?”
- **Game** answers “when does it happen, who controls it, and what player or simulation policy
  applies across scenes?”
- **Data** answers “which durable structured values tune it?”

The UI may provide cross-domain links and task journeys, but a task journey must not disguise a
cross-domain write. Every changed resource is listed by typed ID in the review, and one coordinated
transaction either publishes all prepared domain changes or none. Project remains coordination
chrome, not a fifth authoring domain.

## Ownership at a glance

| System | Asset | Scene | Game | Data |
|---|---|---|---|---|
| VFX | Reusable effect, emitters, render material, textures/flipbooks, meshes, curves, effect bounds and quality variants | Placed effect entity, transform, local bounds, scene-only parameter overrides | Trigger rules, authoritative event that requests the cosmetic effect, reduced-motion and quality policy | Optional named tuning rows/curves referenced by ID |
| Physics | Collider shape/hull/mesh, physical material, cooked immutable product | Body/collider/joint/trigger instances, transforms and instance overrides | Gravity, fixed step, solver, collision matrix, controller and simulation policy | Surface response, damage and gameplay tuning tables |
| Cameras | Reusable camera-rig preset, LUT and overlay Assets | Camera entity, transform, projection/lens, clipping, framing guides and default placement | Active-camera behavior, player binding, follow/orbit/FPS logic, blends, shakes, cuts and cinematic activation | Optional shake, lens, sensitivity and blend curves |
| Lighting | HDRI, cookie, light profile and immutable derived lightmap/probe products | Light entities, environment, fog, reflection/light probes, authored shadow choices and bake intent | Time/weather behavior and runtime quality/accessibility policy | Day/night curves, palettes and weather parameter tables |
| Navigation | Immutable derived nav products and optional reusable agent-shape resource | Walkable surfaces/volumes, exclusions, area marks, modifiers, obstacles, links and bake regions | Agent profiles/abilities, destination requests, following, replanning, avoidance and AI goals | Area costs and faction/unit traversal modifiers |

Runtime handles, solver state, particle instances, active camera matrices, rendered shadows, paths and
nav-query caches are projections. They never appear as editable authored resources and are not saved.

## Shared creator shell

Every selected authored resource uses the same pinned header:

```text
Display name                     Valid / Warning / Invalid / Stale
Type · Owning domain
Full typed resource ID                         [Copy ID]
[Find Usages] [Locate]                         [Primary action]
```

IDs are always full in the Inspector and review dialogs, short only where space is constrained, and
searchable by full or partial value. Rename, move, reimport and rebake preserve the authored Asset or
resource ID. Derived products have their own Asset IDs plus visible “Derived from” IDs and exact input
revision/hash. Copy announces the type, for example “Copied VFX Asset ID.” Pickers show thumbnail,
name, type, short ID, validation and compatibility; they never resolve by display name alone.

The bottom drawer is consistent across all four domains: **Problems, Dependencies, Used By, Preview
Log, and Diagnostics**. Problems use plain language, name the owning resource and ID, offer Locate,
and distinguish an authored error from an out-of-date derived product. Advanced engine facts remain
collapsed under Diagnostics.

## VFX journey

### Asset editor

Opening a VFX Asset provides Preview, Emitters, Appearance, Motion, Curves, Bounds, Quality, Source,
Dependencies and Problems. The preview has Play/Pause, Restart, single-frame step, scrub time,
background/environment choice, camera orbit, reduced-motion simulation and a visible deterministic
seed. The creator can isolate an emitter and show bounds, overdraw, spawn count and estimated CPU/GPU
cost. Quality variants compare side by side without changing authored values.

`Place in Scene` is the primary action only when runtime projection/materialization and packaging are
available and the Asset is compatible. Otherwise it remains visible but disabled with the exact
reason and fallback. Placement previews the target Scene, stable VFX Asset ID, proposed entity and
transform before one undoable Scene commit.

### Scene and Game

The Scene Inspector exposes transform, bounds, autoplay/loop, seed policy and explicitly permitted
instance overrides. `Open VFX Asset` returns to reusable authoring. Game exposes triggers such as
“on impact, request effect,” effect priority, quality limits and reduced-motion alternatives.

The interface labels VFX as **Cosmetic**. Its debugger shows the authoritative Game/physics event as
an incoming cause and the cosmetic spawn as an outgoing request. There is no connector, action or
event picker from VFX output back into damage, collision, objectives, saves or other authoritative
Game state. A validation Problem blocks any imported graph or legacy record that attempts that edge.

## Physics journey

### Asset editor

The Physics Asset editor shows collision geometry overlaid on the source model, shape/hull/mesh
policy, physical material, layers supported by the Asset contract, convexity/complexity warnings,
mass-property preview and generation inputs. `Test Drop` runs only in an isolated preview world with
reset, pause, step, contact display and explicit “Preview only—not saved” status. Cook/Rebuild creates
a candidate derived product; the prior valid product remains active until reviewed publication.

### Scene and Game

Adding a Physics component in Scene selects a Physics Asset by typed ID and edits body mode,
transform, trigger state, joint endpoints and allowed instance overrides. Viewport overlays distinguish
colliders, triggers, sleeping bodies and joints by shape plus color. The Scene debugger may inspect
contacts and broadphase bounds but cannot write runtime impulses back into authored truth.

Game owns a single Physics Policy view: fixed step, gravity, solver limits, collision matrix,
controller rules and deterministic/quality choices. The matrix supports keyboard row/column
navigation, names both layers in every cell's accessible label and previews affected Scene IDs before
apply. Data pickers attach optional surface-response or damage tables. A cross-domain “Set up physics”
journey prepares Asset, Scene, Game and Data changes, then shows them as separate owner sections in
one atomic review.

## Camera journey

Camera entities are created and framed in Scene. The viewport offers Create Camera from View,
Align View to Camera, Look Through, safe-frame/aspect overlays, focal-length/FOV pairing, clipping
visualization, bookmarks and a clear return to editor view. Looking through a camera never makes
ordinary viewport navigation silently edit its authored transform; `Lock Camera to View` is an
explicit toggle with persistent visible state and Undo.

Game's Cameras view binds a stable Scene camera Entity ID to player/controller behavior, follow/FPS/
orbit policy, blends, shakes and cinematic activation. A camera picker groups results by Scene and
shows Scene ID, camera Entity ID and reachability. `Preview transition` runs in the Play fork and
reports the exact from/to IDs. Missing or duplicated IDs, unreachable Scenes and incompatible rig
presets are Problems, never guessed substitutions. Reusable rigs, LUTs and overlays open in Asset;
numeric curves open in Data.

The active-camera diagnostic displays “selected by” Game behavior, current Scene camera ID, blend
state and projection, but is visibly read-only. Renderer or editor viewport state is not authority.

## Lighting journey

Scene has a Lighting panel with Environment, Lights, Fog, Probes and Bake Setup. The viewport can
solo lights, show influence volumes/probes/shadow frusta, switch lit/unlit/lighting-only views, and
compare authored versus active quality. Every active-quality reduction is badged **Runtime quality
override**; it never changes authored intensity, shadow or probe settings.

HDRIs, cookies and profiles are selected by Asset ID. Game owns time-of-day/weather behavior and
quality policy. Data owns curves, palettes and weather rows. Editing a linked value offers `Open in
Data`; it does not clone it into Scene.

`Preview Bake` is read-only and lists exact Scene revision, geometry/material/light input hashes,
profile, estimated size/time and invalidated previous products. `Bake` stages immutable derived Asset
products, validates them, and presents before/after product IDs and costs. Publish is explicit and
undoable at the authoring-reference level; cancellation or failure leaves prior products active.
Statuses are Never baked, Up to date, Baking, Candidate ready, Stale, Failed and Unsupported. Stale
always says which input changed. Missing bake support offers dynamic-lighting preview with its stated
quality/performance limitation rather than pretending a bake exists.

## Navigation, walkable areas and automated pathing

### Scene intent mode

Navigation is a Scene viewport mode, not an Asset editor. Its toolbar provides Select, Paint
Walkable, Paint Excluded, Area, Modifier, Obstacle, Link and Erase. Equivalent keyboard commands and
numeric Inspector fields exist for every pointer gesture. Overlays combine color, pattern and labels
so area meaning does not depend on color. A legend is always available.

The Inspector displays the selected intent's stable Scene resource/entity ID with Copy ID, agent
profile compatibility, area Data ID, bounds, source geometry, priority and Problems. `Bake Preview`
shows the exact fenced inputs: Scene revision, geometry hash, physics hash, Game agent-profile ID and
optional Data cost revision. A stale nav product remains inspectable but cannot be silently used.

The bake UX separates stages:

1. **Check** reports gaps, islands, overlaps, invalid links and unsupported geometry without writing.
2. **Preview plan** reports affected tiles, expected product key, estimated work and invalidations.
3. **Bake candidate** produces derived bytes without replacing the active product.
4. **Review and publish** shows old/new derived Asset IDs, validation and exact input provenance.

Statuses are No bounds, Ready to bake, Baking, Candidate ready, Up to date, Stale, Failed and
Unavailable. Cancel retains authored intent and the prior product. Rebake never changes Scene paint.

### Game behavior and Data tuning

Automated pathing belongs in Game's AI/Navigation behavior editor. Creators choose an agent profile,
destination source, acceptance radius, path/follow/replan policy, avoidance and an explicit fallback
for missing/stale products. `Test Path` opens a Play-fork overlay showing request ID, chosen agent
profile, product Asset ID, route, costs and replans. It cannot paint Scene intent or publish a bake.

Data owns named area costs and optional faction/unit modifiers. The table shows stable Data IDs and
usages. Cost edits preview affected Game profiles and nav products. Whether a cost-table change
invalidates a bake or only a query must be declared by the selected baker contract and shown in the
review; the UI must not infer this.

## Cross-domain task journeys

Task-oriented shortcuts reduce navigation without weakening ownership:

- **Make this object physical:** choose/generate Physics Asset → add Scene component → optionally
  review Game collision policy and Data surface row.
- **Add an impact effect:** choose/edit VFX Asset → place or bind Game trigger → preview cosmetic
  receipt; authoritative impact remains upstream.
- **Set up player camera:** create/select Scene camera → choose Asset rig → bind Game behavior → Play
  preview.
- **Light this scene:** place Scene lights → choose Asset environment/profile → attach Game weather
  and Data curves → preview quality and bake plan.
- **Make this area traversable:** paint Scene intent → choose Game agent profile → choose Data costs →
  bake/review derived Asset → test Game path in Play.

Each journey uses a vertical stepper with Save and continue, Back without loss, Cancel, and `Review
changes`. The final review groups changes under Game, Scene, Asset and Data, includes every full typed
ID, expected revision, warning and derived effect, and produces one command receipt with Copy Receipt
and Undo where lawful. Stale previews require re-review; approval or capability adoption never
automatically resumes an old journey.

## Accessibility and quality-of-life requirements

- All operations are reachable without drag, painting or 3D pointer precision. Lists, trees,
  timelines, matrices and viewports have documented keyboard models and visible focus.
- Icon buttons have contextual accessible names such as “Copy VFX Asset ID” or “Solo Key Light.”
- Status never relies on color; use text, icon/shape and announced live updates. Continuous previews
  have Pause, and nonessential motion honors reduced-motion policy.
- The viewport provides selection cycling, frame selection, breadcrumbs, search/command palette,
  saved overlay presets and a high-contrast mode. Gizmo size and hit targets are adjustable.
- Numeric controls support units, direct entry, coarse/fine keyboard steps, Reset to inherited/default
  and mixed-value bulk states. Scrubbing never commits until release/confirmation and is cancellable.
- Inspector sections remember per-user collapse state; resource state does not. Pin and compare permit
  two resources or two bake candidates side by side.
- Every long task shows stage, progress, cancellability and what remains usable. Background work does
  not steal focus; completion announces status and adds a Problems/Preview Log entry.
- Destructive changes require a dependency review with affected full IDs, replacement options and
  explicit confirmation. There is no silent cascade.
- Play overlays are labelled **Live / read-only**. Applying a runtime observation requires a separate
  reviewed authored command; Stop discards the Play fork.

## Empty, unavailable and failure states

Empty screens lead with one creator outcome (“Create camera”, “Import VFX”, “Paint walkable area”)
and one short explanation. They do not expose implementation terminology first. Unsupported GPU,
Blender, baker or runtime capability states preserve inspection and offer honest fallbacks. If an
approved capability is missing, the action exposes `Request capability`, its durable request ID,
fallback and limitations. Candidate code is never offered as a temporary production switch.

A failed preview or commit retains the creator's inputs, identifies the owning domain/resource ID,
offers Copy Diagnostic for Agent, and never publishes a partial cross-domain transaction. A failed
build, bake or cook keeps the last valid output available and clearly labels it with its older input
revision.

## Acceptance evidence required before claiming completion

This design is not implementation evidence. Completion requires, for each system:

1. Project-v2 Save/Open round trips of each authored owner and typed reference.
2. UI and agent calls through the same revision-fenced preview/apply boundary with identical receipts.
3. Keyboard-only, focus-order, accessible-name, reduced-motion, contrast and screen-reader browser
   evidence at compact and wide layouts.
4. Stale, missing, duplicate, cancellation, device-loss and failed-publication tests proving no partial
   mutation and preservation of the prior valid product.
5. Play isolation and standalone parity, including missing-resource and fallback behavior.
6. Representative performance budgets for editor interaction, debug overlays and bake planning;
   expensive cook/bake work must be cancellable and off the interaction path.
7. A VFX authority test proving cosmetic emissions cannot generate or mutate gameplay, physics,
   objective, save or Data authority.
8. Navigation provenance tests changing every Scene revision, geometry/physics hash, agent profile and
   applicable Data revision, plus path tests that reject an incompatible or stale product.
9. Lighting tests proving quality degradation and preview never rewrite authored values, and that a
   derived bake is not active before reviewed publication.
10. Camera tests proving Game behavior resolves only the requested stable Scene camera ID and cannot
    mutate renderer/editor state while compiling its active-camera plan.

Until those artifacts exist and the governed capability lifecycle completes, the corresponding
rewrite TODO items must remain open.
