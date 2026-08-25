# Axiom deep research evidence matrix

Status: HISTORICAL SYNTHESIS CONSUMED BY COMPLETED MILESTONES — APPROVAL LIVES IN DOCUMENTATION REGISTRY  
Version: 2.0.0  
Date: 2026-08-07

## Purpose and method

This document maps R19–R36 to primary evidence, competing designs, provisional
direction, rejection conditions, and experiments. A provisional direction is not
permission to specify or implement a function. Every result must survive hostile
inputs, low-end hardware, context loss, deterministic replay, and ownership tests.

Evidence priority is standards, peer-reviewed work, official engine documentation,
then reproducible local measurement. Mature engines demonstrate useful tradeoffs;
they are not proof that the same design fits a dependency-free WebGL 2 engine.

## Detailed active evidence records

The original R19–R32 synthesis below remains the broad comparison. These newer
records are authoritative where they provide tighter limits, hypotheses, or gates:

- M24 game data: `GAME_DATA_RESEARCH.md`
- M25 triggers/objectives: `TRIGGER_OBJECTIVE_RESEARCH.md`
- M26 AI/navigation: `AI_NAVIGATION_RESEARCH.md`
- M27 deterministic physics: `DETERMINISTIC_PHYSICS_RESEARCH.md`
- M28 indoor generation/scene flow: `SCENE_GENERATION_FLOW_RESEARCH.md`
- M29 terrain/procedural textures: `TERRAIN_TEXTURE_RESEARCH.md`
- M30 particles/weather: `PARTICLES_WEATHER_RESEARCH.md`
- M31 reactive environment: `REACTIVE_ENVIRONMENT_RESEARCH.md`
- M32 visual pipeline/governor: `VISUAL_GOVERNOR_RESEARCH.md`
- M33 audio: `AUDIO_RESEARCH.md`
- M34 input/accessibility/localization: `INPUT_ACCESSIBILITY_LOCALIZATION_RESEARCH.md`
- M35 workers/extensions: `WORKERS_EXTENSIONS_RESEARCH.md`
- M36 diagnostics/networking readiness/export: `DIAGNOSTICS_PACKAGING_NETWORK_RESEARCH.md`

Together they define 52 falsifiable hypotheses and rejection conditions. Research
never authorizes production; adopted results were separately specified, tested and
registered through Milestone 36. Future changes require a new approval cycle.

## R19 — identity, canonical documents, persistence, and recovery

### Evidence

- RFC 9562 standardizes UUIDv7 with a Unix-millisecond prefix and random remainder;
  its ordering is useful for authoring databases but exposes approximate creation
  time. Random UUIDv4 avoids that disclosure but has poorer locality.
- RFC 8785 canonicalizes I-JSON by deterministic property ordering and ECMAScript
  number serialization. It excludes NaN/Infinity and cannot preserve integers beyond
  interoperable binary64 without a string representation.
- IndexedDB transactions are atomic over fixed object-store scopes. Its `strict`
  durability is only a hint and can cost latency/power; quota, eviction, aborts, and
  version-change blocking remain observable failure modes.
- The WHATWG File System standard defines origin-private files and handles. User-file
  access and permissions differ by browser, so no project may depend on a persistent
  external handle as its sole copy.

### Provisional direction

Use random 128-bit durable IDs by default; store creation/order metadata separately.
Evaluate UUIDv7 only if measured database locality matters enough to accept time
disclosure. Compile durable IDs to generation-checked dense runtime handles.

Canonical project state is UTF-8 JSON with sorted keys, finite binary64 values,
explicit string-encoded large integers, schema/version fields, and a SHA-256 payload
checksum. Large immutable assets remain separate content-addressed blobs.

Saving is a two-phase publish:

1. validate and canonicalize an immutable snapshot;
2. write a new generation and checksum;
3. read back and validate it;
4. atomically commit a small manifest pointer in one IndexedDB transaction;
5. retain at least one prior valid generation under a bounded recovery policy;
6. optionally export the same canonical package through a user gesture.

### Experiments and rejection gates

- Generate ten million IDs under frozen, backward, and colliding clocks. Reject any
  scheme with a collision or dependence on wall-clock monotonicity.
- Round-trip every finite edge value, Unicode edge case, reordered object, duplicate
  key attack, truncated byte, oversized collection, and migration path.
- Inject failure before and after every save stage. Recovery must publish either the
  old complete generation or the new complete generation, never a mixture.
- Compare one-file, object-sharded, and chunk-sharded authoring documents at 1k,
  10k, and 100k entities. Track save bytes, open latency, merge-conflict surface,
  memory, and orphan cleanup.

## R20 — editor shell, commands, undo, and isolated Play mode

### Evidence

- Unreal’s One File Per Actor reduces source-control overlap and cooks actors back
  into level packages; its World Partition streams grid cells from explicit sources.
- Godot recommends independently reusable scenes, loose external dependencies, and
  parent/child relationships that express actual lifetime ownership.
- Browser focus, pointer capture, accessibility, and file permissions are separate
  state machines and must be modeled explicitly rather than inferred from DOM events.

### Provisional direction

The editor presents layers but owns one validated project model. Commands are typed,
transactional mutations with declared read/write sets, inverse data, coalescing keys,
and byte cost. Selection and viewport hover are ephemeral and do not dirty projects.

Play mode compiles an immutable snapshot into a separate world. Immutable assets and
unchanged component pages are shared; first write clones a fixed-size page. Applying
Play changes back to authoring is a separate reviewed command, never implicit.

### Experiments and rejection gates

- Compare deep clone, replay-from-checkpoint, and 4/16/64 KiB copy-on-write pages for
  100k entities. Target Play entry P95 under 100 ms and incremental retained memory
  under 10% before gameplay mutation; reject COW if bookkeeping erases the saving.
- Run one million mixed transform/property commands with coalescing, branching undo,
  asset deletion, and failed validation. Undo/redo must restore canonical hashes.
- Keyboard-only and screen-reader task corpus: New/Open/Save, hierarchy selection,
  property edit, undo, Play/Stop, asset import, and error recovery.

## R21 — asset database and derived products

### Evidence

- glTF deliberately separates source buffers, images, textures, and samplers.
- Content addressing deduplicates immutable bytes but does not represent import
  recipes, user names, source locations, license metadata, or derived settings.
- Browser decoders and GPU formats are capability-dependent; compressed source bytes
  do not imply decoded or resident memory savings.

### Provisional direction

Maintain three identities: durable authoring asset ID, SHA-256 source payload ID, and
derived-product ID hashed from source hash + canonical recipe + tool version + target
profile. Dependency edges are explicit and cycles reject before publication.

Import/reimport stages into an isolated transaction. Only a fully validated source,
dependency set, thumbnails, metadata, and derived outputs replace the live generation.
Rigging and animation edits are sparse override layers; destructive baking creates a
new source generation and never silently mutates imported bytes.

### Experiments and rejection gates

- Duplicate-heavy corpus with renamed/copy-identical assets, different recipes,
  missing dependencies, cyclic references, cancellation, and decoder bombs.
- Context-loss restoration from CPU/derived ownership without refetching user files.
- Residency policies compared by peak bytes, reload stalls, visible pop, and eviction
  churn on 512 MiB, 1 GiB, and 2 GiB device-class budgets.

## R22 — runtime entities, prefabs, hierarchy, and spatial ownership

### Evidence

- Archetype ECS groups equal component signatures and accelerates whole-table queries,
  but structural mutation moves entities and fragmented signatures can multiply tables.
- Sparse sets offer stable per-component storage and cheap add/remove with less ideal
  multi-component iteration. Typed columns can outperform either for fixed workloads.
- Dynamic AABB trees suit mixed moving objects; static BVHs suit immutable geometry;
  grids/hashes suit roughly uniform objects but degrade with scale/density variance.

### Provisional direction

Do not make the authoring hierarchy an ECS. Compile it into generation handles and
measured typed stores. Benchmark archetype chunks, sparse sets, and purpose-built
columns on actual Axiom systems before selecting one or a hybrid.

Use a static BVH for immutable world geometry and a pooled dynamic AABB tree for moving
objects if the hybrid beats flat scan and rebuild/refit alternatives. Exact picking is
broad-phase candidate collection followed by local-space triangle refinement.

Prefab instances store base identity, base revision, and sparse field/structural
overrides. Updating a base performs a three-way merge: old base, new base, instance.
Conflicts remain explicit authoring data; last-writer-wins is rejected.

### Experiments and rejection gates

- 100k entities across movement, rendering, AI sleep/wake, hierarchy edits, and highly
  fragmented component signatures. Measure query time, structural changes, bytes, and
  compile cost for every storage candidate.
- Spatial corpus varies count, size distribution, clustering, velocity, static ratio,
  query shape, and churn. Adoption requires P95 improvement beyond measurement noise
  without exceeding the memory budget at the measured 4,096-instance crossover.
- Prefab nested overrides, base deletion, renamed fields, cyclic nesting, and migration.

## R23–R25 — stats, triggers, causal execution, AI, and navigation

### Evidence

- Self-adjusting computation uses dependency graphs and change propagation but can
  lose to recomputation when trace maintenance exceeds saved work.
- Behavior trees provide modular reactive switching, while goal planners provide
  flexible action sequences at higher and less predictable search cost.
- Parallel ECS scheduling is not deterministic unless conflicting access and required
  order are explicit.

### Provisional direction

Stats are typed base values plus ordered modifier records. Derived stats form an
acyclic dependency graph compiled to topological order. All writes enter a transaction;
observers see only the committed state.

Triggers compile declared reads into an inverted dependency index. A commit wakes each
dependent rule at most once in stable ID order. Effects append to a bounded FIFO and
commit at explicit phase boundaries. Instantaneous cycles reject; delayed cycles require
a positive tick delay and execution ceiling. A bounded causal trace records source,
reads, decision, effects, and resulting changes.

Begin AI with hierarchical state machines and explicit utility selection. Behavior
trees and GOAP remain optional candidates; adopt only when a representative behavior
is materially clearer or more capable within fixed CPU/memory/search bounds. Sleeping
agents wake from indexed events, timers, perception cells, or navigation invalidation.

Navigation uses baked static tiles plus bounded dynamic obstacle overlays. Path results
carry tile-generation stamps and invalidate deterministically when dependencies change.

### Experiments and rejection gates

- One million rules with sparse and adversarial dense dependencies; compare full scan,
  inverted reads, and dynamic trace discovery. Report wake amplification and trace bytes.
- Cycle, cascading-effect, deletion-during-dispatch, scene-transition, and save/load
  metamorphic tests with identical causal hashes.
- 10k agents, 95% sleeping, comparing HFSM, behavior tree, utility, and bounded GOAP on
  authoring clarity, worst-case work, allocations, response latency, and replay hashes.

## R26–R27 — procedural scenes, streaming, and transactional scene flow

Indoor generation is a constraint problem: room graph connectivity, portal geometry,
reachable objectives, spawn clearance, and navigation must validate before publication.
Outdoor generation is chunk-addressed by seed, generator version, coordinates, inputs,
and dependency hashes. Authored overrides remain sparse and carry provenance.

Scene handoff stages dependencies, validates memory budget, creates the destination
world, transfers explicitly scoped global state, then publishes the new world. Any
failure discards staging and retains the source scene and prior global-state generation.

Tests include unsatisfiable room constraints, disconnected objectives, overlapping
portals, seed reproducibility, edit/regeneration conflict, failed preload, quota loss,
and rollback after each transition stage.

## R28 — deterministic rigid physics and secondary deformation

### Evidence

- Interactive rigid solvers commonly use sequential impulses/projected Gauss–Seidel
  with warm starting, persistent contacts, and separate stabilization policy.
- XPBD gives deformable constraints timestep/iteration-independent compliance and force
  estimates; it is not evidence to replace a rigid contact solver.
- Spatial hashing is attractive for similarly sized deformable particles but collision
  rates and oversized primitives require measured handling.

### Provisional direction

Use metre–kilogram–second units, fixed tick, stable handle ordering, semi-implicit Euler,
pooled bodies/shapes/contacts, persistent manifolds, sequential impulses, explicit
friction/restitution mixing, sleeping islands, and conservative advancement or swept
tests for fast bodies. Quantization is diagnostic/serialization policy, not a hidden
substitute for numerical analysis.

XPBD is a separate optional subsystem for cloth, ropes, grass clusters, and secondary
deformation. It can consume authoritative colliders but cannot push gameplay bodies
until deterministic coupling is independently proven.

### Experiments and rejection gates

- Resting stacks, ramps, friction cones, bounce, tunnelling, joints, moving platforms,
  character steps/slopes, sleep/wake, extreme mass ratios, NaN injection, and 2k bodies.
- Reordered creation, presentation cadence, save/load, and origin shift must preserve
  stable event ordering and state hashes within a documented numeric policy.
- Compare sweep-and-prune, dynamic tree, and static-BVH/dynamic-tree hybrid on the same
  corpus; compare solver iterations by convergence, energy drift, jitter, and cost.

## R29 — terrain, procedural textures, and precision

Geometry clipmaps provide regular reusable grids, steady topology, graceful degradation,
and incremental data updates. Their classic GPU form assumes capabilities and memory
behavior that must be remeasured in WebGL 2; quadtree patches may update sparse edits
more cheaply. Neither is selected before a controlled corpus.

Terrain ownership uses integer chunk coordinates plus local floating coordinates and
periodic origin rebasing. Heights, material weights, min/max pyramids, collision, and
navigation derive from one versioned chunk generation. Edits are sparse deltas until a
measured compaction threshold. Seams use shared canonical edge samples; skirts may hide
render cracks but cannot hide collision disagreement.

Procedural textures generate tileable color, normal, roughness, and masks from integer
hash noise and recorded recipes. Erosion must report water/sediment conservation and
terminate under explicit iteration and memory ceilings.

Compare clipmaps, quadtree patches, geomorphs, skirts, and hybrid near-edit/far-clipmap
rendering over 100 km traversal, rapid camera motion, pathological edits, negative
coordinates, world rebasing, and device loss. Track crack pixels, collision delta,
bandwidth, CPU/GPU P95/P99, residency, and temporal pop.

## R30–R31 — particles, weather, water, sand, grass, and shared fields

Authoritative particles use fixed CPU pools. Cosmetic populations may use WebGL 2
transform feedback, but overflow policy, deterministic seeds, reconstruction events,
and context-loss recovery are mandatory. No gameplay query reads cosmetic GPU state.

Wind, heat, wetness, disturbance, and fog share an analytic base plus sparse residual
tiles. Tiles are allocated only near interaction or camera relevance, use generation
stamps, and decay deterministically. This creates cross-system coherence without five
independent full-world simulations.

Water uses spectral/analytic far surfaces, local conservative shallow-water tiles near
interaction, and particles only for spray/foam. Sand uses heightfields for bulk behavior
and bounded grains near interaction. Grass uses seeded chunk populations, density LOD,
cards/impostors at distance, and a low-dimensional blade bend model driven by shared
wind/disturbance fields.

Required tests: crosswind fire in rain; roof shelter; puddle wetting/drying; closed-basin
water conservation; shoreline transition; sand hopper mass ledger; 500k grass gust and
trail; emission overflow; camera teleport; context restoration; and one-hour leak/drift.

## R32 — lighting, HDR, post-processing, temporal stability, and governor

### Evidence

- Clustered shading bounds per-fragment light work by 3D screen/depth clusters, but list
  construction/storage can cost more than direct forward lighting in small scenes.
- WebGL 2 float render targets require `EXT_color_buffer_float`; filtering and blending
  capabilities must be tested separately. RGB16F is not made color-renderable by that
  extension, while RGBA16F and R11F_G11F_B10F are.
- Temporal reconstruction can reduce sampling cost but introduces ghosting, disocclusion,
  transparency, and motion-vector failure modes. It must not be the only quality path.

### Provisional direction

Retain forward PBR as Tier 0. Evaluate CPU-built tiled/clustered forward lighting for
higher tiers before deferred rendering because transparency, MSAA, bandwidth, and mobile
tile architectures favor forward paths. Shadow quality scales by atlas resolution,
cascade count, update scheduling, receiver importance, and cached static pages.

HDR uses a capability-tested RGBA16F or R11F_G11F_B10F path and a fixed LDR fallback.
Tone mapping, exposure, bloom, fog, and color grading receive golden-scene tests.
Spatial AA remains available; temporal AA is adopted only if motion/disocclusion quality
beats the sharp fallback across camera, foliage, particles, animation, and transparency.

One governor owns optional presentation budgets. Each candidate job reports estimated
screen benefit, measured exponentially smoothed cost, minimum service interval, memory
cost, and dependencies. Selection is a bounded knapsack approximation with hysteresis,
fairness credit, emergency downgrade, and slow recovery. Authoritative simulation never
changes with graphics tier.

### Experiments and rejection gates

- 0–1,024 lights across depth/density patterns comparing direct, tiled, and clustered
  forward: CPU list cost, upload bytes, fragment work, overflow, and total frame P95.
- Golden indoor/outdoor/night/weather scenes on Safe/Balanced/Showcase targets with
  HDR/LDR, shadows, probes, fog, particles, water, and foliage independently toggled.
- Temporal sequences score static image error, motion sharpness, ghost trails,
  disocclusion recovery frames, shimmer, and particle retention—not screenshots alone.
- Governor tests inject CPU/GPU/memory/thermal pressure, oscillating loads, camera cuts,
  and long occlusion. Reject any policy that oscillates, starves a system, breaches hard
  caps, or changes deterministic gameplay hashes.

## Cross-system novel hypotheses

1. **Dual identity with privacy choice:** random durable IDs by default, optional
   sortable import-order keys separate from identity. Test locality without embedding
   creation time in references.
2. **Change cones:** command read/write sets drive undo invalidation, derived rebuilds,
   trigger wakeups, renderer dirty generations, and save deltas through one bounded
   dependency index. Reject if universal bookkeeping costs more than domain indexes.
3. **Quality futures:** when a costly optional job is skipped, preserve a deterministic
   compact description of the deferred improvement and redeem it when visibility credit
   and budget permit. This prevents blind refresh work and starvation.
4. **Conservation as a first-class diagnostic:** water, sand, wetness, heat, particles,
   inventory, and stat transfers expose before/input/output/loss ledgers with tolerances.
5. **Provenance cells:** streamed cells combine generator provenance, authored overrides,
   asset dependencies, derived products, physics/nav generations, and residency into one
   publishable transaction, permitting exact rollback and targeted rebuilds.
6. **Metamorphic engine certification:** reorder declarations, translate origin, alter
   presentation cadence, serialize, reload, context-restore, and vary quality tier while
   requiring invariant authoritative hashes and bounded visual differences.

## Scope gaps discovered during broad review

The earlier roadmap omitted several systems required by a credible general game engine.
They need research milestones before the implementation roadmap is considered complete:

- **Audio:** Web Audio graph ownership, user-gesture resume, spatial emitters/listener,
  streaming versus decoded buffers, voice limits/stealing, buses, ducking, occlusion,
  reverb zones, sample-accurate scheduling, AudioWorklet fallback, and device changes.
  Gameplay timing cannot use the audio rendering clock as authoritative simulation time.
- **Input and accessibility:** semantic action maps across keyboard, pointer, touch, and
  the draft Gamepad API; rebinding conflicts, dead zones, focus/visibility loss, reduced
  motion, captions, color-independent cues, scalable UI, and full keyboard operation.
- **Workers and scheduling:** asset parsing, generation, navigation, and selected world
  jobs may use bounded worker pools. Structured-clone and transfer costs, cancellation,
  publication order, crash recovery, cross-origin isolation, and low-core devices must
  be measured; one worker per task is explicitly rejected.
- **Game UI and localization:** retained project UI versus immediate debug overlays,
  focus/navigation ownership, text shaping limitations, locale-independent save keys,
  pluralization, right-to-left layout, subtitles, and font residency/fallback.
- **Scripting and extensibility:** the initial engine should prefer typed data graphs and
  registered effects over arbitrary user JavaScript. Any later scripting boundary needs
  capability security, quotas, deterministic APIs, versioned host calls, diagnostics,
  and a clear decision about whether scripts may ship in standalone builds.
- **Networking:** not required for the first standalone engine, but entity identity,
  deterministic commands, scene transitions, and save schemas must avoid designs that
  make later replication impossible. Networking itself remains unapproved scope.
- **Build, diagnostics, and crash evidence:** reproducible packages, asset dependency
  reports, source maps for development only, bounded logs, frame/event traces, privacy
  controls, and export-time validation need explicit ownership and budgets.

These gaps should become R33–R36 research groups or be integrated into R19–R27 before
function specification. Their discovery is a roadmap correction, not implementation
authorization.

## Primary sources

- IETF RFC 9562, UUIDs: https://www.rfc-editor.org/rfc/rfc9562
- IETF RFC 8785, JSON Canonicalization Scheme: https://www.rfc-editor.org/rfc/rfc8785
- W3C IndexedDB 3.0: https://www.w3.org/TR/IndexedDB-3/
- WHATWG File System: https://fs.spec.whatwg.org/
- Khronos glTF 2.0: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
- Khronos WebGL 2.0: https://registry.khronos.org/webgl/specs/2.0/
- Khronos WebGL extension registry: https://registry.khronos.org/webgl/extensions/
- Khronos `EXT_color_buffer_float`:
  https://registry.khronos.org/webgl/extensions/EXT_color_buffer_float/
- Epic, One File Per Actor:
  https://dev.epicgames.com/documentation/unreal-engine/one-file-per-actor-in-unreal-engine
- Epic, World Partition:
  https://dev.epicgames.com/documentation/en-us/unreal-engine/world-partition-in-unreal-engine
- Godot, scene organization:
  https://docs.godotengine.org/en/stable/tutorials/best_practices/scene_organization.html
- Bevy ECS overview: https://bevy.org/learn/quick-start/getting-started/ecs/
- Flecs archetype/query design:
  https://github.com/SanderMertens/flecs/blob/master/docs/Queries.md
- Acar et al., self-adjusting computation: https://arxiv.org/abs/1106.0478
- Colledanchise and Ögren, Behavior Trees: https://arxiv.org/abs/1709.00084
- Mirtich, impulse-based rigid-body simulation:
  https://people.eecs.berkeley.edu/~jfc/mirtich/thesis/mirtichThesis.pdf
- Coumans, game constraint solvers:
  https://media.gdcvault.com/GDC2014/Presentations/Coumans_Erwin_Physics_for_Game.pdf
- Macklin, Müller, Chentanez, XPBD: https://mmacklin.com/xpbd.pdf
- Teschner et al., optimized spatial hashing:
  https://cg.informatik.uni-freiburg.de/publications/2003_VMV_collisionDetectionHashing.pdf
- Losasso and Hoppe, geometry clipmaps: https://hhoppe.com/geomclipmap.pdf
- Asirvatham and Hoppe, GPU geometry clipmaps: https://hhoppe.com/gpugcm.pdf
- Jahrmann et al., responsive real-time grass:
  https://www.cg.tuwien.ac.at/research/publications/2017/JAHRMANN-2017-RRTG/
- Olsson, Billeter, Assarsson, clustered shading:
  https://www.cse.chalmers.se/~uffe/clustered_shading_preprint.pdf
- W3C Web Audio API: https://www.w3.org/TR/webaudio-1.0/
- W3C Gamepad API: https://www.w3.org/TR/gamepad/
- WHATWG Web Workers: https://html.spec.whatwg.org/multipage/workers.html
- W3C WAI-ARIA: https://www.w3.org/WAI/standards-guidelines/aria/
