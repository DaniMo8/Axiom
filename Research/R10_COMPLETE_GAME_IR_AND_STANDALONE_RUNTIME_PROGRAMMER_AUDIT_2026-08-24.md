# R10 complete Game IR and standalone runtime programmer audit

Status: recovery-safe programmer research and architecture only. This document does not change
production, catalog, evidence, approval, publication, adoption, or standalone authority.

## Executive finding

Axiom has a sound deterministic **carrier**, not yet a playable compiled game.

`AXGAMEIR1` verifies the Project revision, entry Game, start Scene, complete typed-reference closure,
exact approved capability pins, canonical bytes, and digest. It then copies reachable authored
documents into `documents[].payload`. `AX-PRJ-161` safely embeds those bytes in offline HTML, but its
runtime only changes three text nodes and sets `globalThis.__AX_GAME_READY__`. It never interprets a
Game document, creates a Scene, loads an Asset, opens Data, installs input, advances a clock, renders
a frame, plays audio, persists a save, or tears down a runtime owner.

The repository's other `axiom-standalone.html` is a reproducible copy of the **editor workbench**:
`tools/build-standalone.mjs` embeds every module in `production-modules.json`, imports
`dist/src/app/main.js`, and retains the editor DOM. It is useful release-tool evidence, but it is not a
project-specific standalone game and must not be relabelled as one.

The rewrite needs `AXGAMEIR2`: a versioned, editor-independent, typed runtime package compiled by a
closed lowering registry. It must contain dense immutable system plans and resource descriptors,
not arbitrary authoring payloads. One separately compiled runtime kernel consumes only verified IR
and packaged resources, materializes owners transactionally, starts the Game, runs it, and destroys
owners in reverse dependency order. HTML and directory output are delivery forms around the same IR,
runtime and resource ledger.

## Evidence inspected

- `src/project/compiled-game-ir.ts` and its two focused tests;
- `src/project/standalone-game-html.ts` and its deterministic/offline test;
- `src/project/project-reference-closure.ts` and `project-runtime-input-trace.ts`;
- the eight-family Project-v2 golden corpus;
- `tools/build-standalone.mjs`, `production-modules.json`, and release verification;
- experimental DIRBUILD01 compiler and the R10 transactional directory-writer audit;
- runtime launch/coordinator, Scene activation/streaming, Play owner, gameplay, rendering, physics,
  navigation, animation, audio, input, HUD and persistence modules/tests;
- R4/R5/R6/R8/R9 authoring and runtime-boundary research.

Catalog verification is presently stopped by the known stale AX-AST-135 evidence incident. This
audit therefore names missing seams, but does not claim that post-recovery discovery will prove every
one requires a new capability.

## What current evidence proves—and does not prove

| Boundary | Proven now | Not proven |
| --- | --- | --- |
| Reference closure | Canonical resources/edges, domain direction, missing-target rejection, reachability from entry Game | Schema-owned enumeration of every nested/subresource/blob/product reference; conditional target-specific reachability |
| Capability lock | Sorted exact contract/version/evidence tuples and caller-supplied `APPROVED` bindings | Release artifact hashes, dependency closure, runtime ABI compatibility, target support, revocation/suspension at Build time |
| IR | Canonical round-trip, digest, unused top-level document pruning | Typed schemas, semantic compilation, resources, diagnostics, runtime ABI, system dependency order, executable entry point |
| Single-file output | Deterministic safe embedding, no network/editor string, CSP, readiness marker | Playable behavior, graphics/audio/input/save, resource decoding, browser compatibility, lifecycle teardown |
| Workbench release | Reproducible editor module embedding and transactional three-file publication attempt | Project-specific game output or absence of editor dependencies |
| Project corpus | v1/v2 carrier parity and deterministic readiness-page hashes | Genre behavior parity, real browser play, assets/media, saves, target failure/fallback and long-running lifecycle |

The most dangerous false positive is `__AX_GAME_READY__`: it currently means “canonical bytes were
embedded,” not “the game initialized and produced its first accepted frame.” AXGAMEIR2 must reserve
readiness for successful verification, owner publication, entry activation and first-frame receipt.

## Selected compilation architecture

```text
immutable native Project-v2 snapshot + target/build policy
  -> schema-owned reference enumeration
  -> target-aware reachability and product closure
  -> exact capability/adoption/revocation verification
  -> closed typed lowering registry
  -> canonical AXGAMEIR2 + runtime kernel + resource ledger
  -> independent decode/verify
  -> AXDIRBUILD1 / bounded single-file plan
  -> transactional publisher
  -> standalone bootstrap -> transactional runtime materializer -> Game loop
```

Compilation never creates WebGL, AudioContext, workers, timers, file handles, DOM nodes or editor
sessions. Materialization never reads `.axiom2`, authoring payloads, catalog/evidence directories,
candidate code, Project stores or editor state.

### Typed lowering registry

Use an explicit, generated registry rather than `kind` string switches scattered through Build:

```ts
interface RuntimeLowerer<I, O> {
  readonly documentFormat: string;
  readonly schemaVersion: number;
  readonly outputSection: string;
  readonly contract: CapabilityPin;
  enumerateReferences(input: I, context: EnumerationContext): ReferenceSet;
  validateTarget(input: I, context: TargetContext): readonly BuildProblem[];
  lower(input: I, context: LoweringContext): O;
}
```

Registry construction is generated from approved, adopted manifests. Entries are unique by nominal
document format/version, output section and lowering contract. Unknown versions, duplicate claims,
target-incompatible contracts, missing dependency pins and unadopted lowerers fail closed. Plugins or
Project data cannot register executable code at runtime. Candidate bytes are never discoverable by
the compiler.

Every lowerer receives only owned immutable typed inputs plus bounded query interfaces. It returns
plain owned data, stable diagnostics and declared dependency/product requirements. It cannot mutate
another section, allocate runtime owners, access filesystem/network/DOM, or hide a dependency.
Cross-system composition occurs in named pure compilers after each domain lowering succeeds.

### Required AXGAMEIR2 envelope

- format/compiler/runtime ABI versions and canonicalization profile;
- Project ID, exact Project and four domain revisions, source-package hash, target/quality/offline
  policy and entry Game/start Scene IDs;
- complete capability release pins: contract, version, release/artifact/evidence hashes, dependency
  closure, target ABI and lifecycle disposition checked at build time;
- source closure digest, lowering-registry digest, runtime-kernel hash and resource-ledger digest;
- stable-ID-to-dense-index maps plus reverse diagnostic maps, separately by nominal kind;
- typed Game, Scene, Asset and Data runtime sections described below;
- initialization dependency graph, entry activation plan, fixed clocks/seeds and deterministic policy;
- budgets, required/optional features and explicit fallback selections;
- resource descriptors with path/product ID, content hash, length, media type, license, decoder and
  compatibility tuple; bytes remain in the package ledger, not duplicated in IR;
- save schema/migration compatibility and persistence namespace;
- Problems/warnings with stable IDs and codes, excluding editor actions/private paths;
- IR body digest and signature/integrity metadata where the target requires it.

Authoring names may be retained for UI/captions/debugging, but identity is always typed stable ID.
Dense runtime indices are derived, section-local and never written back to the Project.

## Domain lowering and exact gaps

### Game

| Authoring area | Runtime product | Existing usable foundations | Completion gap |
| --- | --- | --- | --- |
| Game root / Flow | entry/route state machine, Scene activation/loading/rollback plan | scene transition and multi-scene activation point functions | No AXGAME2/AXFLOW2 lowerer, complete route reachability, failure/rollback materializer or standalone entry owner |
| Objectives | objective/step/outcome automata and effect bindings | objective outcomes and point play owners | No AXOBJ2 compiler over stable IDs, persistence/reset policy or general owner |
| Events & triggers | typed event graph, condition/effect lanes, retry/time policy | authored Event/trigger compilers and effect lanes | Existing launch path accepts separate example arrays; no AXEVENT2 lowering or complete closed effect registry |
| AI | behaviour/state/transition/perception/action plans and entity bindings | schedulers, authored bindings, perception/nav functions | Current coordinators construct narrow programs; no AXAI2 compiler/materializer or standalone supported-action matrix |
| Combat | factions, channels, rules, loadouts, hit/effect pipeline | combat owners and hit/effect primitives | No AXCOMBAT2 durable compiler, complete entity/Data binding or lifecycle owner |
| Physics Rules | layers/matrix/gravity/fixed-step/controller/event policy | AXPHYS1 and solver/replay primitives | Missing cross-domain `compilePhysicsRuntimePlan`; no transactional world materializer from authoring closure |
| HUD | responsive widget tree, bindings, focus/input/accessibility projections | layout/binding point functions | No AXHUD2 compiler/general runtime owner; current panels replace small records rather than a full HUD |
| Audio Mix | buses/sends/snapshots/ducking/caption/device fallback | browser graph and media point capabilities | No AXAUDMIX2 arbitrary-bus compiler, placed-source materializer, teardown/device-loss plan |
| Cinematics | sequence clock, tracks/cues/branches and presentation bindings | camera-shot, animation and timeline point functions | No AXCINE2 compiler, cross-lane clock/materializer or codec/fallback matrix |
| Players & Input | players, action maps, devices, remap/save boundary, camera pairing | semantic actions, bindings/controller/camera functions | No complete authored controls document lowerer, conflict policy, hotplug/remap persistence or standalone bootstrap |
| Save | save slots, schemas, defaults, migrations, checksums, failure policy | Data/save point functions | No Game save policy + Data schema lowering, transactional target adapter, quota/corruption/migration lifecycle |

Game effects must use a closed nominal command union. Authoritative effects may produce verified
receipts; cosmetic audio/VFX/HUD/camera presentation observes those receipts and has no reverse edge.

### Scene

| Area | Required runtime output | Exact gap |
| --- | --- | --- |
| Scenes/entities | dense entity hierarchy, activation flags, transforms and stable reverse map | Current IR copies Scene payload; no native-v2 Scene compiler or generic component registry lowering |
| Components | typed per-kind arrays and materializer recipes | Existing schemas/owners are fragmented and some retain `world` compatibility authority |
| Cameras | placed cameras plus Game behavior bindings | Missing `compileActiveCameraPlan`; no deterministic active-camera materializer |
| Lighting/environment | authored light/probe/fog plan and compatible bake needs | Missing R8 lighting compiler, quality projection and bake-product freshness contract |
| Terrain | render/collision/nav product references, tiles and streaming policy | Terrain point systems exist; no complete Scene-to-runtime product closure/stream owner |
| Navigation | intent/product references, agent profiles, query/following owners | NAVINT01 is experimental; no approved baker/materializer or stale-product handling |
| Streaming | cells/chunks, dependency sets, activation order, memory budgets and fallback | Existing tests cover point activation; no AXGAMEIR2 lowering and asset-owner handoff for a complete project |
| Placed prefab/model/audio/VFX/physics | stable instance/component IDs, overrides and product bindings | Model/prefab/physics/audio/VFX native authoring compilers/materializers remain missing or experimental |

Scene compilation validates parent/component dependency cycles, wrong-kind references, singleton
components, prefab override compatibility, transform bounds, start-camera availability, required
products and streaming closure. Runtime handles are never serialized.

### Asset

| Area | Required runtime output | Exact gap |
| --- | --- | --- |
| Models/meshes | buffers, bounds, LOD/meshlet policy, node/primitive/material/skin maps | GLB loading/viewing exists; no AXMODEL2 stable-subresource compiler or target buffer packager |
| Materials/textures | constrained PBR uniforms, semantic slots, samplers, packed channels, mips/variants | Current overrides are index-based compatibility; AXMATERIAL2/AXTEXTURE2 compilers/products absent |
| Rig/animation | dense skeleton/skin/clip/state products with stable reverse map | Playback primitives exist; no dependency-complete stable-ID runtime-build projection |
| VFX | immutable effect plans/quality variants and emitter materialization | Missing `compileVfxRuntimePlan`, stateless-field materializers and enforced one-way trigger projection |
| Audio/media | decoded/streamed media descriptors, captions, codec variants and budgets | Media authorities exist; no build packager/opener and placed-source runtime materializer |
| Physics | shape/compound/constraint/cooked product recipes | AXPHYS1 primitives exist; no complete product compiler/freshness/instance materializer |
| Prefabs | flattened/linked instance recipes, variant/nesting closure and override maps | No AXPFB1 compiler/general instance materializer with stable subresource identity |
| Derived products | exact recipe/source/capability/target keys and immutable bytes | Individual concepts exist; no unified verified product ledger, compatibility selection and stale refusal |

Only reachable, rights-cleared, verified immutable products enter packaging. Source GLB, Blender
files, thumbnails, editor previews, import jobs and caches are excluded unless an independent source
export was explicitly requested. A fallback is selected during compile and appears in IR; runtime
must not silently invent one after a decoder/product failure.

### Data

Required output includes compact typed table columns/indices, record and field stable-ID maps,
resolved default values, localization catalogs and fallback chains, immutable gameplay tuning,
campaign/default flags, save schemas and migrations. It excludes Data editor history, Runtime Watch,
Problems, selection and authoring formulas not approved for runtime evaluation.

Current Project normalization recognizes only top-level `data-schema` counts and generic payloads.
There is no complete schema/table/localization/save compilation pipeline into AXGAMEIR2, no target
locale slicing policy, no referential-index construction, and no persistence compatibility gate.
Build must reject missing required locale messages, schema cycles, wrong typed references, invalid
save migration chains and unsupported runtime formulas. Optional locales/fallbacks must be explicit.

## Reachability and resource closure

Current graph walking is necessary but too coarse: it starts at one Game and follows supplied edges,
then includes whole top-level documents. The final algorithm must be schema-owned and target-aware:

1. enumerate references from validated nominal document versions, never substring/key guessing;
2. seed entry Game, selected start route/Scene, mandatory Project settings, target accessibility/save
   policy and adopted runtime dependencies;
3. traverse stable document **and subresource** IDs through Game -> Scene/Asset/Data, Scene ->
   Asset/Data, Asset -> Asset and Data -> Data only;
4. expand prefab variants/nesting, material textures, rigs/clips, audio/VFX dependencies, derived
   products, Data schemas/rows/locales and runtime capability dependency closure;
5. evaluate only compile-time-declared target/quality variants. Runtime branches retain the union of
   every reachable branch unless a pure constant proof removes one;
6. bind every blob/product length/hash/license/compatibility and refuse dirty, missing or stale
   required products;
7. produce included/excluded/reason diagnostics and a canonical closure digest.

Reachability is not license permission or runtime support. All three gates must independently pass.
Deletion of an “unused” source is never implied by exclusion from a build.

## Runtime kernel and lifecycle

The standalone bootstrap has five phases:

1. verify bootstrap/runtime integrity and browser/host feature profile;
2. fetch/read, bound, decode and independently verify IR and resource ledger;
3. choose only compiler-authorized fallback variants and create a private candidate owner graph;
4. initialize in dependency order, publish the complete runtime atomically, activate the entry Game,
   and emit first-frame readiness;
5. advance fixed simulation clocks and presentation frames until pause/stop/navigation/page shutdown,
   then destroy in reverse order.

Recommended initialization order is resource readers/decoders -> Data/localization/save -> renderer,
audio and physics platform owners -> Asset products -> Scene entity/component worlds -> navigation,
AI, events, objectives, combat and flow -> input/camera/HUD/cinematics -> entry activation. Exact
dependencies are encoded as a DAG and topologically validated; no owner may observe a half-built
peer. On failure, destroy only successfully created candidate owners in reverse order and show one
accessible stable diagnostic. Never publish a partial runtime.

Teardown covers animation callbacks, input listeners, pointer lock/fullscreen, timers, RAF, workers,
AudioNodes/AudioContext, media elements/streams, WebGL/WebGPU objects and context handlers, physics/
navigation worlds, save flush state, resource URLs and caches. Teardown is idempotent and bounded.
Context/device loss rebuilds a presentation candidate from verified IR/products; authoritative state
continues or pauses according to declared policy and is never reconstructed from presentation.

## Errors and honest fallbacks

Errors are stable codes with affected typed IDs and safe creator/runtime text:

- `ir-integrity-invalid`, `ir-version-unsupported`, `runtime-abi-mismatch`;
- `capability-pin-missing|unapproved|suspended|revoked|target-incompatible`;
- `lowerer-missing|duplicate|failed`, `reference-closure-invalid`, `resource-missing|corrupt`;
- `product-stale|incompatible`, `license-blocked`, `budget-exceeded`;
- `feature-unavailable`, `decoder-unavailable`, `runtime-initialization-failed`;
- `save-unavailable|quota|corrupt|migration-failed`, `device-lost`, `runtime-crashed`.

Required authoritative systems fail launch. Optional presentation systems may use an exact Game-
approved compiler-selected fallback: lower quality, alternate codec/product, captions-without-audio,
reduced-motion VFX, dynamic/unlit lighting, or no persistence for a disclosed session-only game.
Missing physics, logic, input, required locale, save compatibility or authoritative Data never
silently degrades. Runtime fallback receipts are bounded diagnostics, not authored changes.

## Packaging and delivery

Use one semantic build plan for both forms:

- directory: `index.html`, content-hashed runtime module(s), `game.ir`, `manifest.json`,
  `licenses.json`, `build-report.json`, and content-addressed resources;
- single file: only for a measured bounded profile whose runtime and resources can be safely embedded;
  it contains exactly the same digests and runtime ABI, not a second implementation.

DIRBUILD01 is a strong experimental starting point for deterministic paths, hashes/SRI, licenses and
budgets, but it currently accepts opaque runtime bytes and generic resources. It needs the verified
AXGAMEIR2/resource plan and lawful lifecycle advancement. Publication follows the existing R10
immutable-generation plus `current.json` nine-state journal design. The optional `.axiom2` source
copy remains a separate reviewed transaction.

No output contains `src/app`, editor modules, Project save/open authority, authoring sessions,
catalog/approval clients, candidates/experiments, Blender bridge, filesystem source paths, telemetry
secrets, runtime watch state or mutable imported source bytes. A dependency-enforcement test should
compile the runtime entry graph and reject any editor/project-authoring import before packaging.

Direct `file:` support is an explicit compatibility profile, not a universal promise. Directory
output may require local HTTP for module/media semantics; the creator workflow must say so. Browser
support is a tested matrix of exact runtime ABI, graphics/audio/input/storage/codecs and fallback
profile, never “all modern browsers.”

## Performance and budgets

Measure cold phases separately at P50/P95/P99 with owned peak bytes:

- reference enumeration/reachability;
- each lowerer and cross-system compiler;
- canonical encode/hash and independent verify;
- resource transform/copy/hash and directory-plan compilation;
- runtime fetch/decode, initialization, first accepted frame and teardown;
- steady fixed tick, render frame, audio callback, streaming transition and save transaction.

Initial research corpus ceilings should cover 100,000 documents/subresources, 1,000,000 references,
65,536 packaged products and the existing per-system hostile matrices. These are corpus sizes, not an
excuse to replace lower approved budgets. Compilation should be O(resources + references + product
bytes), use stable maps/sets and bounded concurrency, avoid repeated canonical serialization, and
stream large product hashing/copying. Hot paths must not parse authoring JSON, resolve string IDs,
load editor modules or allocate unbounded temporary graphs.

Budgets include output bytes, compressed/uncompressed/decoded CPU bytes, GPU bytes, voices, bodies,
nav cells, entities/components, animation joints, particles, lights, workers and persistent save
quota. Compile rejects a known impossible target; runtime reports measured pressure only within the
authorized quality/fallback policy.

## Required test and evidence matrix

### Compiler/IR

- every native Game/Scene/Asset/Data document version has exactly one registered lowerer or an
  explicit editor-only classification;
- stable IDs survive rename/reorder/reimport; dense output and bytes are permutation invariant;
- unknown/duplicate/wrong-version lowerer, missing nested reference, illegal direction, cycles,
  stale product, dirty bake and capability mismatch reject;
- exact capability release/artifact/evidence/dependency/ABI pins, including suspension/revocation;
- hostile records: accessors/prototypes/proxies/sparse arrays/shared views/confusables/oversize values;
- one authored change changes only its expected IR/resource closure;
- encode/decode/hash parity across fresh processes and Windows/macOS/Linux.

### Runtime lifecycle

- failure before/after every owner creation/publication/entry activation and first frame;
- reverse teardown and zero retained listeners/timers/workers/audio/GPU/physics/nav owners;
- pause/resume, backgrounding, resize/DPI, controller hotplug, pointer-lock/fullscreen denial, audio
  activation denial, decoder failure, WebGL/WebGPU/context/device loss and recovery;
- deterministic fixed-tick traces, seeded randomness, event ordering and Play/standalone parity;
- cosmetic VFX/audio/HUD/camera cannot affect authority;
- save new/load/update/quota/corruption/migration/interruption and persistence-disabled fallback.

### End-to-end golden projects

Empty remains explicitly nonlaunchable. FPS, strategy, RPG, bowling, terrain, animation, Blender and
media-heavy native-v2 and migrated projects must each prove actual objectives/flow/input/Scene/
assets/Data, Play trace parity, standalone behavior receipts, byte-identical rebuilds, offline boot,
source reopen and output deletion independence. Add maximum closure/product/budget, every documented
fallback, corrupt/unsupported codec, wrong-kind ID, interrupted publication and prior-generation
recovery cases.

Run real browser automation on every supported profile. Acceptance requires a first-frame screenshot,
input-driven state change, Scene transition where applicable, rendered Asset, Data/localization read,
audio/caption result, save-reload result, clean shutdown, zero unexpected network, and accessibility:
keyboard, screen reader/status, 200% reflow, reduced motion, contrast and focus visibility.

The readiness flag must bind Project/IR/runtime/resource/capability digests and first-frame receipt.
A page saying “Game ready” is not acceptance evidence.

## Smallest capability seams to discover after recovery

Do not request these until fresh catalog composition confirms each gap:

1. `GAMEIRREG1` — closed typed lowerer registry and target compatibility verification.
2. `GAMEREACH2` — schema-owned subresource/product/capability reachability.
3. `GAMEIR2` — canonical typed runtime package compiler/encoder/verifier.
4. `GAMERUNTIME1` — editor-independent transactional owner materializer/lifecycle.
5. `GAMERESPACK1` — verified reachable resource/product packager and ledger.
6. `GAMEBOOT1` — bounded standalone bootstrap, feature/fallback negotiation and first-frame receipt.
7. Per-domain missing compilers/materializers already scoped in R4/R5/R6/R8; do not hide them inside
   a monolithic “build game” function.

The pure registry/reachability/IR compilers, resource packager, runtime materializer and publisher
have different trust/performance/failure properties and need separate contracts/evidence.

## Implementation sequence

1. After evidence recovery, repeat catalog discovery and map every authored format to approved
   compiler/materializer primitives, explicit editor-only classification or one Project requirement.
2. Add import/dependency tests that prohibit editor/authoring/catalog/candidate dependencies from
   the standalone runtime graph.
3. Define nominal AXGAMEIR2 sections, runtime ABI, resource ledger and generated lowerer registry;
   add exact encoder/independent verifier before adding owners.
4. Replace caller-supplied coarse edges with schema-owned reference enumeration and target-aware
   document/subresource/product reachability.
5. Implement Data/localization/save and Scene entity/component foundations, because all gameplay
   systems consume them.
6. Implement Model/Material/Texture/Rig/Animation/Audio/VFX/Physics/Prefab product compilation and
   resource packaging; require verified compatible products.
7. Implement Game Flow/Input/Events/Objectives/AI/Combat/Physics/HUD/Audio/Cinematics lowerers as
   separate typed compilers over the shared foundations.
8. Build the runtime lifecycle coordinator around already approved owners: candidate construction,
   atomic publication, entry activation, first-frame receipt and reverse teardown.
9. Advance the deterministic directory compiler/resource packager and transactional generation
   publisher; derive bounded single-file output from the same plan.
10. Run fault, performance, compatibility, accessibility and real-browser golden acceptance. Each
    missing capability follows request -> research -> contract -> experiment -> tests/benchmark ->
    independent approval -> atomic publication -> Project adoption -> fresh preview and explicit
    retry. Approval/adoption never auto-runs the blocked Build.
11. Only after project standalone parity is proven, remove the readiness-page builder and exclude the
    editor-workbench release from project Build. Keep the workbench release separately named if still
    needed for Axiom distribution.

## R10 completion rule

R10 is complete only when a native or migrated Project compiles through schema-owned typed
reachability into independently verified AXGAMEIR2; every reachable Game, Scene, Asset and Data
semantic is either materially executed or explicitly rejected/compiled to a disclosed fallback;
the exact adopted capability/runtime/product closure is pinned; a project-specific output is
published transactionally and starts offline without Axiom/editor/Blender/catalog/candidate state;
real input advances authoritative gameplay, assets render, audio/captions and localization work,
Scene transitions and saves behave according to policy, runtime owners fail and teardown safely,
Play and standalone traces agree, source remains separately reopenable, repeated builds are
reproducible, and the full browser/platform/accessibility/performance/fault corpus passes. Current
AXGAMEIR1 plus a deterministic “Game ready” page does not satisfy this rule.
