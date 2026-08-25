# R4 Physics and Prefab Asset editor UX design

Status: recovery-safe product research only; not an approval, implementation, capability request, or production contract  
Role: senior game-editor UX/UI design review  
Date: 2026-08-24

## Outcome

Axiom should present Physics and Prefab as two first-class Asset editors with a
shared interaction grammar, while keeping their authorities unmistakably
different:

- **Physics Asset** authors reusable collision shapes, mass properties, physical
  material defaults, reusable constraints, and optional ragdoll mappings. It does
  not own placed bodies, global simulation policy, or damage values.
- **Prefab Asset** authors a reusable entity hierarchy and exposed parameters. It
  does not own Scene instances or their sparse overrides. Applying an instance
  change back to the Asset is a distinct, high-impact transaction, never an
  ordinary Inspector save.

Both editors use the same durable interaction sequence:

```text
Asset Library -> inspect source -> edit authored layer -> validate -> isolated preview
              -> review dependencies/usages -> use in Scene -> Play/Build verification
```

The editors should feel like direct visual tools, not serialized-document forms.
Raw AXPHYS1/prefab records, artifact hashes, runtime handles, approval evidence,
and diagnostic internals belong under Advanced or Diagnostics.

This design composes the current approved foundations where they exist. It does
not claim the umbrella editors complete and does not authorize new production
imports while catalog recovery is unresolved.

## Shared Asset-editor frame

Both editors use a stable five-region frame:

```text
Sticky Asset header and task toolbar
Source hierarchy | Main viewport | Task Inspector
                 | Optional timeline/test controls
Bottom drawer: Problems | Dependencies | Used By | Reimport | Source | Diagnostics
```

The left and right panes may collapse independently. The viewport remains useful
at narrow widths; the Inspector moves below it instead of becoming an unusably
thin column. Pane sizes, expanded sections, camera framing, and selected preview
mode are disposable preferences, not Asset truth.

### Sticky header and identity

The header never scrolls away and always includes:

```text
Wooden Crate Collision                     Valid with Warnings
Physics Asset · Project/Props               Modified
Asset ID  018f...a21c  [Copy Asset ID] [Find Usages]
Source    crate.glb · mesh Crate_LOD0       [Review Source]
[Save] [Undo] [Redo] [Validate] [Test] [Use in Scene] [...]
```

Prefab uses the same header, substituting Prefab Asset and its source summary.
The full Asset ID is visible without opening Advanced. A short ID may appear in
breadcrumbs and tabs, but Copy always copies the full canonical ID and announces
“Copied Asset ID”. Rename, folder move, compatible reimport, source replacement,
and prefab variant creation preserve the base Asset ID unless the creator chooses
**Duplicate as New Asset**, which previews and announces a new ID.

Every selectable durable sub-resource also exposes its own stable ID and Copy
action. Names, hierarchy paths, list positions, node order, and runtime handles are
never identity.

### Shared state language

Three independent badges avoid conflating unrelated state:

- **Authored:** Saved / Modified / Saving / Save failed.
- **Source:** Current / Source changed / Source missing / Reimport candidate.
- **Validation:** Valid / Valid with Warnings / Invalid / Pending / Not validated.

Preview state is disposable and never causes a false unsaved-changes warning.
Closing with authored edits offers Save, Discard, and Cancel. A source candidate
does not replace the published generation merely because the editor closes.

### Layer visibility

A layer switch appears near the viewport:

- **Source**: immutable imported facts;
- **Authored**: Axiom-owned overrides and reusable definitions;
- **Effective**: the validated composition that Play/Build would consume;
- **Runtime Debug**: read-only and available only while borrowing a live isolated
  preview.

Source values are never styled as editable. Effective values show provenance on
focus: “Authored here”, “Inherited from source”, “Inherited from nested Prefab”,
or “Runtime quality fallback”. Runtime Debug cannot be saved.

## Physics Asset editor

### Physics identity model

| Identity | Durable owner | Editor behavior |
|---|---|---|
| Physics Asset ID | Asset catalog | Header, picker, Problems, Used By, Copy ID |
| Shape ID | Physics Asset | Hierarchy/viewport/Inspector; stable through rename and compatible regeneration |
| Physical Material ID | Asset | Material field and library picker; Copy ID and usages |
| Constraint ID | Physics Asset | Constraint list and viewport gizmo; never array index |
| Ragdoll Link ID | Physics Asset | Mapping row; binds stable Rig Bone IDs to stable Shape/Constraint IDs |
| Scene Collider/Body/Joint component ID | Scene | Visible only in usage, placement, or active-Scene preview |
| Game Physics Policy ID | Game | Linked read-only; Open Game Physics Settings |
| Data Record ID | Data | Linked surface/damage/tuning row; Open Data and Copy ID |
| Runtime body/shape handle | Internal runtime | Diagnostics only; never copyable as authoring identity or persisted |

Compatible regeneration preserves Shape IDs by governed correspondence. Ambiguous
or removed shapes require review. It must never guess identity from a shape name,
mesh index, or current tree position.

### Physics layout

The left pane has tabs **Shapes**, **Constraints**, and **Ragdoll**.

The Shapes tree groups Source Meshes, Authored Shapes, and Generated Candidates.
Each row shows type, short Shape ID, enabled state, validation, and usage count.
Search matches name or full/partial ID. Multi-select supports shared material,
layer suggestion, visualization, validation, and explicit deletion review.

The viewport offers orbit/pan/frame, orthographic views, wireframe, source mesh,
collision overlay, center of mass, inertia axes, contact normals, bounds, and
constraint gizmos. Color is reinforced with patterns and labels:

- green hatched: simple/convex collision;
- amber dotted: costly or approximate;
- red cross-hatched: invalid/self-intersecting/unsupported;
- blue outline: selected authored shape;
- grey wire: visual source only.

Selection synchronizes tree, viewport, Inspector, Problems, and usages. A
**Collision Only** toggle removes visual noise. **Compare Source / Effective** uses
a split or onion-skin view; it never mutates data.

The Inspector is organized by creator task rather than storage schema:

1. Shape
2. Physical Material
3. Body Defaults
4. Constraints or Ragdoll (when applicable)
5. Generation and Source
6. Performance and Compatibility
7. Advanced

### Collider creation and editing

**Add Shape** opens a compact choice with honest capability labels:

- Box, sphere, capsule, cylinder: exact editable primitives;
- Convex hull: generated candidate with source and budget review;
- Compound: reusable group of stable Shape IDs;
- Triangle mesh: static-only unless a validated runtime explicitly supports more;
- Existing collision mesh: references an imported sub-resource;
- Generate in Blender: bridge task, not an Axiom-generated result.

Primitive editing supports numeric fields plus viewport handles for local position,
rotation, and dimensions. Every drag has a keyboard/numeric equivalent, snapping,
reset, and cancel. Values preview continuously but commit as one validated undo
entry on release or confirmation. Escape restores the pre-edit value.

Convex generation is review-first. The panel exposes source mesh/submesh, accuracy
or hull budget, simplification policy, maximum parts/vertices, and deterministic
recipe. **Preview Candidate** shows before/after coverage, gaps, part count, memory,
and estimated runtime cost. **Adopt Candidate** is unavailable until validation
passes and explicitly states which existing stable Shape IDs are preserved,
replaced, added, or removed. A failed or cancelled generation leaves the published
effective collision unchanged.

Triangle-mesh selection states its compatibility in plain language, such as
“Static Scene colliders only; dynamic body placement will be blocked.” Axiom must
not silently convert it to a hull during Play or Build.

Compound editing shows parent/child membership but no hidden transform inheritance.
Cycles, duplicate membership, incompatible material policy, or over-budget nesting
block validation. Removing a referenced child opens a consequence review.

### Physical materials and mass properties

The Physical Material section uses a typed Asset picker showing name, full/short
ID, friction, restitution, density/default mass policy, validation, and usages.
**Open Material** preserves editor context. **Create Physical Material** creates a
separate reusable Asset through the standard reviewed command; it does not embed a
nameless mutable record.

The effective-value table shows Static Friction, Dynamic Friction, Restitution,
Combine Policy, Density, and optional surface category. Each value states whether
it comes from the reusable material, Physics Asset override, permitted Scene
instance override, or Game policy. Damage, footsteps, and surface-response values
belong in linked Data rows; the editor shows their IDs and links but does not copy
their values into the Physics Asset.

Mass mode is explicit: **Static**, **Kinematic default**, **Mass**, or **Density
derived**, subject to runtime support. Center of mass and inertia offer Auto and
Authored modes with source/effective comparison. Auto results are derived preview
until adopted by an approved command. Non-finite, negative, singular, or implausible
values explain their gameplay effect rather than reporting a raw validator code.

### Constraint and ragdoll editing

Constraints appear as a stable-ID list and as viewport gizmos. Add Constraint asks
for type, two stable Shape IDs (or an explicitly documented root/world endpoint),
anchors, axes, limits, motor/spring settings, and break policy. Limits provide
numeric inputs, arc/linear gizmos, reset, and a keyboard-operable preset menu.
Unsupported motors or break behavior remain visibly disabled with a reason; Axiom
does not simulate a decorative approximation and call it supported.

The Ragdoll tab provides a searchable Rig hierarchy beside Shape and Constraint
mapping columns. Rows show stable Bone ID, mapped Shape ID, parent Constraint ID,
coverage, and validation. Mapping by name is only a suggested review; acceptance
stores stable IDs. The viewport can isolate a bone, mirror the camera, display
joint limits, and compare reference pose with effective collision. Creating or
editing the actual Rig, weights, or bones links to the Rig editor or Blender.

### Isolated test world

**Test** opens a disposable, deterministic test world inside the editor. It is not
the active Scene and cannot become authored truth. Modes are:

- Drop and settle;
- Ramp and friction;
- Restitution comparison;
- Stack stability;
- Constraint range/motor test;
- Ragdoll pose/drop;
- Custom fixture from an approved preset.

The toolbar provides Start, Pause, Step, Reset with the same seed, speed, camera,
debug overlays, and fixture preset. A side panel shows fixed step, gravity, solver
profile, collision policy, and quality level, each labelled **Test World** or linked
to the selected Game Physics Policy. Changing a test-only control never changes the
Game. **Use Active Game Policy** borrows an immutable snapshot and displays its
Game Policy ID and revision.

Runtime results include stable Shape/Constraint IDs beside derived handles,
contacts, penetration, sleep state, constraint error, energy trend, memory, and
step cost. **Copy Diagnostic for Agent** uses privacy-safe stable IDs and bounded
metrics, not runtime owner addresses or private source paths.

Reset tears down every runtime owner and reconstructs from the same effective
Asset snapshot. Closing, switching Project, bridge loss, context loss, or failed
allocation also tears down completely. There is no **Apply Simulation**. If a
separately governed tool can capture an eligible authored value, it must open a
normal before/after review after the simulation stops.

### Physics placement and cross-domain links

**Use in Scene** requires an active Scene and one of these explicit targets:

- add a Collider/Physics component to a selected compatible Entity;
- assign the Asset to an existing compatible component;
- create a new Scene entity using an associated visible Model/Prefab;
- replace selected compatible Physics Asset references.

The review shows Scene ID/revision, Entity and component IDs, Physics Asset ID and
artifact generation, body mode, transform/source fit, permitted instance overrides,
Game policy compatibility, linked Data records, warnings, and exact change count.
One shared validated command serves UI and agents and returns one receipt. No active
Scene, locked target, stale revision, invalid Asset, dynamic triangle mesh, missing
Game collision layer, or incompatible Rig produces a specific disabled reason.

## Prefab Asset editor

### Prefab identity model

| Identity | Durable owner | Editor behavior |
|---|---|---|
| Prefab Asset ID | Asset catalog | Sticky header, Copy ID, usages, placement |
| Prefab Node ID/local occurrence key | Prefab Asset | Stable hierarchy identity; Copy Node ID; never current array index/path |
| Component ID | Prefab Asset | Stable within the template; Copy ID and targeted override review |
| Exposed Property ID | Prefab Asset | Stable parameter identity across rename |
| Variant ID | Prefab Asset family | Full ID in variant selector, diff, usage, and placement review |
| Nested Prefab Asset/Node ID | Referenced Asset plus occurrence | Both identities visible; nested source remains separately owned |
| Scene Entity/Prefab Instance ID | Scene | Usage and active-Scene preview only |
| Instance override row | Scene | Addressed by stable occurrence/property identity; not stored in the Prefab Asset |
| Game/Data reference IDs | Owning Game/Data domain | Linked, openable, and copyable; never deep-linked mutable state |

An instance receives durable Scene Entity/component identities through the governed
placement transaction. Reordering template children cannot change their identity.
Removed or ambiguous occurrence keys become explicit rebase conflicts; Axiom never
retargets instance overrides by current child index or display name.

### Prefab layout and hierarchy

The left pane contains:

- **Hierarchy**: root, children, nested Prefabs, components, slots, and hidden or
  editor-only markers;
- **Variants**: Base plus named variants and their inheritance/diff state;
- **Exposed Properties**: stable-ID list grouped for creator-facing use.

Hierarchy rows show icon, name, short Node ID, nested source badge, override count,
validation, lock/inheritance state, and usage count. Search matches names, IDs,
component kinds, tags, and referenced Assets. Breadcrumbs reveal nested boundaries:

```text
Vehicle Prefab > Wheel_FL (nested Wheel Prefab) > Mesh Renderer
```

The viewport renders the isolated Prefab with grid/environment presets, orbit/pan,
orthographic views, bounds, pivots, colliders, sockets, lights, audio/VFX ranges,
navigation contribution, and cost overlays. A Scene-context toggle may preview a
selected instance read-only, but editing remains explicitly **Edit Prefab Asset**
or **Edit Scene Instance**. The mode banner and breadcrumb must never rely on color
alone.

The Inspector starts with Transform, Components, References, Exposed Properties,
Variant/Override State, Validation, and Advanced. Component editors reuse the same
task-focused panels as Scene editing. Unsupported component kinds remain visible
with their stable IDs and raw diagnostic summary; they are never silently dropped.

### Hierarchy, components, and nesting

Add Child creates a node with a fresh stable Node ID and a clear undo receipt.
Reparenting previews the new hierarchy, affected transforms, nested boundaries,
references, and instance rebase impact. Drag is optional; Cut/Paste, Move to Parent,
Move Before/After, and a keyboard tree command palette provide parity. Cycles,
second parents, illegal nested ownership, locked source nodes, and reference escape
reject atomically.

Add Component uses a searchable capability list grouped by creator intent. Each
entry states Asset/Scene/Game/Data ownership and standalone support. Adding a
Physics component picks a Physics Asset ID; adding a visual/audio/VFX reference
uses typed Asset pickers. Gameplay state machines or global physics policy link to
Game rather than being embedded. Structured item/stat/localization/save values link
to Data. Each added component receives stable identity and appears immediately in
Problems and dependency review.

Nested Prefab insertion uses a typed Asset picker and records the nested Prefab
Asset ID plus a stable occurrence key. The tree can expand the borrowed nested
hierarchy read-only. **Open Nested Prefab** opens its owning Asset; **Create Local
Override** exposes only fields allowed by its contract. **Make Unique Copy** is a
separate duplication review with a new Asset ID and dependency replacement preview.
Cycles, excessive depth, missing generations, incompatible exposed properties, and
unsupported standalone components block validation.

### Exposed properties

Creators expose an allowed field through **Expose as Property**. The review shows
source Node/Component/Field IDs, proposed display label, stable Property ID, type,
default, constraints, grouping, and whether Scene instances may override it. Rename
changes presentation only. Changing type or removing a used property shows every
variant, nested Prefab, Scene instance, Game link, and Data link affected.

The property panel distinguishes:

- Base authored value;
- Variant value;
- Scene instance override (read-only when editing the Asset);
- Effective preview value.

Reset targets one layer only and labels it: **Revert Variant Value**, **Revert Scene
Override**, or **Restore Base Default**. A generic ambiguous Reset is prohibited.

### Variants

The variant selector always shows Base or the full selected Variant ID. **Create
Variant** records a named sparse difference over Base, not a copied hidden hierarchy.
The Variants pane groups changes by hierarchy, component, property, and dependency.
Each diff row supports Locate, Copy Node/Property ID, Revert, and Compare.

Variant inheritance is shallow and explicit by default. If future multi-level
inheritance is supported, the chain, winning layer, cycle policy, and maximum depth
must remain visible. A variant cannot conceal a broken base reference. Changing Base
previews which variant rows remain valid, become redundant, or conflict.

Placement asks for Base or one named Variant ID and records it durably. Variant names
may change without breaking Scene instances. Removed variants require an explicit
repair plan: replace with Base, choose another Variant ID, or cancel. There is no
silent fallback to Base.

### Scene instance overrides

When opened from a Scene instance, the Prefab editor enters a clearly labelled
**Instance Context**. The hierarchy overlays exact sparse overrides and inherited
changes. Filters show All, Overridden, Added/Removed by source update, Conflicts,
and Unchanged. Each override row states stable occurrence, component/property ID,
base/variant value, Scene value, and current effective value.

The safe instance actions are:

- **Revert selected override**: removes only the named sparse Scene row;
- **Revert all overrides**: separate full review with exact count;
- **Unpack Instance**: atomically removes the prefab-instance binding while
  preserving the current hierarchy, identities, components, transforms, and values
  as ordinary Scene data;
- **Apply Back to Prefab**: high-impact cross-domain review described below.

Unpack offers **Unpack Root Only** only if nested ownership remains valid, and
**Unpack Completely** only if all nested dependencies can be materialized safely.
The preview lists every retained Entity/component ID, removed binding, nested
Prefab relationship, reference, and resulting Scene revision. Locked, missing, or
stale targets reject all-or-none. Unpack never deletes the Prefab Asset.

### Apply Back to Prefab

Apply Back is not a button beside Save. It is a guided cross-domain transaction
because it can affect every instance, nested user, variant, Play projection, and
standalone build.

1. **Choose changes**: exact Scene override rows, grouped by stable target ID.
2. **Resolve target layer**: Base or one Variant ID. Nested-source changes either
   target the owning nested Prefab or remain local; they cannot leak across an Asset
   boundary implicitly.
3. **Impact review**: Dependencies, all Used By instances, affected variants,
   Game/Data links, removed/redundant overrides, validation, performance, and
   standalone compatibility.
4. **Conflict review**: current Asset and Scene revisions, source/reimport candidate,
   changed instance values, and any ambiguous correspondence.
5. **Preview result**: exact Prefab candidate plus exact resulting Scene repair. A
   moved value may make the originating override redundant, but deleting it is an
   explicit reviewed consequence.
6. **Apply atomically**: publish Asset before repaired Scene through the Project
   coordinator or publish nothing; return one durable receipt and undo plan.

The operation does not apply added arbitrary Scene entities/components unless an
approved conversion owns their stable identity and dependency closure. It never
modifies imported source bytes, auto-reimports, touches unrelated overrides, or
uses the visible instance as an implicit template authority. Revision or usage drift
invalidates the preview. Approval or capability adoption does not auto-retry it.

### Isolated Prefab preview

Preview modes are **Asset Alone**, **Variant**, **Nested Boundaries**, **Instance
Context**, **Active Scene Read-only**, and **Play Behavior** where supported. The
creator can select environment, lighting, camera, quality profile, animation state,
and deterministic seed without changing the Asset.

A Validation Matrix runs supported combinations of Base/variants, quality tiers,
and device capability fallbacks. Cost overlays show draw calls, triangles, textures,
audio/VFX/physics contributors, nested depth, entity/component counts, residency,
and worst variant. Counts link to stable IDs and Locate.

Play Behavior runs in an isolated fork with the same runtime projection intended
for standalone. Runtime transforms, spawned children, animation state, physics
state, and events never flow back automatically. Stop/context loss tears down all
owners. Unsupported behavior says exactly which Game capability or standalone
materializer is missing.

### Prefab placement

**Place in Active Scene** opens a preview with thumbnail, full Prefab Asset and
Variant IDs, validation, active Scene ID/revision, parent Entity ID, transform,
requested count, naming pattern, nested dependency closure, required Game/Data
links, estimated cost, and warnings. Placement creates Scene entities referencing
the stable Asset/Variant identity in one undoable validated transaction shared by
UI and agents.

Drag-and-drop uses the same preview. It may prefill transform/parent but never bypass
review authority. Missing Scene, stale Asset/Scene revision, invalid dependency,
unresolved variant, unsupported component, locked parent, exceeded budget, or
unavailable runtime fallback is a visible blocker with Locate/Open/Fix action.

## Dependencies, Used By, deletion, and reimport

### Dependencies and Used By

The bottom drawer answers two different questions:

- **Dependencies:** what this Asset requires to validate, preview, Play, and Build;
- **Used By:** what changing, replacing, or deleting it may affect.

Both support tree/table views, search, type/severity filters, stable full ID, Copy
ID, Open, Locate in hierarchy/Scene/Game/Data, validation, source generation, and
relationship reason. Physics dependencies include collision meshes, physical
materials, Rig/Bone mappings, and generated products. Prefab dependencies include
nested Prefabs, Models, Materials, Physics, Animation, Audio, VFX, and typed Data/
Game links. Used By includes variants, nested consumers, Scene components/instances,
Game rules, Data references, and build reachability.

Delete never silently cascades. Review offers Cancel, Replace References with a
compatible typed ID, remove explicitly named optional references, or Move to Trash
when governance permits. Every affected stable ID is listed. A partial repair is
not published.

### Reimport diff

Reimport retains the prior validated generation until an independently validated
candidate is explicitly published. The shared review has Summary, Source,
Hierarchy/Shapes, Components/Materials, Dependencies, Used By, Overrides/Variants,
Cost, and Problems tabs.

Physics rows compare stable Shape/Constraint/Ragdoll-Link ID, source binding, type,
transform, dimensions/hull facts, physical material, mass properties, convexity,
complexity, and generated-product provenance. Prefab rows compare Node/Component/
Property IDs, parent, transform, nested dependency, component fields, exposed
properties, and variant compatibility.

Every row has one outcome:

- preserved exactly;
- renamed with identity preserved;
- changed compatibly;
- added with a fresh stable ID;
- removed but unused;
- removed and referenced;
- ambiguous correspondence requiring explicit mapping;
- incompatible or unsupported;
- local override/variant remains compatible, needs review, or conflicts.

The creator can filter to Breaking, Used, Overrides, Cost, or Unmapped. Apply is
atomic for the reviewed candidate or does nothing; rollback restores the prior
generation. Reimport cannot reuse a removed ID, break a reference silently, publish
because a source file changed, or claim comparisons that no governed authority can
compute. Unavailable comparisons are labelled **Not available in this version**.

## Blender bridge and honest fallbacks

The Source drawer shows connection, supported Blender version, source digest,
units/axes, last successful sync, and outstanding source/Axiom edits.

Physics tasks are Open Source and Select Collision, Create/Edit Collision Mesh,
Generate Convex Parts, Set Origin/Scale, and Pull Changes into Review. Prefab tasks
are Open Source and Select Nodes, Assemble Visual Hierarchy, author sockets/markers
that the bridge contract supports, Export Selection, and Pull Changes into Review.
Blender receives expected stable IDs and source revision and returns a governed
receipt. Pull always enters the ordinary reimport review; Blender never publishes
or edits the `.axiom2` authority directly.

Without Blender, Axiom honestly supports:

- primitive and compound colliders;
- supported convex candidate generation and existing collision-mesh selection;
- physical-material, mass/default, constraint, ragdoll-map, and metadata editing;
- GLB/glTF source replacement through staged reimport;
- prefab hierarchy/components/exposed properties/variants using supported Axiom
  components and existing Assets;
- isolated previews, typed Scene placement, validation, and handoff packages.

It does **not** claim sculpting, mesh vertex editing, decomposition quality equal to
specialist DCC tooling, rig/weight authoring, arbitrary Blender constraint baking,
full visual-scene conversion, or unsupported component authoring. Those actions say
**Requires Blender or another compatible DCC** and provide source requirements or
a handoff path. Where a runtime materializer is absent, authoring may remain saved
but Play/Build clearly blocks or uses an explicitly documented approved fallback;
the viewport preview cannot masquerade as shipping support.

## Problems, accessibility, and quality of life

Every Problem includes severity, stable Asset and sub-resource ID, why it matters,
runtime/performance/usage impact, Locate, Copy ID, relevant setting, documentation,
and Copy Diagnostic for Agent. Automatic Fix appears only when an approved command
owns the exact repair and still opens a review. A suggestion, Blender task, or
reimport action is not styled as an automatic fix.

Required interaction behavior:

- Keyboard order is header, hierarchy, viewport tools, Inspector, test/preview
  controls, then drawer; skip links jump to hierarchy, viewport, Inspector, and
  Problems.
- Trees expose role, expanded state, depth, stable ID, nested/source boundary,
  override state, selection, and Problem count to assistive technology.
- Viewport-only gizmos have labelled numeric controls and commands. Constraint arcs,
  collision shapes, prefab sockets, and overrides have parallel searchable lists.
- Drag/drop, reparenting, curve/limit adjustment, placement, and layer assignment
  all have keyboard alternatives.
- Full IDs remain readable and copyable at 200% zoom and narrow widths. Ellipsis is
  never the only access to identity.
- Warnings, layer provenance, selection, nested boundaries, collision validity, and
  override state use text/icon/pattern as well as color.
- Reduced-motion mode removes decorative transitions and defaults simulations/
  animations to paused without hiding their controls.
- RTL mirrors navigation and Inspector arrangement; canonical axes, transforms,
  constraint directions, and stable IDs retain documented semantics.
- Destructive reviews move focus to their heading, announce affected counts, keep
  Cancel first, require explicit target selection, and restore focus on dismissal.
- Long trees, usages, shape lists, and instance diffs are virtualized without losing
  screen-reader position, selected identity, or keyboard search.

Quality-of-life features include synchronized selection, breadcrumbs, Back to
Scene/Asset Library, recent IDs, pin/solo/hide, isolate dependency, compare layers,
saved viewport framing, multi-select compatible edits, presets with visible values,
command search, contextual docs, editable numeric expressions, unit conversion,
copy/paste reviewed settings, and deterministic Reset Preview.

## Shared UI/agent command rule

Every authored mutation follows the same non-DOM boundary for UI and agents:

```text
query immutable authority
-> prepare exact revision-fenced preview
-> show effects, blockers, fallbacks, and stable targets
-> explicit apply using preview identity
-> durable receipt or unchanged failure
```

An editor may hold disposable selection and camera state, but never private mutable
authoring truth. Preview IDs bind Project/domain revisions, exact Asset generation,
selection and change digest, dependency closure, and target stable IDs. Drift,
substitution, replay, close, or Project switch rejects unchanged. A thrown or
uncertain commit is reconciled through durable outcome evidence; it is not blindly
retried. Undo is another validated transaction using the original receipt/inverse
authority, not arbitrary state rewinding.

## Required future acceptance evidence

The design is complete only after lawful implementation proves at minimum:

1. all Asset, Shape, Constraint, Link, Node, Component, Property, Variant, and Scene
   instance IDs round-trip through Save/Open, rename, compatible reimport, placement,
   Play, and standalone Build;
2. identical UI/agent previews, blockers, commits, reconciliation, receipts, and undo
   for every authored mutation;
3. source/authored/effective/runtime layers cannot be confused or persisted across
   boundaries, including crash, close, context loss, and Project switch;
4. Physics test worlds are deterministic, isolated, leak-free, and materially agree
   with standalone for supported policies;
5. Prefab nesting, variants, sparse Scene overrides, rebase conflicts, unpack, and
   Apply Back preserve identities and publish atomically across Asset and Scene;
6. reimport preserves the prior generation on every validation, mapping, cancellation,
   bridge, allocation, publication, and rollback failure point;
7. keyboard-only and assistive-technology completion of collider/constraint editing,
   test-world operation, hierarchy/component/nesting, variants, overrides, unpack,
   Apply Back, reimport, and Scene placement at 100% and 200% zoom;
8. large-Asset virtualization, selection, viewport, preview/test step, validation,
   dependency analysis, and diff performance meet measured P50/P95/P99 and memory
   budgets on representative low/ordinary/high capability devices;
9. honest Blender and no-Blender paths preserve stable IDs and do not overstate
   authoring or runtime support;
10. a reproducible standalone project runs without editor stores, DOM, source paths,
    approval tooling, runtime handles, or private preview state.

Until that evidence exists, the current approved component capabilities and
specifications remain authoritative, and these editor umbrellas remain partial.

## Repository evidence consulted

- `Documentation/ASSET_WORKSPACE_SPECIFICATION.md`
- `Documentation/DOMAIN_OWNERSHIP_MATRIX.md`
- `Documentation/CREATING_A_GAME_WITH_AXIOM.md`
- `Documentation/PHYSICS_ASSET_SPECIFICATIONS.md`
- `Documentation/PREFAB_AUTHORING_SPECIFICATIONS.md`
- `Documentation/PREFAB_LIFECYCLE_SPECIFICATIONS.md`
- `Documentation/TYPED_ASSET_PLACEMENT_SPECIFICATION.md`
- `Research/PHYSICS_AUTHORING_RUNTIME_COMPOSITION_GAP_2026-08-24.md`
- `Research/PREFAB_OVERRIDE_PERSISTENCE_RESEARCH.md`
- `Research/PREFAB_CHILD_ID_ALLOCATION_RESEARCH.md`
- `Research/R4_RIG_AND_ANIMATION_EDITOR_UX_DESIGN_2026-08-24.md`
