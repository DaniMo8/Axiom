# R4 Physics and Prefab Asset editor programmer audit

Status: recovery-safe design audit; no production or approval claim  
Date: 2026-08-24

## Decision

Axiom should not build new Physics or prefab runtimes for these editors. It should
add two durable Asset authoring documents and two DOM-free, revision-fenced
authoring sessions that compose the approved foundations already present:

- `AXPHYS1` compilation/encoding and the approved Physics runtime authorities;
- `AXPFB1`, stable prefab-local identity, nested DAG flattening, sparse instance
  overrides, Scene placement, ordinary Project persistence, isolated Play owners,
  dependency analysis and standalone IR/build boundaries.

The missing product layer is authored identity, revision fencing, preview and
transactional editing. The editor UI must be only a client of that layer. A Scene
instance must never become the authority for reusable Physics or prefab content,
and a preview/runtime handle must never enter an authored document.

## Evidence inspected

The following approved capabilities materially constrain the design.

| Area | Approved foundation | What it proves | Important limit |
|---|---|---|---|
| Physics Asset | AX-ADB-078..080 | Exact bounded `AXPHYS1` compile, canonical encode and hostile canonical decode | Shape, constraint and ragdoll IDs are array ordinals; no authoring revision or editor transaction |
| Physics UI | AX-APP-423..426 | Visible validation/export/project publication and exact listener teardown | Raw JSON editor; publication uses the legacy `scene.axiom` catalog kind; no structured editing or stable subresource identity |
| Physics runtime | AX-PHY-001..098 | Bounded worlds, bodies, contacts, queries, static collision, joints, character control, replay, Scene binding, rotation, events and compound rigid simulation | Runtime owners/handles are disposable; there is no approved general `AXPHYS1`-to-runtime materializer |
| Prefab template | AX-ENT-005..008 | Stable 32-hex local IDs, topology, masks, translation, 10,000 entities and depth 1,024 | Template stores only mask and translation, not complete Scene component documents |
| Nested prefab | AX-ENT-009..012 | Deterministic DAG flattening, placement IDs, occurrence paths, cycle rejection, depth 64 and 100,000 expanded entities | Nested plan is a derived owner; placements are not persisted by `AXPFB1` |
| Prefab authoring | AX-ENT-017..022 | Borrowed-template session and atomic sparse mask/translation overrides | Not revision-fenced; no topology/component edits, variants, nested placement edits or durable receipts |
| Prefab persistence | AX-ENT-023/024, AX-PRJ-091/092 | Canonical `AXPFB1` round trip and journaled Project registration/open | `AXPFB1` persists one flat template only |
| Scene placement | AX-WLD-031/035/036, AX-APP-234/235/238/239 | Stable Asset reference placement and atomic arrays | World-era schema; renderer residency remains separate |
| Scene override lifecycle | AX-WLD-040/051/055/056, AX-APP-331/332 | Position override/revert, override summary, asset/variant propagation and atomic unpack | Only position axes are first-class; “variant” selects another Asset ID rather than a reusable variant document; no apply-back |
| Project dependencies | AX-PRJ-093/094 | Bounded stable reference analysis and descriptive streaming plan | Analysis does not load, cook or activate Assets |
| Prefab rendering | AX-GEN-022/023 and later indoor residency foundations | Explicit durable local-key render mapping and geometry sharing | Static, image-free foundation; general image, skin and animation handoff is not established here |
| Play | AX-PLY-022/023 and Project/runtime fork contracts | A runtime prefab may be owned independently and Play changes can be reviewed explicitly | Generic whole-prefab authoring fork/apply is absent |
| Standalone | AX-PRJ-161 and build verification | Editor-independent deterministic boot from validated game IR | Game-specific Physics/prefab materialization and packaging still require exact IR compiler coverage |

This audit does not reinterpret “approved foundation” as approval for a broader
editor. In particular, the raw Physics UI, indoor prefab pipeline and generic unit
Play owner do not prove a complete creator-facing Physics/Prefab workflow.

## Ownership model

### Physics

- **Asset** owns reusable collision shapes, mass properties, physical-material
  defaults, constraint/ragdoll definitions, source provenance, cook recipes and
  immutable derived collision products.
- **Scene** owns body/collider/joint/trigger instances, their transforms, enabled
  state and sparse per-instance overrides. It references the Physics Asset by
  stable Asset ID and, where needed, stable subresource ID.
- **Game** owns fixed-step/gravity policy, collision matrix, simulation and
  controller rules, event interpretation, determinism requirements and runtime
  quality ceilings.
- **Data** optionally owns surface-response, damage, vehicle or character tuning
  tables through stable Data IDs.

### Prefabs

- **Asset** owns reusable entity/component hierarchy, nested prefab dependencies,
  exposed parameters, named variants and defaults.
- **Scene** owns each placement, Scene entity identity, placement transform,
  parent, activation and sparse instance override patch.
- **Game** owns when/how instances spawn or despawn and how their behavior is
  driven. It does not own reusable hierarchy bytes.
- **Data** owns referenced configuration values, not copied component payloads.

Project coordinates cross-domain publication but is not an authoring domain.
Creation publishes referenced Asset/Data candidates before Scene candidates.
Deletion walks dependants in reverse and requires an explicit repair plan.

## Identity rules

Names are presentation. The following identities are durable authored truth:

### Physics document identities

- `assetId`: Project-wide stable typed Asset ID; visible and copyable.
- `shapeId`: stable 32-hex ID, independent of display order.
- `materialSlotId`: stable 32-hex ID for a physical-material binding.
- `constraintId`: stable 32-hex ID.
- `ragdollLinkId`: stable 32-hex ID.
- `cookRecipeId`: stable 32-hex ID.

Current `AXPHYS1` uses integer array ordinals. Therefore the richer authoring
document must compile stable IDs to canonical dense ordinals and emit a frozen
ID-to-ordinal table as part of the derived product receipt. Reorder must not change
stable IDs. No Scene reference may persist a dense ordinal when it can persist a
stable subresource ID. The existing `AXPHYS1` bytes remain a derived portable
artifact until a new format is independently approved; the editor must not silently
claim that its ordinal fields provide durable identity.

### Prefab document identities

- `assetId`: Project-wide stable typed Asset ID.
- `prefabLocalId`: existing 32-hex entity identity; never regenerated by rename,
  reorder, reparent, reimport or variant creation.
- `componentLocalId`: stable 32-hex identity per component, required because a
  component mask cannot identify editable component payloads.
- `nestedPlacementId`: existing 32-hex placement identity, unique within the
  owning prefab.
- `exposedPropertyId`: stable 32-hex identity for one safe override surface.
- `variantId`: stable 32-hex identity; name is not identity.

The approved nested occurrence key (`rootPrefabId/placementId/.../localId`) is a
deterministic derived address, not portable authored identity. It may change when
an ancestor placement changes. Scene instance patches therefore store a structured
chain of stable placement IDs plus terminal local/component/property ID, and the
compiler derives and verifies the occurrence key at a fenced dependency revision.
Stale paths become Problems; they are never retargeted by display name.

Runtime body handles, joint handles, renderer node indices, entity array slots,
shape ordinals, nested occurrence indices and cache keys are never persisted.

## Physics Asset authoring document

Proposed design name: `AXPHYSASSETDOC1`. This is a contract name, not an approved
format or production capability.

The canonical authoring snapshot contains:

1. document version, Asset ID and monotonically increasing revision;
2. display metadata separated from identity;
3. stable-ID shape records for box, sphere, capsule, convex and later governed
   mesh/heightfield references;
4. local transform, source binding, generation recipe and validation state per
   shape;
5. body mass mode, mass, center of mass, inertia, friction, restitution and
   physical-material reference;
6. stable-ID constraints with stable endpoint references and limits;
7. stable-ID ragdoll links to Rig Asset/Bone IDs, shapes and constraints;
8. cook recipes with target/profile, source hashes, parameters and fallback;
9. typed Asset/Data dependency references;
10. no derived bytes, preview state, runtime state, host path or UI layout.

The first compiler can lawfully target only the subset represented by approved
`AXPHYS1`: box/sphere/capsule/convex shapes, one body, fixed/hinge/ball constraints
and ragdoll links. Mesh/heightfield cook recipes must remain unavailable with an
honest reason until their authored source and materializer contracts exist.

### Physics editing session

The smallest missing boundary is one DOM-free session:

`open exact document revision -> query -> preview command -> apply preview once -> receipt -> close`

Opening independently owns a validated snapshot and exact dependency revisions.
Queries return frozen copies. A preview contains command ID, document/Asset ID,
base revision, canonical command, read/write ID sets, dependency digest, resulting
Problems, derived invalidations and before/after cost estimate. Apply accepts only
that preview, rechecks all revisions, validates the complete candidate, advances
once and returns a frozen receipt binding before/after hashes. Repeated, foreign,
closed, reordered or stale previews reject without mutation.

Required commands include add/remove/duplicate/reorder shape; edit transform and
parameters; generate primitive/convex candidate; set body/material values; add/edit/
remove constraint; map/unmap ragdoll link; edit cook recipe; replace source; and
restore prior validated generation. Remove previews enumerate every dependent
constraint, ragdoll link, Scene use and cook product. No automatic cascade is
permitted without an explicit repair patch in the same transaction.

### Derived Physics products

Cooked collision is immutable Asset-derived data, keyed at minimum by:

`Asset ID + authoring revision + source hashes + stable shape IDs + recipe ID and
version + cooker capability/version + target platform/profile + scale/unit policy +
determinism mode`.

The product manifest contains product hash, canonical `AXPHYS1` hash where used,
ID-to-ordinal mapping, bounds, byte/count/complexity metrics, warnings and exact
inputs. A cook never mutates authored source. Candidate products remain staged;
publication swaps the validated generation atomically. Failure or cancellation
leaves the prior generation live. Cache eviction may delete reproducible bytes but
cannot delete authoring truth or the last packaged validated generation.

Test-drop, collision preview and ragdoll preview run in isolated disposable worlds.
Reset reconstructs from the exact authoring snapshot. Preview impulses, contacts,
sleep, runtime pose and solver caches never flow back. Only an explicit reviewed
authoring command may adopt a computed center, inertia or generated shape.

## Prefab Asset authoring document

Proposed design name: `AXPREFABASSETDOC1`. It extends the authoring truth that
`AXPFB1` cannot currently express:

1. Asset ID, document version and revision;
2. stable local entities with parent local IDs, order, display names and complete
   versioned component records;
3. stable component-local IDs and typed stable references;
4. nested placement records (`placementId`, child Asset ID, child revision policy,
   parent local ID and local transform);
5. exposed properties that map stable property IDs to explicit component fields,
   with type/range/enum and override policy;
6. a Base value set plus named variants keyed by stable variant ID and stored as
   canonical sparse patches over Base;
7. source/reimport recipe and provenance;
8. no expanded occurrence rows, Scene entity UUIDs, renderer objects, Play state or
   derived package bytes.

The existing `AXPFB1` encoder remains usable for its exact flat mask/translation
subset. A complete prefab editor cannot be represented by `AXPFB1`; silently
discarding components, nested placements, exposed properties or variants on Save
would be data loss and is prohibited.

### Prefab editing session

Use the same revision-fenced query/preview/apply/receipt lifecycle as Physics.
Commands include entity/component create, remove, duplicate, reparent and reorder;
component field edit; nested placement create/remove/retarget; expose/unexpose
property; Base edit; variant create/rename/duplicate/remove and patch/revert;
reimport merge; and validate. UI and agents submit exactly the same commands.

Every command preview returns stable affected IDs, dependency and cycle results,
Scene usages, overrides made stale, standalone impact and explicit repair options.
Apply publishes the complete document atomically; it never edits expanded Scene
entities or nested plan storage directly.

### Nested dependencies and cycles

The authoritative dependency graph is Asset ID based. Before publication, compose
the complete candidate graph using exact dependency revisions and reject:

- direct or transitive cycles, including a replacement/reimport that introduces one;
- missing/wrong-kind child Assets;
- duplicate placement IDs;
- missing attachment local IDs;
- expansion beyond 100,000 entities, dependency depth beyond 64, local template
  limits or package budgets;
- dependency drift between preview and apply.

Cycle diagnostics show the minimal stable Asset-ID/placement-ID path and support
Copy IDs/Locate. The approved `createNestedPrefabPlan` is the derived compilation
oracle for the representable topology, not the durable document store.

## Scene instances and overrides

A Scene prefab instance stores:

- Scene entity/instance ID;
- Prefab Asset ID and selected stable variant ID;
- resolved Asset revision/hash policy;
- placement transform and activation;
- canonical sparse patch rows addressed by structured stable local path,
  component-local ID/property ID and typed value;
- no copied Base hierarchy and no runtime handles.

Resolve order is `Base -> variant patch -> Scene instance patch`. Each layer is
independently inspectable. The Inspector shows inherited, variant and instance
values, with Revert beside every instance override. Current AX-WLD-040 can remain
the approved position-axis subset but does not constitute general override support.

### Unpack

Unpack is an atomic Scene transaction. It resolves the exact fenced prefab graph,
variant and instance patches, allocates stable Scene entity/component IDs for the
entire expansion, validates references and budgets, then removes only the prefab
link after ordinary Scene entities are ready. The approved AX-WLD-056 proves a
narrow detachment behavior, but a complete nested/component unpack compiler is
still required. Unpack never modifies the Asset.

### Apply back

Apply-back is absent from the approved generic prefab lifecycle and must not be
simulated by editing the Asset store from a Scene UI. It requires a cross-domain
preview that:

1. fences Scene, Prefab Asset and all nested dependency revisions;
2. classifies each Scene override as applicable to Base, applicable to a selected
   variant, instance-only, stale, type-incompatible or ambiguous;
3. shows all other Scene/Game users that would change;
4. lets the creator select exact patch rows and destination layer;
5. prepares the Asset candidate and the originating Scene override removals;
6. atomically publishes Asset before Scene with rollback and one compound receipt.

No automatic apply-back occurs. Nested child changes default to the child Asset
only when the selected path and destination are explicit; otherwise they remain
instance overrides. Approval of a capability never retries an old apply-back
request: it must be re-previewed against current revisions.

### Variants

The current World propagation function replaces an Asset ID and stores a normalized
variant name. That is useful instance retargeting, not a complete variant model.
A proper variant is stable-ID sparse Asset-owned data. Variant inheritance should
initially be one level over Base; variant-to-variant inheritance adds graph/cycle
complexity without a demonstrated creator requirement. Promoting a Scene patch to
a variant uses the apply-back transaction above.

## Reimport and source merge

Reimport preserves Asset ID and all surviving stable local/subresource IDs. It is a
three-way merge among prior imported generation, current authored overrides and new
source candidate. Matching order is embedded stable Axiom ID, exact governed source
identity, then an explicit creator mapping. Name-only or topology-position matching
may be suggested but never auto-applied.

The review classifies unchanged, modified, added, removed, remapped, ambiguous and
blocked records. It lists affected nested placements, variants, Scene instance
patches, Rig/Bone links, Physics shapes and standalone products. Removed identities
remain tombstoned through the review so stale references produce repairable Problems
rather than silently binding to a new object. Apply fences source hash, current
Asset revision, dependency revisions and mapping digest, and keeps the prior
validated generation live until the new generation validates and publishes.

Blender may provide prefab hierarchy and collision candidates through the governed
bridge, but Pull Changes enters this same review. Without Blender, creators retain
GLB import/replacement, primitive collision, supported convex generation, collider
mapping, prefab composition and component editing. Axiom must not claim fallback
sculpting, weight painting or arbitrary mesh editing.

## Play isolation

Play compiles exact immutable Asset/Scene/Game/Data snapshots into an independent
runtime fork. Physics worlds, bodies, joint state, contacts, prefab expansion,
spawned entities and caches belong only to that fork. Stop destroys them. Pause
retains them without changing authoring. Reset recompiles from the same fork source.

Runtime changes are not authoring changes. A review may offer a bounded allowlist of
portable fields (for example an explicitly exposed scalar or placement transform),
identified by stable authored IDs. It compares against the current authoring
snapshot, prepares a candidate and requires explicit selection/apply. Contacts,
velocities, sleep state, solver impulses, spawned runtime-only entities, dense
handles and generated IDs are never candidates for apply.

## Standalone and packaging

The standalone compiler resolves only approved, validated, rights-cleared products
from exact four-domain snapshots. For Physics and prefabs its game IR/package must
include:

- exact Asset IDs/revisions/hashes and dependency topology;
- canonical authoring subset or immutable target cook product needed at runtime;
- prefab Base/variant data, exposed defaults and Scene patches;
- stable-to-dense mapping needed for diagnostics, without editor stores;
- Game physics policy and Data tuning actually referenced by the build;
- all render/audio/animation/material dependencies needed by expanded prefabs;
- product/capability version locks, platform fallback decision and byte budgets.

Dependency order is deterministic and consumers follow dependencies. Packaging
rejects missing, stale, unsupported, cyclic, rights-blocked or over-budget inputs;
it does not ship a partial prefab or silently omit collision. The generated game
must not import editor/workspace modules, read `.axiom2` at runtime, depend on host
paths/network/Blender or call the raw editor UI. Physics/prefab materialization is
performed from packaged IR by runtime-only approved capabilities. Teardown releases
all owners in reverse dependency order.

## Smallest capability gaps

The work should be requested in this order after governed catalog recovery. Each
item requires discover/research/contract/experiment/verify/validate/adopt and cannot
be used by a game before independent approval.

1. **Physics authoring document/session.** Stable subresource IDs, revision-fenced
   query/preview/apply receipts and exact `AXPHYS1` subset compiler. This removes raw
   JSON/UI authority without changing the runtime.
2. **Physics runtime materializer.** Compose validated Asset + Scene instances +
   Game policy + Data tuning into existing AX-PHY owners, with exact ownership,
   rollback, stable-ID mapping and teardown.
3. **Physics cook product contract.** Immutable recipe/provenance manifest and
   primitive/convex first; mesh/heightfield only when source authority is exact.
4. **Prefab authoring document/session.** Complete components, stable component/
   placement/property/variant IDs, canonical persistence and revision receipts.
5. **Prefab dependency compiler.** Exact Asset graph snapshot to approved nested
   plan, structured stable path map, cycle/budget diagnostics and teardown.
6. **General Scene prefab instance patch compiler.** Resolve Base + variant +
   instance patches into ordinary Scene candidates while preserving stable mapping.
7. **Cross-domain prefab apply-back transaction.** Read-only classification,
   explicit row selection, Asset-before-Scene publication, rollback and receipt.
8. **General prefab runtime/standalone materializer.** Static first only if it
   passes real renderer, image/material, context-recovery and packaging gates;
   animated/skinned support stays separately gated.

These are the smallest gaps because existing approved functions already provide
canonical subset storage, low-level Physics, deterministic prefab topology/nesting,
Project commits, Scene placement, dependency discovery, Play isolation patterns and
standalone boot. Building another engine or allowing UI-local mutation would bypass
those validated authorities.

## Required verification corpus

Before any new capability is adopted, tests must cover:

- canonical round trip, independent ownership, foreign/closed owner rejection,
  accessor/proxy/array-hole hostility and mutation during asynchronous adapters;
- stable IDs across rename/reorder/reparent/reimport, exact duplicate/stale/missing
  rejection and no name-based repair;
- candidate failure and cancellation leaving prior observable state unchanged;
- preview/apply revision drift, replay, cross-session and cross-project rejection;
- Physics ordinal compilation and stable-ID mapping equivalence to `AXPHYS1`;
- nested cycles, missing attachments, dependency mutation, depth 64/65, local
  10,000 and expanded 100,000/100,001 boundaries;
- Base/variant/instance resolution, override revert, unpack, apply-back rollback
  and other-user impact;
- reimport identity preservation, ambiguous mapping and tombstoned references;
- isolated preview and Play Stop/Pause/Reset, with zero runtime state leakage;
- standalone offline boot, deterministic package hashes, exact dependency closure,
  capability locks, missing-product failure and editor-import prohibition;
- representative editor and compiler P50/P95/P99 budgets, maximum-byte ledgers,
  hot-path allocation checks and constrained-device coverage.

## Conclusion

The approved codebase already contains the difficult low-level building blocks,
but it does not yet contain complete Physics or Prefab Asset editors. The correct
rewrite seam is two stable-ID authoring documents with shared agent/UI transaction
sessions, followed by narrow compilers into the approved runtime and persistence
foundations. Until those gaps complete the approval lifecycle, Axiom should expose
the existing subset honestly, keep richer controls disabled with a reason, and keep
candidate work isolated from games and production.
