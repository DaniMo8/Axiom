# R8 system ownership and runtime-boundary audit

Status: RECOVERY-SAFE ARCHITECTURE DECISION; NOT A CAPABILITY REQUEST, APPROVAL, OR PUBLICATION EVIDENCE  
Date: 2026-08-24  
Scope: particles/VFX, physics, cameras, lighting, and navigation

## Executive decision

R8 should not create five self-contained authoring silos. Each system crosses the
four creator domains through stable typed references, while one internal runtime
compiler resolves immutable snapshots into disposable dense owners:

| System | Game | Scene | Asset | Data |
|---|---|---|---|---|
| VFX | trigger semantics, authoritative/cosmetic classification, accessibility and quality ceilings | emitter instances, transforms, bounds, enablement and instance overrides | reusable effect graph, emitters, materials, textures, meshes, flipbooks and derived shader products | optional curves and tuning rows |
| Physics | fixed step, gravity, layers/masks, solver/controller/event policy | body, collider, trigger and joint components, transforms and allowed overrides | AXPHYS1 shapes, hulls, cooked collision, physical-material defaults, constraints and ragdoll definitions | surface response, damage and other structured tuning |
| Cameras | follow/orbit/FPS behavior, player binding, blends, activation and cinematic sequence | stable camera entities, transform, projection, clipping and default placement | reusable rig presets, LUTs and overlays | optional shake, lens and blend curves |
| Lighting | time/weather/gameplay behavior and creator-selected quality ceiling/fallback policy | authored light entities, environment lighting, fog, reflection/light probes and shadow intent | HDRIs, cookies, IES/profile data, lightmap/probe atlases and immutable bake products | day/night curves, palettes and weather tables |
| Navigation | agent profiles, abilities, path requests, following, avoidance and AI goals | walkable intent, areas, modifiers, links, obstacles and tile provenance | immutable derived nav products and optional reusable agent resources | area costs and faction/unit traversal modifiers |

Project coordinates cross-domain previews and atomic publication but owns none of
these authored values. Renderer, physics, navigation and VFX runtime owners are
internal projections, not a fifth authoring domain.

Names remain presentation. Durable cross-domain identity is a tagged ID such as
`GameId`, `SceneId`, `EntityId`, `SceneComponentId`, `AssetId`, `DataRecordId`,
`EffectId`, `CameraId`, `LightId`, `NavigationIntentId`, or `AgentProfileId`.
IDs of different kinds must not compare or substitute even if their bytes match.
Runtime indices, GPU slots, body handles, graph node ranks, query handles, cache
keys and render-list positions are derived and must never be serialized.

## Evidence inspected and limits

This decision was derived from the checked-in approved ledger and catalog, current
source, R8 TODO, domain matrix, Asset workspace specification, and the lighting,
particle, camera, physics and navigation specifications. Important existing pieces
include:

- cosmetic particle field and renderer (`AX-PAR-001–006`, `AX-GPU-031–033`), plus
  candidate-first SceneEngine replacement (`AX-APP-123/124`);
- Scene light compilation/persistence/binding (`AX-LGT-003–010`), point-light
  packing (`AX-LGT-001/002`), shadow runtime functions, renderer profiles and visual
  quality governor;
- camera rig and shot solvers (`AX-CAM-006–011`), cinematic timeline sampling
  (`AX-CIN-001–005`) and renderer publication;
- AXPHYS1 Assets, solver/world functions, Scene binding, events, debugging and
  fixed-step replay;
- navigation graph/query/world functions (`AX-NAV-001–015`), visible grid authoring
  and debug projections, plus the isolated NAVINT01 bake-plan experiment.

The catalog classifies most of this legacy surface by inferred implementation
workflow. Examples include navigation runtime owners under Asset, physics shape
catalog under Data, authored camera rig under Asset, and many solver operations
split across Game/Scene/Asset. These classifications are discovery metadata, not a
durable-authority decision. Final generated facades must expose creator commands in
the owning domain while keeping low-level owners internal. Reclassification needs
the governed migration lifecycle; this note does not edit the catalog or ledger.

The source also shows three material gaps:

1. no canonical cross-domain R8 compilers for lighting, VFX or active cameras;
2. no complete lighting bake-product identity and freshness contract;
3. no type-level information-flow barrier proving cosmetic VFX cannot influence
   authoritative gameplay.

The existing physics gap audit and NAVINT01 experiment already identify analogous
physics and navigation composition seams. They should be reused rather than
replaced.

## Dependency direction

Durable authoring dependencies are acyclic:

```text
Asset     Data
   \       /
    \     /
      Scene
        |
       Game

immutable four-domain snapshots
        |
internal compilers and verified derived products
        |
disposable Play / standalone runtime owners
```

Asset and Data roots do not import each other's mutable stores. Scene references
stable Asset/Data IDs. Game references stable Scene/Asset/Data IDs. A compiler may
read all four immutable snapshots, but cannot publish back into any of them. Runtime
events may be consumed by Game authority; presentation events may only observe
authoritative receipts.

The creation publication order is Asset/Data before Scene before Game. Dependency
review for deletion runs in reverse. Cross-domain edits are prepared independently,
validated against one complete four-revision closure, then published all-or-none.

## VFX: strict non-authority

### Durable model

An Asset-owned effect definition has an `EffectId` and `AssetId`, exact artifact
hash, dependency Asset IDs, parameter schema, declared bounds, renderer features,
quality variants and one mandatory classification:

- `cosmetic`: presentation only;
- `authoritative-triggered`: still presentation only, but may begin from a verified
  authoritative Game/physics/environment receipt.

Scene owns each `VfxEmitterComponentId`, its Entity/transform, effect Asset ID,
local bounds, enablement, seed policy and schema-checked overrides. Game owns named
trigger rules and the quality/accessibility ceiling. Data supplies optional typed
curve/tuning values by exact record ID and schema revision.

### Information-flow boundary

The runtime must use separate nominal types and queues:

```text
AuthoritativeEventReceipt -> projectVfxTrigger -> CosmeticVfxCommand
CosmeticVfxCommand        -> VfxRuntimeOwner -> PresentationMetrics
```

There is deliberately no inverse edge. A cosmetic API returns no collision, hit,
damage, visibility, wetness, heat, gameplay random value, entity mutation command,
or authoritative event. GPU readback, particle position buffers and renderer
visibility tests cannot enter Game, physics, navigation or Data authority. CPU
particle reconstruction remains presentation data even when deterministic.

The existing particle weather contract states this rule in prose, but R8 needs
machine-enforced dependency tests: authoritative source modules/facades may not
import VFX runtime or presentation-metric modules; cosmetic receipts are not part
of any authoritative command union; and compiler output contains a one-way trigger
mapping only. Weather wetness, fire damage, smoke visibility and projectile hits
must originate in authoritative environment/physics/Game systems and may then emit
matching VFX.

### Smallest missing seams

- `compileVfxRuntimePlan(snapshot)`: pure, canonical compilation of Game trigger
  policy, Scene emitters, Asset effects and optional Data tuning. It assigns
  runtime-only ranks, validates parameter schemas/bounds/quality variants and emits
  no runtime owner.
- `projectVfxTrigger(authoritativeReceipt, plan, output)`: allocation-bounded,
  closed-union projection into cosmetic commands. It cannot accept a cosmetic
  receipt as its source.

Both require discovery after catalog recovery before a request is opened.

## Physics

Adopt `Research/PHYSICS_AUTHORING_RUNTIME_COMPOSITION_GAP_2026-08-24.md` as the
detailed contract. The correct missing seam is the pure
`compilePhysicsRuntimePlan`, not another solver or editor. It binds exact Game,
Scene, Asset and optional Data revisions and closure into canonical AXPHYSPLAN1
recipes before any allocation.

Physics-specific invariants are:

- AXPHYS1 and cooked products keep stable Asset IDs and exact artifact hashes;
- every placed instance keeps Scene Entity and component IDs;
- collision layers, fixed step, gravity, solver, controller and authoritative event
  policy come only from Game;
- surface/damage tables come only from typed Data rows;
- runtime body handles, broad-phase proxies, manifolds, impulses, sleep state and
  debug selection never persist;
- sensors may produce an authoritative overlap event but never claim an impulse;
- Play owns all state and discards it on Stop; standalone materializes the same
  verified plan digest.

## Cameras

Game owns camera behavior; Scene owns the camera being driven. This resolves the
common ambiguity between a reusable rig formula and a placed camera.

A camera entity has stable `SceneId`, `EntityId`/`CameraId`, camera-component ID,
transform revision, projection kind, clipping and lens defaults. A Game behavior has
stable behavior ID, target/player binding, mode, blend/obstruction policy and
optional cinematic sequence/shot references. Asset presets and Data curves may be
referenced, but neither owns the active camera decision.

The smallest missing seam remains a pure `compileActiveCameraPlan`:

```text
frozen Game camera behavior
+ requested stable Scene camera ID
+ frozen Scene camera records
+ optional Asset preset and Data curve snapshots
-> immutable plan with exact revisions, pose/projection/lens/blend policy
```

It rejects missing, duplicate, wrong-kind, disabled, cross-Scene, stale or
unsupported records; canonicalizes input order; allocates no renderer/editor owner;
and never changes the Scene camera. Runtime sampling may use approved rig, shot and
cinematic functions, then publish a frame pose to the renderer. Editor preview and
Play use the same compiler but separate owners. A cinematic activates Scene cameras;
it does not absorb their authored definitions into Game.

## Lighting: authored truth, quality projection and bake products

Lighting needs three visibly separate layers.

### 1. Authored lighting truth

Scene owns stable light entities/components, transforms, photometric values, color,
range/cones, shadow intent, probe volumes, environment assignment, fog and bake
participation. Game may animate those through stable bindings and owns time/weather
behavior plus the creator's quality ceiling and fallback policy. Asset owns HDRIs,
cookies, IES/profile data and reusable material/emission inputs. Data owns curves,
palettes and weather rows.

Authored intensity, color, transform, range, shadow intent, bake participation and
probe placement never change because a device is slow. `AX-LGT-003–010` are useful
foundation functions, but the current light `id` pattern is a short textual key,
not sufficient evidence for typed Scene entity/component identity and revision
closure. The R8 compiler must wrap/replace this legacy boundary with typed IDs.

### 2. Quality projection

Quality is an ephemeral renderer decision derived from:

- creator-selected Game ceiling/fallback policy;
- device capabilities and accessibility/reduced-motion preference;
- measured frame/GPU/memory demand;
- the immutable authored-light plan.

It may reduce shadow resolution/cascade frequency/distance, select static instead
of dynamic work where policy allows, limit local-light evaluation, reduce reflection
probe refreshes, choose lower-resolution bake products or disable cosmetic lighting
effects. It must never reorder lights silently, edit authored light values, change
gameplay visibility, change authoritative time/weather state, overwrite the Project,
or treat a transient downgrade as a saveable recommendation.

Every projection returns a cold diagnostic receipt containing authored-plan digest,
quality policy revision, capability digest, effective tier, explicit degradations,
dropped presentation IDs/reasons and budgets. Dropping an authored light from a
bounded renderer path must be visible as a Problem/diagnostic; deterministic order
is stable ID plus explicit authored priority, never array insertion order.

### 3. Derived bake products

Lightmaps, irradiance/reflection-probe atlases, visibility cells and related bake
bytes are immutable Asset-derived products. The product is cacheable and removable;
its recipe and provenance are durable, but it never replaces Scene lighting truth.

Use a canonical `LightingBakeKey` containing at least:

```text
project format/compiler version
Scene ID + Scene revision + canonical authored-light digest
static geometry closure digest
material/emissive closure digest
texture/HDRI/cookie/profile artifact digests
static physics/occluder digest where it affects visibility
probe-volume and bake-intent digest
bake recipe ID/version/settings digest
target platform/color-space/precision feature tuple
quality-family ID (not transient runtime level)
approved capability-evidence digest
```

The derived Asset record has a stable `DerivedProductId`, owning source Asset ID or
Scene-derived collection ID, exact key, artifact hash/length/format, dependency IDs,
tool/compiler versions and compatibility tuple. Runtime quality chooses only a
compatible product already covered by the authored ceiling. A changed key makes the
old product `stale`; it may remain for audit/rollback but cannot be presented as
current. No timestamp or host path participates in identity.

Bake uses `preview -> stage -> independently verify -> publish receipt`. Source
Scene/Assets remain readable and unchanged. Cancellation discards staging. Failure
keeps the last current verified product. Publication rechecks the exact four-domain
closure and bake key, then atomically publishes product catalog metadata and owned
bytes; neither half may become visible alone. Play and Build refuse stale required
bakes or use an explicit Game-approved dynamic/unlit fallback with limitations.

### Smallest missing lighting seams

1. `compileLightingRuntimePlan`: pure typed-ID/revision-fenced composition of Game
   behavior/policy, Scene authored lights/probes/fog, Asset dependencies/products
   and Data curves into canonical authored truth plus compatible-product needs.
2. `createLightingBakePlan`: pure key and dependency-closure computation; no bake.
3. `resolveLightingQualityProjection`: pure/owned output selecting permitted runtime
   presentation without changing authored values.
4. Later, a failure-complete bake executor and two-owner derived-product publisher.

Do not combine these into one large function: compilation, expensive execution,
verification, publication and per-frame quality selection have different trust,
lifecycle and performance properties.

## Navigation

NAVINT01 has the correct ownership and minimum key:

```text
Scene ID + Scene revision
+ geometry hash
+ physics/occluder hash
+ canonical placed-intent digest
+ Game agent-profile ID/hash
+ optional Data area-cost authority ID/revision/hash
```

Scene intent includes walkable surfaces/bounds, exclusions, modifiers, links,
obstacles and tile provenance. Game owns path requests, following, avoidance, goals
and agent capabilities. Data owns traversal multipliers. Immutable generated nav
bytes are derived Asset products. `AX-NAV-001–015` remain runtime/compilation
building blocks; their catalog location under Asset does not transfer Game or Scene
authoring ownership.

The final product record additionally needs compiler/format version, exact source
closure and capability-evidence digest, artifact hash/length, topology counts and
platform/precision compatibility. Dirty-tile rebuilding is allowed only when the
new full product digest is equivalent to a verified full rebuild on the acceptance
corpus. Runtime query/world generations remain ephemeral.

## Shared compiler and materializer pattern

Each R8 system should follow the same boundary shape:

1. acquire immutable domain snapshots at exact revisions;
2. verify closed plain-data records, typed IDs and complete reference closure;
3. canonicalize by stable IDs, never caller order;
4. compile an independently owned plan with exact source and capability digests;
5. encode and independently verify the plan where persistence/build crosses a trust
   boundary;
6. materialize all owners privately in dependency order;
7. publish the complete runtime candidate once, or destroy it in reverse order;
8. return diagnostics/receipts containing stable IDs plus derived ranks, never
   exposing mutable owners;
9. destroy the displaced Play/preview runtime only after successful publication.

The runtime compiler depends inward on approved pure/runtime primitives. Authoring
facades depend on Project transactions and pure compilers, never renderer internals.
Standalone uses the same canonical plans and approved capabilities without editor,
DOM, approval service, host paths or caches.

## Cross-domain transactions and repairs

Every authoring command has `availability`, read-only `preview`, `apply`, undo policy,
affected document, validation result and frozen receipt. UI and agent calls use the
same command and receive the same receipt.

A preview binds Project ID, command ID, exact four domain revisions, target typed
IDs, reference-closure digest, catalog generation, capability lock, candidate
digests, affected IDs and fallback. Apply accepts only that preview. Drift, replay,
substitution or partial participant availability rejects without mutation.

Required corpus:

- create Asset/Data dependency plus Scene placement plus Game binding atomically;
- rename/move without identity change;
- reimport/rebake preserving stable Asset identity but advancing artifact/product
  generation;
- delete with dependants across all four domains and explicit cancel/replace/remove/
  disable/conversion repair choices;
- wrong-kind replacement, dependency cycle, stale preview and duplicate ID;
- failure before and after every participant prepare/commit, proving rollback and
  prior-generation preservation;
- undo/redo, Save/Open `.axiom2`, Play isolation and reproducible standalone closure;
- approval/adoption followed by mandatory re-preview and explicit resume, never
  automatic retry.

## Performance and verification programme

Budgets must be measured per phase, not hidden in one end-to-end number.

### Correctness and security

- exact-shape/prototype/data-descriptor checks; reject accessors, proxies where they
  cannot be safely inspected, sparse arrays, shared mutable views and mutation
  during asynchronous verification;
- malformed/confusable/wrong-kind/duplicate IDs and cross-Scene references;
- array-order invariance, canonical bytes and digest parity across fresh processes;
- stale revisions, hashes, product keys, capability locks and preview replay;
- all allocation, GPU/context-loss, worker cancellation and publication failpoints;
- no runtime handles or presentation metrics in portable authoring documents;
- dependency tests proving no VFX-to-authority edge;
- Play/Stop authored-hash equality and Play/standalone plan/trace parity.

### Representative scale matrix

Measure cold compile, independent verify, materialize, incremental rebuild, runtime
hot path, teardown, peak owned CPU/GPU bytes and product size at P50/P95/P99:

| System | Small | Representative | Hostile ceiling research |
|---|---:|---:|---:|
| VFX | 32 emitters / 8 effects | 2,048 / 256 | 65,536 / 4,096 and 200,000 particles per bounded field |
| Physics | 128 instances | 4,096 | 65,536 plus maximum layer/Data/constraint closure |
| Cameras | 8 cameras / 32 shots | 256 / 4,096 | maximum rails, shakes, blends and cross-scene records |
| Lighting | 32 lights / 8 probes | 2,048 / 256 | 65,536 authored lights, maximum dependencies and bake inputs |
| Navigation | 4,096 cells | 262,144 | 1,048,576 cells, 65,536 links and dirty/full equivalence |

Ceilings above are corpus hypotheses unless already bounded by an approved primitive.
They are not permission to weaken existing budgets. Hot-frame functions require
caller buffers or fixed owners, no unbounded construction, deterministic fixed-tick
behavior where relevant, and real browser GPU evidence for rendering claims.

Accessibility/browser gates cover keyboard-only creation/editing/placement, visible
and copyable stable IDs, focus retention after rebuild, bounded accessibility trees,
200% reflow, reduced motion, explicit quality/bake status, context loss/restore,
high-DPI resize, and plain-language Problems. Debug views remain read-only and show
stable authored IDs beside runtime ranks.

## Facade enforcement tests

The generated four-domain facades should be proven by compile-time and runtime
dependency tests:

- Game facade can author policy/behavior and request compiled previews, but cannot
  mutate Scene/Asset/Data stores or construct renderer/physics/nav owners.
- Scene facade can author placed components and preview derived products, but cannot
  alter reusable Asset bytes, Game policy or Data rows.
- Asset facade can import/edit/reimport reusable content and derived products, but
  cannot place entities or activate behavior.
- Data facade can edit schemas/records and impact-preview references, but cannot
  allocate runtime systems.
- internal materializers accept verified plans, not mutable authoring sessions.
- production source imports only generated facades or explicitly internal allowlisted
  boundaries; legacy deep imports fail governance after migration.

## Recommended completion order after governed recovery

1. Re-run discovery and migrate/reclassify legacy catalog entries without changing
   their approval claims.
2. Add facade dependency tests and the cosmetic VFX information-flow test first;
   these prevent architectural regression while later features are built.
3. Advance NAVINT01 and request the already-scoped physics runtime-plan compiler.
4. Contract `compileActiveCameraPlan`.
5. Research and contract the four separate lighting boundaries: authored compile,
   bake plan, quality projection and executor/publication.
6. Contract VFX runtime-plan and authoritative-receipt projection boundaries.
7. Implement shared cross-domain transaction/repair corpus.
8. Independently test, benchmark, approve and publish exact candidates; adopt them
   per Project capability lock; then re-preview and explicitly resume originating
   game commands.

Until those steps complete, existing approved primitives remain usable only inside
their actual contracts. This design note must not be cited as approval evidence.
