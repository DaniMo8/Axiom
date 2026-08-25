# entity, prefab, and spatial research

Status: ACTIVE RESEARCH — production implementation prohibited until the
experiment, specification, and approval gates pass.

## Primary-source findings

- Unity Entities stores equal component combinations in archetypes/chunks. Query
  iteration is dense, but adding/removing a component is a structural change that
  moves an entity; Unity explicitly warns that frequent moves are expensive.
- Bevy distinguishes dense table storage from sparse-set storage. Tables favor
  iteration; sparse sets favor frequent insertion/removal but add lookup cost.
- Box2D's dynamic tree is a pooled, index-addressed binary AABB hierarchy. It
  supports overlap/ray/shape queries, local proxy moves/enlargement, rotations,
  partial rebuilds, byte accounting, and validation. Query statistics report
  node and leaf visits rather than hiding traversal cost.
- Spatial-split BVH research improves static ray traversal but may duplicate
  primitives. That trade is poorly matched to mutable editor ownership and exact
  one-entity identity, so it is not the default mutable scene index.

Sources:

- Unity Entities archetypes and structural changes:
  https://docs.unity.cn/Packages/com.unity.entities@1.0/manual/concepts-archetypes.html
- Bevy ECS archetypes/tables/sparse sets:
  https://docs.rs/bevy/latest/bevy/ecs/archetype/index.html
- Box2D dynamic tree API and metrics:
  https://box2d.org/documentation/group__tree.html
- NVIDIA spatial-split BVH paper:
  https://www.nvidia.com/docs/IO/77714/sbvh.pdf

## Axiom-specific constraints

Authoring identity is durable 128-bit project identity. Runtime identity is a
world-local generation handle; neither array positions nor prefab-local IDs may
escape as durable references. Compilation must be deterministic by durable ID,
must repair or diagnose every reference, and publishes only after all capacity,
hierarchy, prefab, and component validation succeeds.

Axiom's initial component vocabulary is small and hot access is predictable:
transform/hierarchy, renderable, camera/light, bounds, authored metadata, and
later physics/gameplay handles. A fully generic archetype engine would add
structural-move and archetype-fragmentation complexity before evidence justifies
it. The control design is therefore compiled typed columns with a per-entity
component bitset and optional packed dense sets for rare/high-churn components.

## Novel candidate: two-temperature scene storage

The proposed layout separates storage by change temperature, not by one universal
ECS fashion:

1. Hot, widely present numeric components use slot-indexed typed columns. A
   generation handle resolves directly to a slot; systems scan a stable compiled
   active list and bit mask.
2. Rare or frequently attached components use swap-remove dense sets plus a
   slot-to-dense sparse map.
3. Static spatial leaves live in a deterministic BVH; dynamic leaves use a
   pooled fat-AABB tree. Queries traverse both into one fixed-capacity result
   queue with entity-handle tie ordering.
4. Prefabs remain immutable authoring templates plus sparse property-path
   overrides. Compilation flattens them; runtime never walks inheritance.
5. Structural commands are buffered and sorted by durable identity at tick
   boundaries. This prevents mutation during iteration and stabilizes replay.

This hybrid is rejected if an archetype/chunk control is at least 15% faster on
representative multi-component iteration without exceeding its memory by 10%, or
if the hybrid's structural update P95 exceeds 2 ms for 10,000 edits. The spatial
index is rejected unless it exactly matches brute-force query results, visits
under 20% of leaves at 100,000 mixed objects, updates 10,000 dynamic leaves under
4 ms P95 on the reference host, and owns no per-query typed-array allocation.

## Required experiment

`runEntitySpatialExperiment(entityCount, dynamicPercent, iterations)` compares
typed columns, sparse indirection, and archetype-like packed iteration using the
same deterministic transform/velocity corpus. It also compares brute-force and
hybrid indexed AABB queries, records bytes, checksums, update/query time, visits,
and exact ordered results. Inputs are entity count `[1,100000]`, dynamic percent
`[0,100]`, and iterations `[5,100]`. Timing informs adoption but correctness,
ownership, and deterministic checksums are hard gates.

## Measured result — 2026-08-07

The 100,000-entity, 10% dynamic, 25-iteration reference run produced:

| Control | Time | Storage represented |
|---|---:|---:|
| slot-indexed full scan | 10.7843 ms | 2,500,000 bytes |
| sparse map + packed values | 4.2355 ms | 1,760,000 bytes |
| packed active columns | 3.6236 ms | 280,000 bytes |

The deterministic grid control exactly matched brute-force results while visiting
900/100,000 leaves (0.9%): 0.2208 ms versus 3.8530 ms. This is evidence for
separating packed active columns from identity slots and for spatial hierarchy;
it is not evidence to adopt a uniform grid universally. Large bounds, clustering,
and unbounded worlds still require the specified static-BVH/dynamic-tree hybrid.

Decision: adopt two-temperature compiled storage. Reject a universal archetype
runtime for the first vocabulary; retain archetypes as a future control if
component diversity/structural churn measurements change. Promote no spatial
index until arbitrary-AABB, clustered, moving, ray, fixed-capacity, and update
tests pass—the grid remains experiment-only.

## Prefab review and decision

Unity's current prefab model keeps instances linked while allowing property,
component, and child overrides; nested/variant override levels can make the apply
target ambiguous. Godot's packed scenes preserve only owned nodes and explicitly
track editable child instances. Unreal distinguishes general level instances from
packed static forms and warns that unsupported components make packed output
incomplete. These systems demonstrate the value of linked immutable templates,
but also the danger of silent partial flattening and ambiguous override targets.

Sources:

- Unity instance overrides:
  https://docs.unity3d.com/Manual/prefabs-override.html
- Unity multi-level override targets:
  https://docs.unity3d.com/Manual/PrefabOverridesMultiLevel.html
- Godot `PackedScene` ownership/editable instances:
  https://docs.godotengine.org/en/stable/classes/class_packedscene.html
- Unreal level instances and packed-level limitations:
  https://dev.epicgames.com/documentation/en-us/unreal-engine/level-instancing-in-unreal-engine

Axiom adopts immutable prefab templates plus sparse typed property overrides, but
never derives persistent child IDs from array position or a runtime hash. Every
instance owns an explicit prefab-local-ID → durable scene-UUID map created as
authoring data. This costs 32 bytes of identity text per local entity in canonical
project form, but makes reference repair, diffing, undo, reordering, and migration
auditable. An override names exactly one template asset, local entity, component,
and field; apply-to-template is a separate command and cannot infer a nested level.

Novel safety rule: compilation emits an override-consumption ledger. Every input
override must resolve and be consumed exactly once. Stale paths, duplicate paths,
type changes, removed entities, and unknown fields reject the candidate rather
than becoming invisible orphan metadata. Rebase tooling may later repair them,
but runtime compilation never guesses.

## Dynamic-tree control result

The first 3D surface-area insertion control exactly matched brute force for
10,000 distributed AABBs and completed the reference test in 77.60 ms. It is
rejected for production: 1,000 identical boxes produced height 500, proving that
SAH insertion and deterministic tie-breaking alone do not bound adversarial
height. The failure is retained as a regression corpus. Phase C therefore
requires local rotations plus explicit height/area metrics and validation; merely
passing ordinary distributed queries is insufficient.

## Nested prefabs and render-work research — 2026-08-07

Unity retains nested prefab links and distinguishes the nearest source from the
original source; its multi-level model confirms that an override needs an explicit
target level. Godot's `PackedScene` triggers child-scene instantiation and records
editable child-instance paths. Axiom will not reproduce either editor's implicit
path semantics: a nested placement names a dependency template, a stable placement
ID, a parent local ID, and a complete identity map. Dependency templates form a
validated DAG. Flattening occurs dependency-first and emits a provenance tuple for
every output `(owning template, placement path, local ID)` plus exact mapping and
override consumption ledgers. Cycles, diamond ambiguity, stale mappings, and any
unconsumed override reject the whole candidate.

Sources:

- Unity nested prefabs and nearest-source semantics:
  https://docs.unity3d.com/Manual/prefabs-introduction.html
- Godot child-scene instantiation and editable-instance ownership:
  https://docs.godotengine.org/en/stable/classes/class_packedscene.html

For exact picking, the 1997 Möller–Trumbore method avoids stored plane equations,
which is attractive for Axiom's memory target. The selected pipeline is broad-
phase dynamic-tree candidates followed by object-space ray/triangle refinement;
world-space vertex copies are rejected. Static primitive-local triangle BVHs are
still an experiment gate because a brute-force refinement may win for small meshes.

- Möller and Trumbore, *Fast, Minimum Storage Ray-Triangle Intersection*:
  https://www.graphics.cornell.edu/pubs/1997/MT97.pdf

### Exact-refinement acceleration hypothesis

Before adopting a full per-primitive triangle BVH, Axiom tests fixed groups of 32
source-order triangles with one conservative local AABB per group. This costs 24
bytes per group (0.75 bytes/triangle at full groups), has trivial deterministic
construction, preserves original triangle identity, and may exploit exporters'
usual spatial index locality. It is rejected if either a coherent grid or the same
triangles under deterministic index-order shuffling fails to reduce refinement
P95 by 30%, if a localized ray visits more than 60% of triangles, or if construction
exceeds 100 ms for 100,000 triangles. A rejected block control does not weaken the
linear correctness path; a full median/LBVH remains the next measured candidate.

Result: REJECTED. On a 20,000-triangle 100×100 grid, 32-triangle local AABBs
visited 96 coherent triangles using 15,000 bytes, but deterministic triangle-order
shuffling expanded group bounds until the same localized ray visited all 20,000.
The control therefore fails the adversarial 60% gate despite its coherent gain.

The corrected allocation-free linear AX-RAY-003 control measured 2.91–3.43 ms
after warmup for 20,000 triangles and 14.70–15.35 ms for 100,352 triangles on
the reference host, with exact source-triangle identity. Linear refinement is
therefore retained for primitives up to 25,000 triangles and as the correctness
oracle. It is not sufficient for the loader's roughly two-million-triangle upper
bound; the next candidate must be order-invariant and beat this oracle while
bounding construction bytes and traversal stack ownership.

The deterministic longest-centroid-extent median BVH passed that next gate. On
20,000 coherent and adversarially shuffled triangles it preserved the exact
linear-oracle ray parameter while visiting at most 16 leaf triangles. Encoded
leaf ranges and a 32-entry stack bound persistent storage to `20n+176` bytes.
The exact two-million-triangle accepted boundary built and validated in 3.79 s.
AX-RAY-004–008 are now production-integrated for rigid instances; skinned and
singular instances retain the conservative sphere fallback pending animated-BVH
refit research.

WebGL2 core instancing is the portable repeated-mesh baseline. The community-
approved `WEBGL_multi_draw` extension can combine argument lists and exposes
`gl_DrawID`, but remains optional and requires extension-specific shader source.
It therefore cannot define correctness. `EXT_mesh_gpu_instancing` demonstrates
TRS accessor ownership for asset-authored batches, but its own motivation warns
that large predefined batches can defeat per-instance culling. Axiom instead
builds frame-local visible batches after spatial culling and measures the break-
even point against ordinary draws.

Sources:

- Khronos `WEBGL_multi_draw` specification:
  https://registry.khronos.org/webgl/extensions/WEBGL_multi_draw/
- Khronos glTF `EXT_mesh_gpu_instancing` specification:
  https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Vendor/EXT_mesh_gpu_instancing

### Novel render-work proposal: one canonical work key, two submission backends

Each visible opaque item receives a fixed-width key ordered by pass, program,
material/sampler signature, primitive owner, and stable entity handle. A stable
radix/control sort creates maximal adjacent runs. The correctness backend issues
ordinary draws. The optimization backend may convert only repeated compatible
runs to instancing or extension-gated multi-draw. Both consume the same ordered
work and must produce equivalent pixels and selection identity. This avoids a
separate batching scene graph and makes optimization reversible.

Adoption gates: sorting must beat stable comparison sorting by at least 20% at
100,000 items without more than 24 bytes/item scratch; instancing must reduce CPU
submission P95 by at least 15% for repeated runs without increasing GPU P95 by
more than 5%; multi-draw needs a further 10% CPU improvement over instancing on
two available implementations. Small-run thresholds are measured, not guessed.
Transparent items retain stable back-to-front depth order and are never reordered
by material across depth. Selection outlines begin with a selected-object mask
plus depth-aware edge composite; geometry inflation is the fallback when mask
targets exceed the active tier's memory budget. Both require occlusion, thin-
geometry, alpha-mask, DPR, and context-loss image evidence.

### Measured render-work and nested-identity controls

At 100,000 deterministic work items, the first generic five-column radix design
was rejected: 32.68 ms versus 31.33 ms for the comparison-sort control. Packing
the bounded pass/program/material/primitive fields into one unsigned 32-bit state
key reduced the stable algorithm from twenty byte passes to eight. Five reference
runs remained exact and measured 19.26, 6.80, 16.35, 6.79, and 6.70 ms versus
30.08–34.89 ms for comparison sorting. It passes the 20% gate after warmup and
uses 1,201,024 bytes (two 100,000-entry index arrays, one packed-key column,
and 256 counters). The generic
design remains rejected; only bounded packed-key sorting advances to specification.

At the maximum tested nested corpus (eight template levels, four placements per
level, 87,380 expanded entities), compact `(template, placement, local)` columns
exactly matched materialized-path traversal order while using 524,280 bytes versus
1,682,888 bytes. The reference run measured 8.94 ms versus 12.92 ms. This supports
tuple provenance internally; serialized authoring paths remain explicit and
human-auditable at the project boundary.

## Production identity seam review — 2026-08-07

glTF 2.0 node indices are references within one asset document; the core schema
does not define a persistent node UUID. Axiom's current project envelope, by
contrast, already requires UUIDv7 identity for durable scene records. Treating a
glTF node index, name, traversal path, or content hash as a scene entity ID would
make references silently change after reimport, hierarchy edits, duplicate asset
placement, or exporter reordering.

Decision: production scene compilation accepts an explicit complete node-to-scene
UUID map and compiles it through AX-ENT-001. It never invents durable IDs. The
single-asset viewer may create deterministic content-scoped preview UUIDs so its
render, spatial, and picking paths exercise the same handle machinery, but those
IDs are explicitly ephemeral and cannot cross the project/prefab/save boundary.
Multiple placements of one asset must receive different authoring UUID maps.

The binding owns a node-order handle column in addition to the stable-ID-order
entity world. This avoids binary UUID lookup in visibility and picking loops:
node index remains an asset-local dense lookup key, while every published spatial
leaf and render item carries the compiled generation handle. The extra cost is
eight bytes per node and is rejected if a control shows that per-frame UUID lookup
is faster or if binding creation exceeds five seconds at 100,000 nodes. Binding
publication is candidate-first, and destroying it invalidates the compiled world
before releasing the node-handle column.

Primary source: Khronos glTF 2.0 specification, node and index semantics:
https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html

## 3×4 affine instance-stream hypothesis — 2026-08-07

WebGL2 core `drawElementsInstanced` and `vertexAttribDivisor` are the portable
submission authority. `WEBGL_multi_draw` remains an extension optimization whose
typed-array offset parameters avoid temporary views. Axiom will not require
`gl_DrawID` or extension shader source for correctness.

A full per-instance `mat4` costs 64 bytes and four attribute locations. Axiom
already prohibits non-affine node matrices and non-uniform rendered scale, so the
last matrix row is always `[0,0,0,1]`. Packing three rows as
`[m0,m4,m8,m12]`, `[m1,m5,m9,m13]`, `[m2,m6,m10,m14]` reconstructs positions
exactly at Float32 precision using three attributes and 48 bytes. This is preferred
to quaternion/translation/scale packing: the latter is smaller but adds
decomposition, reflection-sign policy, quaternion canonicalisation, and shader ALU.

Experiment gate: across 100,000 deterministic affine transforms, row packing must
reconstruct every retained component exactly, save exactly 25% upload bytes,
remain deterministic, and cost no more than 1.5× a full-matrix copy after warm-up.
Failure retains full matrices; passing only permits specification. Sources:
Khronos WebGL 2 specification and Khronos `WEBGL_multi_draw` revision 8.

Result: REJECTED as the default. The 100,000-instance reference run reconstructed
exactly and reduced 6,400,000 bytes to 4,800,000, but packing measured 1.36 ms
versus 0.57 ms for a full-matrix copy (2.38×), failing the 1.5× CPU gate. Core
instancing therefore advances with direct 64-byte matrix copies. The 3×4 layout
may only be reconsidered by a separate end-to-end GPU upload/frame experiment.

## Core-instancing browser result — 2026-08-07

A Chrome 151/WebGL2 research page compared completed indexed work using the actual
64-byte matrix path: ordinary `uniformMatrix4fv` plus one draw per instance versus
one `bufferSubData` plus `drawElementsInstanced`. One- and two-item samples remained
below timer resolution; three items broke even at approximately 0.001 ms/group.
At four items ordinary submission measured approximately 0.147 ms/group versus
0.002 ms instanced. Runs 6–128 remained materially faster in the instanced path.

Decision: adopt core instancing only for adjacent canonical rigid runs of at least
four with identical primitive/material/program state. Preserve ordinary draws for
short runs, skinned instances, transparency, and every failure. Use full 4×4
matrices and locations 5–8, leaving locations 0–4 compatible with both rigid and
skinned mesh VAOs. The minimum WebGL2 vertex-attribute guarantee is sufficient.
Optional multi-draw remains unapproved until two implementations beat instancing.
