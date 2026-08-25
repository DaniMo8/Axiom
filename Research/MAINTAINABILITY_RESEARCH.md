# maintainability and hot-work research

Status: REVIEWED FOR SPECIFICATION — NO FUNCTIONS APPROVED  
Date: 2026-08-06

## Measured problem

The production behavior is verified, but reviewability is below Axiom's stated
standard. `src/assets/glb-scene.ts` is 46,056 bytes/388 physical lines with 75 lines
over 160 characters and a 1,744-character maximum. `src/app/scene-engine.ts` is
35,759 bytes/260 lines with 48 lines over 160 characters and a 1,994-character
maximum. Similar compression exists in GPU resources, tools, experiments, and tests.

The frame loop performs three avoidable categories of work:

- GPU byte ownership is summed by walking every mesh and texture every frame even
  though ownership changes only on creation, loss, restoration, or destruction.
- graph transforms, joint palettes, and skinned bounds run while animation is paused
  and no authored transform changed;
- instance world centres are materialized by the application and visibility code then
  independently transforms local centres again, maintaining two calculations.

The adopted replacement is a world-space sphere owner. Pose preparation computes
each centre and conservative radius once; both visibility and transparent sorting
consume those values. Keeping AX-CUL-004 unchanged preserves existing callers and
tests, while a new world-space queue function makes the cheaper ownership explicit.
This is preferable to caching matrix scale separately because it eliminates rather
than relocates the duplicate transform and three per-instance vector norms.

Queue storage is CPU memory and must not be added to the GPU ledger. A separate
preparation-storage ledger counts unique `ArrayBuffer` owners exactly once, including
visibility and all five material-pass queue arrays. This keeps diagnostics honest and
prevents shared subarray views from being double-counted.

The governance verifier classifies reachability with regular expressions, does not
reject overlap between production/foundation manifests, and does not validate every
registry evidence reference. It is useful but not strong enough to police the larger
engine planned after Milestone 19.

## Alternatives considered

### Large rewrite

Rejected. Replacing loader or renderer structure and behavior together destroys the
pixel/performance baseline and makes regressions difficult to localize.

### Pure mechanical formatting first

Useful only as a controlled first step. It reduces diff ambiguity for later moves but
does not create ownership boundaries. A formatter must preserve comments, string and
shader bytes, numeric literals, imports, and runtime behavior. No downloaded formatter
or runtime library is permitted.

### Compiler-backed source analysis

Preferred for governance. The project already requires the pinned TypeScript compiler;
its parser can distinguish imports/exports/functions from comments and strings. This is
development tooling, not an engine runtime dependency. A self-written token scanner is
the fallback if compiler API compatibility proves unstable.

### Domain modules with explicit cold/hot boundaries

Preferred. Move complete ownership units and test them before production integration:

- GLB container and bounded response/file ownership;
- validated accessors and usage roles;
- material/image/sampler parsing and decode budgets;
- animation/skin parsing;
- mesh/node/scene assembly;
- renderer resource lifecycle;
- fixed simulation and pose publication;
- visibility/material preparation;
- draw submission and diagnostics;
- pointer/camera interaction adapters.

Cross-module callables require normal AX contracts and tests before integration. Types
and immutable constants may move without pretending they are callable functions.

## Dirty-generation model

Four monotonic safe-integer generations are candidates:

- `resourceGeneration`: GPU ownership changes; recompute byte ledger once.
- `poseGeneration`: animation sample/additive/root motion changes local transforms.
- `worldGeneration`: hierarchy or authored transform changes world matrices/centres.
- `cameraGeneration`: view/projection/viewport changes visibility and sorting.

Derived owners retain the generation tuple they consumed. A frame skips only work whose
dependencies match. Counter overflow is handled by resetting all generations and
invalidating every derived owner in one cold operation; it never wraps silently.

Static visible queues still rebuild when camera/viewport changes. Transparent distance
sorting still rebuilds when camera or world state changes. GPU drawing continues every
frame; dirty generations only skip CPU preparation proven unchanged.

## Novel hypothesis: change cones

The future command system, asset dependency graph, trigger index, save delta, and render
dirty state all need change propagation. Rather than create five unrelated invalidation
systems, each mutation can publish a small typed change cone. Domain adapters expand the
cone into their own generations/queues. This may reduce bookkeeping and improve causal
diagnostics, but must be rejected if generic indexing costs more than direct flags.

Milestone 19 tests only the renderer-specific generation model; it does not prematurely
install a universal change graph.

## Experiments and adoption gates

1. Capture current Chrome reference pixels, P50/P95/P99 CPU, GPU time, typed-array
   allocations, and standalone hash before restructuring.
2. Format/move one ownership domain at a time; run compile, unit, integration, and
   governance gates after every move.
3. Require no active source line over 160 characters except documented shader/template,
   generated fixture byte data, and unavoidable URL literals; exemptions are explicit.
4. Require production and foundation manifests to be disjoint, every source classified,
   every production module reachable, and every evidence path resolvable.
5. Compare current and cached GPU-ledger cost at 1, 100, 1,000, and 4,096 instances.
   Adopt only with identical bytes and no regression outside measurement noise.
6. Compare current and generation-skipped preparation for animated, playing, paused,
   static, camera-moving, and context-restored scenes. Every invalidation transition must
   match the control implementation's queues, bounds, pixels, and diagnostics.
7. Keep zero typed-array construction in the warm 120-frame browser tripwire.
8. Preserve the deterministic standalone artifact bytes unless production source moves
   necessarily change embedded module URLs; if changed, require two byte-identical builds
   and record the new hash.

## Stop conditions

- Any move that needs behavior changes is reverted and specified as a separate function.
- Any dirty skip that changes authoritative animation/root motion, visibility, sorting,
  context restoration, or reference pixels is rejected.
- Any compiler-backed governance step that depends on unstable private TypeScript APIs is
  rejected in favor of the public parser/scanner surface or a self-written scanner.
- Non-adopted M14 experiments are archived only after proving no production reachability
  and preserving their research/results; IDs are retired, never reused.

The final reachability audit found exactly four M14-only implementation modules and
no production imports: skin-aware collapse, pose-aware attribute QEM, surface-error
measurement, and LOD hysteresis. Their only consumers are the retained M14 test and
two experiment labs, so freezing them outside `src/` removes active API drag without
losing reproduction evidence.

## Evidence basis

- Local source/line and frame-loop measurements, 2026-08-06.
- TypeScript compiler API repository: https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API
- ECMAScript modules: https://tc39.es/ecma262/multipage/ecmascript-language-scripts-and-modules.html
- Existing Axiom browser, allocation, context, asset, and deterministic build gates.

## 2026-08-06 glTF boundary revalidation

The current Khronos glTF 2.0.1 specification still defines independent normative
domains for GLB structure, buffers/buffer views/accessors, geometry and skins,
textures/images/samplers, materials, nodes/scenes, and animations. Axiom therefore
uses those ownership boundaries instead of arbitrary line-count splits. The stable
`glb-scene.ts` facade preserves consumers while implementation modules are moved.

Adopted boundaries:

- `gltf-types.ts`: data ownership only; no callable behavior or runtime output.
- `glb-container.ts`: GLB header/chunk/JSON/BIN validation only.
- `glb-loader.ts`: bounded byte acquisition, predecode image inspection, decoded
  image rollback, and URL/File entry points.
- `gltf-parser.ts`: current scene composition owner pending accessor, material,
  animation, mesh, and hierarchy extraction behind separately specified seams.

The facade is intentionally not a second implementation. It only re-exports the
approved public contracts, avoiding import churn and preventing a loader/parser
cycle. A private helper crosses a module boundary only after receiving a typed
contract and isolated tests. Rejected alternatives were duplicated validation,
an untyped shared “utility” module, and exported internal views with mutable
buffer ownership.

Primary source: Khronos glTF 2.0.1 specification, sections 3.5–3.11 and 4.2–4.4,
https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html.
