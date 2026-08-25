# R4 Model Asset editor UX design

Status: recovery-safe product research only; not an approval, implementation, or production contract  
Role: senior game-editor UX/UI design review  
Date: 2026-08-24

## Outcome

Axiom should make a Model Asset understandable before it makes it editable. The editor
is a task-focused inspection, override, validation, reimport, and placement surface over
one stable Asset identity. It is not a miniature Blender, a raw glTF browser, or a hidden
second Scene editor.

The creator's shortest successful journey is:

```text
Asset Library -> inspect model -> resolve materials/collision/budgets -> validate
              -> Place in Scene -> Play -> Build
```

For source changes the journey is:

```text
Open/Edit in Blender or another DCC -> Pull/Replace Source -> reviewed diff
-> validate candidate -> explicit publish -> previous generation retained for rollback
```

The existing approved GLB parsing, validation, material/image, node, animation, skin,
LOD, import, dependency, and source-owning capabilities should be composed rather than
replaced. This design does not imply that morph editing, arbitrary mesh surgery,
skin-aware LOD generation, collision cooking, or Blender publication already exists.

## Ownership and identity

Names, glTF array positions, hierarchy paths, draw order, and runtime handles are not
identity. Every durable address is a typed stable ID.

| Identity | Owner | Required UI behavior |
|---|---|---|
| Model Asset ID | Asset catalog | Full value in sticky header and Metadata; **Copy Asset ID**, search, Find Usages |
| Source Node ID | Model Asset | Stable when reviewed correspondence proves the same node; visible in hierarchy and Inspector; **Copy Node ID** |
| Mesh ID | Model Asset | Stable logical mesh identity; visible in mesh list, overlays, diff, and diagnostics |
| Primitive ID | Model Asset | Stable draw/submesh identity, never a glTF primitive ordinal; visible beside topology/material facts |
| Material Slot ID | Model Asset | Stable slot address independent of assigned Material Asset; visible and copyable |
| Skin Binding ID | Model Asset | Stable binding between a mesh occurrence and Rig/Skin authority; visible in Skins mode |
| Morph Target ID | Model Asset | Stable target identity independent of target order and display name |
| LOD Level ID | Model Asset | Stable authored level identity; level number is presentation/policy, not identity |
| Collision Binding ID | Model Asset | Stable link to a Physics Asset or generated collision product; not a solver handle |
| Derived Product ID | Asset | Immutable generation tied to exact source/recipe/dependency hashes; visible under Derived |
| Scene Entity ID | Scene | Created or referenced only through placement; shown in Used By and Scene-context preview |

Rename, folder move, compatible reimport, recipe change, material reassignment, and LOD
policy edits preserve the Model Asset ID. Duplicate as New Asset creates and announces a
new ID. Reimport preserves sub-resource IDs only when deterministic evidence establishes
correspondence; ambiguity blocks publication and asks the creator to map old to new.
Removed IDs are tombstoned for that Asset lineage and are never silently reused.

Asset owns source bytes, import recipe, stable source correspondence, reusable material
slots, mesh/primitive metadata, skins, morph metadata, LOD definitions, collision links,
and derived products. Scene owns placed entities, transforms, visibility, per-instance
allowed overrides, and spatial collision instances. Game owns behavior, quality ceilings,
physics policy, and player rules. Data may own typed tuning values. Disposable viewport,
selection, animation time, camera, solo/hide, GPU handles, and runtime LOD state are never
portable authored truth.

## Entry and persistent identity header

Model cards show thumbnail, name, Model type, validation, short Asset ID, source status,
triangle count, material count, LOD/collision/skin badges, and budget status. List view adds
full searchable ID, source filename, node/mesh/primitive counts, vertices, triangles,
materials, skins, morphs, LODs, bounds, derived size, used-by count, and reimport state.

Opening a Model retains Asset Library location, query, filters, scroll, and selection. A
sticky header remains visible at every scroll position and narrow layout:

```text
[Back to Assets] Hero Character       Model Asset · Valid with warnings
Asset ID 8f32...a91c [Copy]  Source hero.glb  [Place in Scene] [Used By] [...]
Generation 12 · 84k triangles · 4 materials · 3 LODs · Skinned
```

Hover/focus reveals the full ID, but hover is never the only path. The menu contains Copy
Full Asset ID, Find Usages, Dependencies, Validate, Review Reimport, Duplicate as New,
Export/Handoff, and governed delete actions. Status distinguishes unsaved Axiom edits,
source modified externally, candidate awaiting review, validation stale, and derived work
pending; these must not collapse into a generic `Modified` badge.

## Editor frame and modes

```text
Identity header and mode toolbar
+----------------------+--------------------------------+----------------------+
| Hierarchy / Meshes   | 3D preview                     | Inspector            |
| search + filters     | tools, camera, overlays        | selected task        |
+----------------------+--------------------------------+----------------------+
| Drawer: Problems | Source & Derived | Dependencies | Used By | Reimport     |
+------------------------------------------------------------------------------+
```

Primary modes are **Model**, **Materials**, **Skin & Morphs**, **LODs**, **Collision**,
and **Reimport**. Mode changes reorganize panes without changing selection. Pane presets
are Inspect, Materials, Optimize, Collision, and Review Reimport. Resizing and presets are
per-user preferences, never Project truth.

Global actions include Frame Selection, Frame All, isolate/solo/hide, orthographic views,
reset preview, environment/lighting preset, animation pose/clip preview when compatible,
quality profile, Validate, and Place in Scene. Every authored action has Undo/Redo text
naming the affected stable IDs and receipt. Camera and overlay changes do not pollute
authored history.

## Hierarchy and sub-resource navigator

The left pane has synchronized tabs:

- **Nodes**: source hierarchy, transform, mesh/skin attachment, visibility, problems;
- **Meshes**: meshes, primitives/submeshes, topology, assigned slot, morph count, cost;
- **Materials**: stable slots and assigned Material Asset IDs;
- **Skins & Morphs**: bindings, referenced Rig/Skin, joints, targets, weight problems;
- **LODs**: level identity, source/derived mesh, thresholds, readiness, cost;
- **Collision**: bindings, Physics Asset/product, role, bounds, validation.

Rows show type icon, name, short stable ID, source/override/derived badge, validation,
visibility, and problem count. Search accepts names, full/partial IDs, source names,
material IDs, topology, skin/rig, morph, LOD, collision, and problem text. Filters include
Rendered, Hidden, Skinned, Morphing, Missing Material, Over Budget, Has Collision,
Source-owned, Overridden, Derived, and Problems.

Selection is synchronized among navigator, viewport, Inspector, Problems, dependencies,
and reimport rows. Multi-select supports only compatible reviewed operations. Context
actions include Copy ID, Frame, Isolate, Reveal Parent, Locate Material, Find Usages,
Compare Source/Effective, and Open Owning Asset. Source-owned hierarchy reparenting or
mesh deletion says **Edit source in Blender or another compatible DCC** rather than
pretending a local tree gesture can rewrite source geometry.

Large models require virtualized rows with preserved stable selection, keyboard typeahead,
assistive-technology position/count, and no eager expansion of the full hierarchy.

## 3D preview

The preview uses the same supported runtime projection and material/quality fallbacks as
standalone where practical. Editor-only overlays are clearly labeled and cannot conceal a
shipping blocker.

### Navigation and selection

Orbit, pan, dolly, frame, perspective, front/back/left/right/top/bottom, focus selection,
camera speed, and saved viewpoints are available. Click selects the smallest visible
selectable identity according to the active mode; cycling handles overlaps. A breadcrumb
shows `Node > Mesh > Primitive > Material Slot`. Box selection, hierarchy selection, and
keyboard next/previous provide alternatives to precise clicking.

### Visual modes and overlays

- Lit, Unlit, Base Color, Normal, Metallic, Roughness, Emissive, UV checker, and alpha;
- wireframe, backfaces, face orientation, vertex normals, tangent direction, seams when
  governed data exists, pivots/origins, axes, node labels, and full/short IDs;
- local/world bounds, primitive bounds, animated/skinned bounds, collision, skeleton,
  morph delta, LOD color, texel-density and overdraw/cost overlays where supported;
- selected-only, x-ray selection, isolate, ghost other nodes, and compare split view;
- deterministic neutral studio, outdoor, dark, checker, and user Project environment
  presets, with exposure and tone mapping reported rather than hidden.

Overlays always have a parallel list or numeric report. Wireframe, normals, collision,
selection, and warnings use labels/patterns as well as color. Preview failures state
whether the issue is source, validation, material dependency, derived product, GPU/runtime
support, or device capability and provide Locate/Open/Use Fallback actions.

## Inspector structure

The Inspector begins with **Identity**, always displaying the full selected Asset and
sub-resource IDs with separate Copy buttons, source correspondence, owning layer, and
effective generation. It then adapts to selection.

### Model and node

Sections are Summary, Transform & Axes, Hierarchy, Bounds, Visibility defaults, Source,
Dependencies, Validation, and Advanced Diagnostics. Imported node transforms are read-only
unless a governed Axiom override explicitly owns them. The UI shows Source, Axiom Override,
and Effective values side by side; Reset names the exact layer it removes.

Units, up/forward axes, handedness, scale factor, origin, and transform baking are import
recipe decisions with whole-Asset impact review. A preview shows dimensions and affected
physics, animation, Scene usages, LOD products, and bounds. `Apply Transform` never silently
rewrites source vertices.

### Meshes and primitives

Mesh Summary shows topology mode, vertex/index counts, triangles, attribute presence and
format, UV/color sets, skin influences, morph targets, bounds, material slots, and estimated
CPU/GPU/storage cost. Primitive Inspector shows stable Primitive ID, source primitive,
material slot, draw topology, culling, supported attributes, degenerates, seams, tangent/
normal state, and derived LOD membership.

The editor may offer approved repairs or generation—normal/tangent generation, index
optimization, weld/simplify, supported quantization/compression—only when a validated
capability owns exact input/output and a preview reports visual, topology, identity, memory,
and standalone consequences. Unsupported vertex, UV, topology, sculpt, boolean, unwrap,
or arbitrary mesh editing is labeled as a DCC task.

### Axiom primitives and blockout

Create Primitive offers supported Box, Plane, Sphere, Capsule, Cylinder, and other governed
shapes as new Model Assets with new Asset IDs, dimensions, subdivisions, pivot, normals,
UV policy, default Material slot, and estimated cost. It does not insert an anonymous mesh
inside a Scene or masquerade as editing an imported mesh. Parameter edits remain procedural
authoring truth and deterministically regenerate derived geometry. **Convert to Imported/
Editable Mesh** is unavailable unless a governed conversion and source ownership contract
exists; otherwise Export Handoff is offered.

## Material assignments

Materials mode presents viewport picking plus a table:

```text
Slot ID | Slot name | Used by primitives | Material Asset ID | State | Cost
```

Each stable slot can reference one typed Material Asset ID. The picker shows thumbnail,
name, type, short ID, validation, compatibility, and runtime support. Assign, clear, replace,
and bulk replace use an exact revision-fenced preview listing affected Primitive IDs, Scene
usages, shader/texture residency, alpha/shadow changes, and budget impact. Dragging a
Material onto a visible primitive invokes the same command.

Imported material definitions, Axiom Material Assets, slot assignments, and per-Scene
allowed overrides are distinct layers. **Promote Imported Material to Material Asset** is a
reviewed creation/link operation with a new Material Asset ID; it never silently duplicates
textures or changes other slots. Missing assignments use an explicit documented fallback
material and remain Problems, not invisible renderer defaults.

## Skins and morph targets

Skins mode shows each stable binding, referenced Rig/Skin identity, skeleton root, joint
count, weighted meshes, influence distribution, inverse-bind status, and compatibility.
Viewport overlays include skeleton, influence heatmap, unweighted vertices, overweight/
invalid influences, bind/rest pose, and animated bounds. **Open Rig** transfers context to
the owning Rig Asset editor.

Morph Targets mode lists stable Morph Target ID, source name, affected primitives,
position/normal/tangent delta availability, sparse/dense facts, bounds expansion, and
current disposable preview weight. Sliders scrub preview only. Authored default weights or
name overrides require a reviewed command; keyframing and sculpting morph deltas do not
exist in this editor unless separately governed. Multi-target presets are disposable unless
explicitly saved through a supported reusable authority.

Problems cover invalid weights, joint range/cardinality, non-normalized influences, missing
or incompatible Rig, invalid inverse binds, unsupported joint/profile limits, morph count/
attribute mismatch, non-finite deltas, extreme bounds, missing normals/tangents, unsupported
runtime morph path, and skin/morph-incompatible LODs. A static fallback is never presented as
equivalent deformation; Play/Build reports the exact supported fallback or blocks.

## LOD workflow

LOD mode shows one card/row per stable LOD Level ID with source or derived provenance,
mesh/primitive mapping, triangles/vertices/draws, screen-size or distance policy, hysteresis,
material/skin/morph compatibility, bounds, memory, validation, and build readiness.

The viewport offers Fixed LOD, Auto, Side-by-side, Flicker Compare, and Difference overlay.
The toolbar reports current camera distance, projected coverage, selected LOD, transition
reason, and fallback. A scrub control can simulate distance without persisting runtime state.

Creators may:

- assign externally authored LOD meshes through stable IDs and reviewed correspondence;
- request supported derived simplification with visible recipe and protected boundaries;
- reorder presentation/policy without changing LOD identity;
- set transition policy within Game quality ceilings;
- validate silhouette, UV/material seams, normals/tangents, collision relationship, bounds,
  skin weights, morph support, and cost reduction;
- remove a level only after Used By and fallback review.

LOD0 source never changes because a lower level is generated. A derived product records
exact source hash, recipe/version, dependencies, target profile, output hash, and metrics.
Changing any input marks it stale. Generation occurs off the interactive path and supports
cancellation; the last validated generation remains active. Unsupported skin-aware or
morph-aware simplification says so and requires external LODs or retains the higher level.
Automatic runtime selection is a disposable projection; it cannot rewrite authored levels.

## Collision and bounds

Collision mode overlays visual geometry, source collision nodes when recognized, primitive
proxies, convex hulls, triangle collision, Physics Asset products, centers of mass, and
local/world bounds. A searchable parallel list exposes every shape/binding ID and status.

Model owns the visual source and stable link to reusable Physics/collision Assets; Physics
Asset owns reusable collider definitions and cooked products; Scene owns placed collider
instances; Game owns solver/collision policy. The Model editor can **Create Physics Asset
from Model**, **Assign Existing Physics Asset**, **Generate Supported Primitive/Hull
Candidate**, **Open Physics Asset**, and **Preview with Collision** through reviewed typed
commands. It does not hide Physics authoring inside mesh metadata or imply that visual
triangles are automatically valid dynamic collision.

Bounds panel distinguishes declared source bounds, computed static bounds, morph-expanded
bounds, sampled animated bounds, collision bounds, and effective runtime bounds. It reports
provenance and whether a value is exact, sampled, conservative, stale, or unavailable.
**Recompute Bounds** creates a derived result; **Override Bounds** requires justification,
shows clipping/culling risk, and remains an explicit removable override. Degenerate,
non-finite, implausibly large, non-containing, stale, or animation-undercovering bounds are
Problems. Renderer quality may choose cheaper culling but never mutate authored bounds.

## Source, imported truth, overrides, and derived products

The Source & Derived drawer makes layers explicit:

1. **Source**: immutable imported bytes, hash, filename, format/profile, origin/provenance,
   units/axes, import time-free revision facts, and source availability;
2. **Import recipe**: deterministic grouping, conversion, material, texture, tangent,
   optimization, LOD, bounds, and target-profile decisions;
3. **Axiom overrides**: sparse stable-ID-addressed material, naming, policy, and supported
   authoring changes;
4. **Derived products**: thumbnails, decoded/runtime geometry, optimized buffers, LODs,
   collision, bounds, and build products with exact provenance and status;
5. **Effective preview**: resolved candidate used only for inspection until published.

Each derived row shows Product ID, kind, target, source/recipe/dependency hashes, generator
and version, size/cost, validation, stale reason, used-by stage, and Rebuild/Cancel/Locate.
Cache is never displayed as authored truth. Delete Derived Product means invalidate/rebuild
eligible output, not delete source or stable Asset identity. Advanced Diagnostics may show
artifact keys and evidence; primary UI stays creator-oriented.

## Validation, performance budgets, and Problems

Validation states are Valid, Valid with Warnings, Invalid, Pending, Source Missing, and
Modified Since Validation. Validation never silently repairs or publishes. Every Problem
contains severity, Asset ID, most specific sub-resource ID, why it matters, visible/runtime/
performance/standalone impact, Locate, Copy ID, relevant setting, documentation, and Copy
Diagnostic for Agent. Automatic Fix appears only for an approved exact repair and still
opens review.

Required validation families include:

- container/profile, hierarchy topology, transforms, references, accessors, attributes,
  indices, topology modes, finite data, declared/computed bounds, and dependency closure;
- normals, tangents, UVs, vertex colors, winding, degenerates, non-manifold indicators
  where governed, material/texture compatibility, transparency and shadow consequences;
- skin/influence/inverse-bind/Rig compatibility and morph target consistency/support;
- LOD monotonic cost, coverage, topology/material correspondence, seams, bounds, skin/morph
  preservation, missing fallback, stale provenance, and standalone availability;
- collision presence/policy, convexity/complexity, scale, bounds relation, dynamic triangle
  misuse, Physics Asset/runtime support, and cooked-product provenance;
- provenance/license/package rights and exact source/derived identities.

Budget summary is understandable before it is exhaustive: triangles, vertices, draw calls,
material slots, texture residency attributed through dependencies, CPU source/decoded bytes,
GPU geometry bytes, skin joints/influences, morph bytes, LOD reduction, collision complexity,
and animated bounds. It compares Asset Alone, Worst LOD/Variant, Active Scene Usage, and
selected target profile against named budgets. Values state measured/estimated/unavailable,
revision, profile, and confidence; estimates are never colored as measured facts.

The Cost Breakdown table links every contributor to a stable ID and Locate action. A budget
violation recommends choices—external optimization, reviewed simplification, material merge,
texture policy, collision alternative—without automatically changing quality or baselines.
Performance baseline changes live in governance, not a convenient `Accept` button.

## Reimport and source replacement diff

Reimport never mutates the active generation. It creates a candidate and opens a dedicated
review with Summary, Hierarchy, Meshes/Primitives, Materials, Skins/Morphs, LODs, Collision/
Bounds, Dependencies, Used By, Overrides, Cost, and Problems tabs.

Every row shows stable old ID, source correspondence evidence, before, after, outcome,
usage impact, and required action:

- preserved exactly;
- renamed while identity is preserved;
- changed compatibly;
- added with a fresh stable ID;
- removed and unused;
- removed and referenced;
- split or merged, requiring explicit old-to-new mapping;
- ambiguous correspondence, requiring mapping;
- incompatible/unsupported;
- Axiom override remains valid, becomes redundant, needs review, or conflicts.

Hierarchy comparison includes parent, transform, mesh/skin attachment, and bounds. Mesh diff
includes topology, counts, attributes, indices, Primitive IDs, material slots, skin/morph
facts, bounds, and cost. Material diff separates source material changes from Axiom slot
assignments. LOD/collision rows show whether products remain valid or must be regenerated;
they never infer unavailable facts. Used By previews affected Scene entities, Prefabs,
Physics/Rig/Animation Assets, Game links, builds, and overrides.

The creator may map ambiguous identity, replace broken typed references, accept supported
degradation, or cancel. Apply is atomic for the complete reviewed candidate or changes
nothing. Revision, source digest, dependency, usage, recipe, or catalog drift invalidates
the preview. The prior validated generation remains live until publication and remains
available for governed rollback. Replace Source and Duplicate as New Asset stay visibly
separate.

## Blender tasks and honest fallback

The Source drawer reports connection state, supported Blender version, authenticated task
authority, source digest, units/axes, last successful sync, and outstanding source/Axiom
changes. Model tasks include:

- Open Source and Select exact Node/Mesh/Primitive;
- Edit Mesh, UVs, normals/tangents, topology, pivots, origins, transforms, and hierarchy;
- create/edit material source assignments;
- create LODs and collision meshes;
- inspect or edit shape keys/morphs;
- rig, skin, and weight paint through the linked Rig workflow;
- apply transforms, triangulate, optimize, bake, validate, and export selection;
- Pull Changes into Axiom Review.

Axiom sends exact stable IDs, expected source digest, task scope, axes/units, export profile,
and supported bridge version. Blender preserves governed IDs in metadata and returns a
receipt with prior/result digest, tool/add-on version, changed IDs, warnings, and output
identity. Duplicate, missing, foreign, or ambiguous IDs block pull. Blender never writes
the Asset catalog, Project authority, active generation, validation evidence, Scene, or
standalone output. Pull always enters the ordinary staged reimport review.

Without Blender, Axiom honestly supports:

- direct staged GLB/glTF import and source replacement;
- complete inspection, validation, IDs, material reassignment, source/effective comparison,
  dependency review, Scene placement, Play preview, and handoff export;
- Axiom procedural/blockout primitives where governed;
- approved normal/tangent, bounds, static LOD, optimization, thumbnail, and collision
  candidate generation only for supported profiles;
- linking existing Rig, Material, Physics, animation, and LOD Assets/products;
- concise DCC handoff requirements preserving stable IDs, axes, units, names, and profiles.

Fallback does **not** claim vertex/edge/face editing, sculpting, UV unwrap/packing, texture
painting, mesh booleans, high-quality retopology, shape-key sculpting, rig creation, weight
painting, arbitrary animation, specialist convex decomposition, baking equivalence, or full
DCC-quality LOD authoring. Controls say **Requires Blender or another compatible DCC** and
offer Open Requirements / Export Handoff. If runtime materialization is missing, preview
cannot imply that a feature will ship; Play and Build show an exact blocker or documented
approved fallback.

## Scene placement and context preview

**Place in Active Scene** opens a reviewed transaction showing full Model Asset ID, selected
generation, validation, dependency closure, active Scene ID/revision, parent Entity ID,
transform, naming, material/physics/animation bindings, selected LOD policy, estimated cost,
and blockers. It creates a Scene entity with a typed Model Asset reference, never copies
mesh bytes or source hierarchy into Scene truth. A creator may choose:

- **Single Model Entity** for the normal case;
- **Preserve supported node hierarchy** only when a governed placement contract explains
  generated Entity IDs and future reimport correspondence;
- **Create Prefab from placement** only as a separate reviewed Asset + Scene transaction.

Drag/drop and viewport placement use the identical UI/agent command and preview; drag may
prefill position but cannot bypass review. Missing/invalid generation, stale Scene, unresolved
materials/physics, unsupported skin/morph/runtime feature, budget violation, inaccessible
dependency, or no active Scene is a named blocker with Locate/Open/Fix action.

Scene Context is read-only in the Model editor: select a Used By Scene entity, preview its
transform, allowed instance overrides, lighting, animation, collision, LOD selection, and
quality. **Edit Scene Instance** transfers to Scene. **Edit Model Asset** returns to reusable
truth. Mode banners and breadcrumbs prevent accidental cross-domain edits.

Play runs in an isolated fork and tests active Scene, animation/morph, LOD transitions,
collision visualization, culling/bounds, material fallbacks, device profile, context loss,
and cost. Runtime handles, current LOD, animation weights, physics state, camera, and entity
transforms never flow back. Supported authored changes require an explicit separate reviewed
apply after Play stops. Preview should use the standalone materializer so editor-only paths
cannot hide shipping incompatibility.

## Dependencies, Used By, deletion, and repair

Dependencies answers what the Model requires: Material, Texture, Rig, Animation, Physics,
nested/source, derived and build products, plus exact relationship reason. Used By answers
what a change can affect: Prefabs, Physics/Rig/Animation Assets, Scene entities/components,
Game rules, Data references where typed, validation evidence, and reachable builds.

Both provide searchable tree/table views, full IDs, Copy ID, Open, Locate, generation,
validation, optional/required status, and dependency path. **Isolate Dependency** previews
one material/rig/collision contribution without modifying authored truth. Counts never
replace the exact list.

Delete is a review, never a cascade. Options are Cancel, Replace References with one
compatible typed stable ID, explicitly remove optional references, or Move to Trash where
governance permits. It lists every affected stable ID and blocks on unresolved or stale
usages. Deleting a Material slot, morph, LOD, node, primitive, skin binding, or collision
binding follows the same sub-resource usage rule. Restore preserves identity. Emptying Trash
is a separately governed destructive operation.

## Accessibility and quality of life

- Keyboard order is header, navigator, viewport toolbar/canvas alternative, Inspector, then
  drawer. Skip links jump to Hierarchy, Preview, Inspector, Problems, and Reimport.
- Trees/tables expose role, depth, expanded state, stable ID, source/override/derived layer,
  validation, selection, visibility, and problem count to assistive technology.
- Every viewport-only item has a parallel searchable list and numeric Inspector. Orbit,
  selection, material assignment, LOD comparison, collision inspection, bounds, reimport
  mapping, and placement do not require drag or precise pointer input.
- Full IDs remain readable/copyable at 200% zoom and narrow widths; each Copy confirmation
  names the ID type. IDs are not conveyed only by truncation, color, or tooltip.
- Wireframe, normals, LODs, collision, weights, morphs, bounds, layer provenance, and Problems
  use text/icons/patterns and configurable colors. High-density labels declutter predictably.
- Reduced-motion mode disables decorative transitions, pauses animated previews by default,
  and offers deterministic step/scrub; it never hides required content.
- RTL mirrors navigation and Inspector but preserves documented 3D axes, winding, transform,
  timeline, and stable-ID semantics. Numeric values expose localized display and canonical
  copy for agents.
- Focus is never trapped in the viewport. Context loss, render failure, and hidden canvas
  content remain available through text summaries. Destructive/reimport reviews announce
  affected counts, put Cancel first, and restore invoking focus.
- Virtualization preserves screen-reader position and exact selection across filter/sort.
  Long operations expose labelled progress, Cancel, background continuation, and Problems.

Quality-of-life features include synchronized selection, recent and pinned IDs, breadcrumbs,
Back to Scene/Assets, isolate/solo/ghost, saved viewpoints, compare source/effective, copy
camera framing, named overlay presets, multi-select compatible edits, editable numeric
expressions with units, visible preset values, contextual documentation, command search,
deterministic Reset Preview, and shareable **Copy Diagnostic for Agent** without source bytes,
private paths, or asset values not approved for diagnostics.

## Shared UI/agent command boundary

Every authored operation follows the same DOM-free boundary:

```text
query immutable Asset/Project authority
-> prepare exact revision-fenced preview
-> display targets, changes, costs, usages, fallbacks, and blockers
-> explicit apply using single-use preview identity
-> durable receipt or unchanged failure
```

Preview identity binds Project and Asset revisions, catalog generation, exact stable target
IDs, source/recipe/dependency hashes, selection/change digest, usage snapshot, target profile,
and command version. Drift, close, replay, substitution, bridge loss, Project switch, or
approval/adoption invalidates rather than retries. UI and agents receive equivalent preview,
blocker, receipt, reconciliation, and undo facts. An uncertain commit is reconciled against
durable evidence; it is never blindly repeated. Approval of a newly requested capability
does not automatically resume an old Model edit—the creator/agent must rediscover and
re-preview against current state.

## Required future acceptance evidence

This editor umbrella is complete only when lawful implementation proves at minimum:

1. Asset, Node, Mesh, Primitive, Slot, Skin Binding, Morph, LOD, Collision Binding, Product,
   and Scene Entity IDs round-trip through Save/Open, rename, compatible reimport, placement,
   Play, standalone Build, rollback, and restore without ordinal/name identity;
2. every authored action has equivalent UI and agent preview, blockers, commit, receipt,
   reconciliation, undo, failure atomicity, revision drift rejection, and no automatic retry;
3. source, recipe, override, derived, effective-preview, Scene instance, and runtime layers
   remain distinct through close, crash, cancellation, context loss, and Project switch;
4. representative static, skinned, morphed, multi-material, deep-hierarchy, huge, malformed,
   sparse/accessor-hostile, LOD, and collision corpora validate without partial publication;
5. visual acceptance covers normals/tangents, winding, UV/material seams, alpha, morph start/
   extremes, skin poses, LOD transitions, bounds/culling, collision alignment, and fallback;
6. reimport proves deterministic identity preservation/mapping, exact Used By impact, prior-
   generation continuity, and rollback at every parse, validation, derive, bridge, publish,
   allocation, and cancellation failure point;
7. hierarchy virtualization, selection, preview frame time, overlay switching, material/LOD
   review, validation, dependency expansion, diff, memory, and long sessions meet measured
   P50/P95/P99 budgets on low, ordinary, and high capability devices;
8. keyboard-only and assistive-technology users complete inspection, material assignment,
   skins/morphs, LOD, collision/bounds, reimport mapping, dependencies, and Scene placement at
   100% and 200% zoom, narrow windows, RTL, high contrast, and reduced motion;
9. Blender round trips preserve exact stable IDs and source digest fencing, while the no-
   Blender path remains useful and demonstrably honest about every unsupported operation;
10. standalone output is reproducible and runs without editor stores, DOM, source paths,
    Blender, approval tooling, validation UI, runtime handles, caches, or preview-only state.

Until that evidence exists, approved component capabilities and specifications remain the
authority and this Model editor design remains a recovery-safe proposal.

## Repository evidence consulted

- `AGENTS.md`
- `Documentation/ASSET_WORKSPACE_SPECIFICATION.md`
- `Documentation/DOMAIN_OWNERSHIP_MATRIX.md`
- `Documentation/APPROVED_FUNCTIONS.md`
- `Research/ASSET_PIPELINE_RESEARCH.md`
- `Research/UNIFIED_ASSET_EDITOR_ROUTING_RESEARCH_2026-08-24.md`
- `Research/R4_RIG_AND_ANIMATION_EDITOR_UX_DESIGN_2026-08-24.md`
- `Research/R4_PHYSICS_AND_PREFAB_ASSET_EDITOR_UX_DESIGN_2026-08-24.md`

