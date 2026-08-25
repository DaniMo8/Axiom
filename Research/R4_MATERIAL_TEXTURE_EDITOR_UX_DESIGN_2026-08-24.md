# R4 Material and Texture editor UX design

Status: recovery-safe product research only; not an approval, implementation, or production contract  
Role: senior game-editor UX/UI design review  
Date: 2026-08-24

## Outcome

A creator should be able to answer four questions without understanding shader code:

1. What will this surface look like?
2. Which image supplies each visible property?
3. Where is this Material or Texture used?
4. Is it valid and affordable for the selected game profile?

The shortest path is deliberately small:

```text
Assets -> New Material -> choose a starting surface -> assign textures or colors
       -> inspect on a shape/model -> Validate -> use on a Model or Scene instance
```

For imported content:

```text
Import image/material source -> review interpretation -> publish candidate
-> inspect effective result -> Validate -> view affected Models and Scenes
```

The editor is not a miniature Blender, Photoshop, Substance, or an unrestricted shader IDE.
Axiom can expose tested PBR properties, texture interpretation, sampler and UV overrides,
channel packing, instances/variants, deterministic derived products and governed handoff.
It must not imply arbitrary shader graphs, topology editing, UV unwrapping, texture painting,
procedural node baking, or lossless editing of every vendor extension unless those capabilities
have separately passed the approved-function lifecycle.

## Ownership and visible identity

Material and Texture are separate Asset resources. A Texture owns imported or generated image
content, interpretation metadata, sampler defaults and immutable derived products. A Material
owns a supported surface definition and typed Texture references. A Model owns stable material
slots; assigning a Material changes the slot reference, not either Asset. Scene owns placed
instances and only explicitly supported per-instance overrides. Game owns quality ceilings and
render policy, never source Material values.

| Identity | Visible purpose |
|---|---|
| Material Asset ID | Stable address for references, agents, Dependencies and Used By |
| Texture Asset ID | Stable address independent of source filename, rename or reimport |
| Material Parameter ID | Stable address for an exposed scalar, color, switch or texture input |
| Texture Slot ID | Stable Material input such as Base Color or Normal, never its screen order |
| Sampler Definition ID | Stable reusable sampling interpretation when authored as a resource |
| UV Transform ID | Stable override for set, offset, scale and supported rotation |
| Material Variant ID | Stable child identity and explicit parent relationship |
| Derived Product ID | Immutable packed/resized/mipped/compressed/baked output identity |
| Model Material Slot ID | The Model-owned destination; shown during assignment and usage repair |
| Scene Entity ID | The placed usage; Material editing never silently changes Scene authority |

Every editor has a sticky resource header:

```text
[Back to Assets] Painted Steel        Material · Valid with warnings
Asset ID 4d91...0ac2 [Copy]  Parent None  Used by 12  [Assign] [Validate] [...]
```

Texture headers use the same pattern and add dimensions, format, color interpretation and source
status. Full IDs are available by focus as well as hover, searchable by full or partial value,
and always present in Metadata. Rename, folder move, reimport, source replacement and a compatible
derived-product rebuild preserve Asset ID. **Duplicate as New Asset** creates a new ID and announces
it. Duplicate Variant creates a new Material Asset/Variant ID while retaining an explicit parent.

## Asset Library

The Material collection defaults to cards with a lit thumbnail, name, short ID, surface family,
validation, parent/variant badge, used-by count and budget state. Texture cards show the image,
name, short ID, dimensions/aspect, interpretation badge (Color, Data, Normal, HDR or UI), alpha,
source status and memory/budget state. A checkerboard represents transparency and never missing
content; missing content uses a labelled placeholder.

List columns add full ID, source, imported dimensions, effective dimensions by target profile,
channels, color space, compression/product state, sampler, material usages, model/scene usages,
modified/reimport state and GPU estimate. Filters cover surface family, texture role, parent/variant,
transparent/double-sided, color/data interpretation, dimensions, alpha, packed channels, source
kind, validation, budget, modified, unused, license and Blender status.

Quality-of-life actions include Favorites, Recent, Compare, Duplicate, Create Variant, Find Usages,
Copy ID, Reveal Source, Replace Source, Validate, Reimport, Export/Handoff and saved smart
collections. Multi-edit previews exact IDs and separates Ready, Unchanged, Skipped and Blocked.
There is no bulk operation whose effect is described only as “fix all.”

## Material editor layout

The wide layout uses three resizable regions:

```text
Properties / texture slots | large material preview | Context and validation Inspector
Bottom drawer: Dependencies | Used By | Variants | Import | Derived | Problems | Metadata
```

At medium width the Inspector becomes a drawer. At narrow width the order is Preview, Essentials,
Textures, More, Problems; the sticky identity header and Save/Validate state remain present. Pane
sizes and expanded groups are local preferences, not authored data.

The default **Essentials** section uses creator language:

- Surface: Opaque, Cutout, Transparent, or another actually supported family;
- Base Color;
- Metalness;
- Roughness;
- Normal Strength;
- Emission Color and Strength;
- Transparency/Cutout threshold where supported;
- Double-sided rendering with a cost and appearance explanation.

Each row has a value and an optional Texture button. A texture-driven row says which channel is
read and shows its Texture name plus short Asset ID. Reset returns to the documented parent/default,
not a mysterious engine value. Numeric controls combine slider, typed field, keyboard increments
and a plain-language range. Color fields offer swatch, numeric values, recent Project colors and
copy/paste; the effective linear/render conversion stays under Advanced.

**More** exposes tested occlusion, alpha, normal, emissive and extension properties. Unsupported
source extensions are preserved when safe and labelled **Preserved, not editable** rather than
silently flattened. Raw enums, shader defines, resource bindings and GPU handles belong only in
Advanced/Diagnostics and are never the primary interface.

### Texture slots

The Textures section has fixed semantic rows rather than an unlabelled socket canvas:

| Slot | Default interpretation | Typical channel |
|---|---|---|
| Base Color | Color / sRGB | RGB + optional alpha |
| Metallic | Data / linear | selected channel |
| Roughness | Data / linear | selected channel |
| Occlusion | Data / linear | selected channel |
| Normal | Normal / linear | RGB, declared convention |
| Emission | Color / sRGB | RGB |

The exact set is driven by the chosen approved surface contract. Each slot offers Choose Texture,
Create/Import Texture, Open Texture, Clear, channel selector, strength/factor, sampler override and
UV controls. Dragging a Texture onto the slot previews the typed assignment; dragging onto an
incompatible slot explains the required interpretation and offers an explicit reviewed conversion
only when an approved derived-product operation exists.

The common ORM preset displays an understandable mapping:

```text
R = Occlusion   G = Roughness   B = Metallic   A = Unused
```

Custom channel packing uses four labelled output rows with source Texture, source channel, optional
constant and invert. It previews output channels individually and together. **Create Packed
Texture** first shows dimensions, resampling policy, color-space rule, sampler, byte estimate,
affected references and the new derived Texture/Product ID. Source Textures remain unchanged.
Mismatched dimensions, incompatible color data, ambiguous normal channels or an excessive result
block publication rather than being silently coerced.

### Sampler and UV controls

Sampler controls use descriptive choices with technical details beneath:

- Filtering: Pixel Sharp, Smooth, or Smooth with Mipmaps;
- Edges: Repeat, Mirror, or Clamp for U and V;
- anisotropy only when supported and budgeted;
- inherited Texture default versus explicit Material-slot override.

The editor shows seams and minification in the preview. It does not claim that a sampler changes
image pixels. Unsupported device features show their fallback. UV controls expose UV Set, Offset,
Scale and supported Rotation, with Reset and Link Scale. A simple UV grid overlay helps identify
tiling and orientation. These controls transform existing coordinates; they do not unwrap, repack,
paint or repair Model UV topology. **Open Model UVs in Blender** is the honest route for those jobs.

### Instances and variants

**Create Variant** opens a concise review of parent Material ID, new name/folder and which parameters
may vary. A variant stores only stable parent identity plus explicit overrides. Its editor shows
three layers per field when useful: Base, Override, Effective. Overridden rows use a visible dot and
offer **Revert to Parent**. Parent changes update non-overridden values; conflicts or removed
parameters become Problems. Cycles, missing parents and incompatible surface families are blocked.

The Variants drawer shows a searchable tree, full IDs, override counts, validation and usages.
Compare supports Base vs Variant or Variant vs Variant with only-changed filtering. **Make
Independent Copy** previews a new Material Asset with fully resolved values and no parent. Renaming
a variant never changes its identity or descendants' reference.

“Instance” is used only if the underlying contract distinguishes a reusable authored Material
variant from an ephemeral runtime instance. Runtime instances, uniform buffers and renderer handles
are never shown as portable Assets or saved as authored truth.

## Texture editor

Opening a Texture presents a large zoomable 2D preview and a task-focused Inspector. The toolbar
supports Fit, 1:1, zoom, pan, checker/background, R/G/B/A, RGB, luminance, false-color data view,
normal-map view, mip level where available and side-by-side Before/Candidate. Pixel inspection is
keyboard reachable and reports bounded coordinate/value information; it never exposes unbounded
raw storage.

The primary **Interpretation** card shows:

- role: Color, Data, Normal, HDR/Environment, UI or another supported typed role;
- sRGB or Linear with a one-sentence explanation and a recommendation based on usage;
- alpha meaning: None, Transparency, Mask or Data;
- normal convention where supported;
- source dimensions/aspect/channels and effective target products;
- default filtering and edge behavior.

Changing interpretation is a reviewed metadata/derived-product operation. It never rewrites source
bytes in place. If the same source is needed as both color and data, the UX proposes a separately
identified Texture interpretation or derived product, explains memory sharing where valid, and
preserves both usage contracts.

**Adjustments** contains only approved, non-destructive transforms such as resize policy, channel
extract/pack, flip convention or deterministic mip/product creation. The UI shows Source,
Recipe/Overrides and Effective output. There is no freehand brush, clone tool, layer stack, arbitrary
filter gallery or misleading “Edit pixels” button. External pixel editing uses Open Source or
Export/Handoff, then normal reviewed reimport.

## Preview system

Material preview defaults to Sphere, with Plane, Cube, Cylinder and a small draped/curved test shape
when actually available. **Preview on Model** chooses a Model Asset and stable Material Slot ID;
**Preview in Scene** chooses an existing Scene Entity/slot. Both are isolated projections: changing
the editor preview never assigns or mutates authored Model/Scene state.

Preview controls include orbit/pan/zoom, reset camera, background, UV grid, wireframe where useful,
exposure, tone/view transform, and a curated lighting menu: Neutral Studio, Outdoor, Low Light,
Rim/Gloss Check, Unlit diagnostics and supported Project environments. Lighting presets state
whether they are editor-only. A split view compares Parent/Effective, Current/Candidate, quality
profiles or two preview lights. Switching profile shows the compiled effective result and estimate;
it never rewrites authored values.

**Live Preview** is opt-in and clearly labelled. Pending edits render in the isolated Asset preview
and optionally a non-authoritative Scene-context projection. **Assign to Model** and **Apply to Scene
Selection** are separate review-and-apply commands showing exact Material Asset ID, destination
Model/Entity and Material Slot IDs, revision, overrides that would be replaced, and one undo receipt.

If the renderer cannot accurately preview an extension, channel, blend mode, target compression or
lighting path, the preview carries a persistent **Approximation** badge with the missing behavior.
A thumbnail or preview is never treated as validation evidence.

## Dependencies, Used By and impact review

Dependencies answers what this resource needs: parent Material, Texture IDs, sampler definitions,
profiles, source files and derived products. Used By answers what can change: Materials, Material
variants, Model slots, Prefabs, Scene entities, build profiles and generated products. Both provide
search, type filters, full Copy ID, Locate/Open, depth-limited tree and accessible table views.

Replacing or deleting a Texture shows every Material Slot ID and interpretation it supplies.
Replacing or deleting a Material shows Model Material Slot IDs and exact Scene/Prefab usages.
Choices are Cancel, Replace References, Remove only where a documented fallback exists, or Move to
Trash. “Force delete” is not a routine convenience. Cross-domain repairs are prepared together and
publish one receipt or nothing.

## Validation, budgets and Problems

The resource header distinguishes Valid, Valid with Warnings, Invalid, Pending, Source Missing,
Modified Since Validation and Candidate Ready. Validation is keyed to exact Asset/source/recipe/
dependency/product hashes and target profile. A successful old result does not validate new bytes.

The budget card uses understandable totals and reasons:

- source and effective dimensions;
- decoded and estimated resident bytes by target profile;
- mip contribution and number of effective products;
- Texture/sample count and unique sampler count;
- transparency/double-sided/overdraw risk;
- estimated material feature and variant cost;
- duplicate or conflicting interpretations;
- target-format/compression availability and fallback.

Estimates are labelled estimates and name the selected renderer/profile. They never claim exact GPU
time without representative measured evidence. Thresholds come from the Project/profile contract,
not hidden UI constants. Compare Cost shows current versus candidate/variant/profile and the reason
for each delta. Expensive work runs as a cancellable task and does not block navigation.

Every Problem says what happened, why it matters, affected Asset/Parameter/Slot/Product ID, target
profile, Locate/Open control, safe validated fix when one exists, documentation and **Copy Diagnostic
for Agent**. Examples include wrong color interpretation, missing Texture, invalid normal convention,
unsupported alpha path, excessive dimensions, stale packed product, variant cycle, ambiguous
reimport mapping and unsupported sampler fallback. A fix previews exact changes and never mutates
source bytes or unrelated usages silently.

## Import, reimport and diff

Image import begins with thumbnails and a proposed interpretation based on evidence, not filename
guessing presented as fact. The review shows files, grouping, proposed Texture Assets/IDs,
dimensions/channels/alpha, source color metadata, intended roles, sampler preset, target-product
estimate, license/provenance and Problems. Creators may correct the interpretation before publish.

Material import shows source Material, stable/embedded IDs where present, supported properties,
Texture dependencies, slot/channel mappings, preserved unsupported data, approximated behavior and
new or reused Asset IDs. Imported source, Axiom override and effective result remain separate.

Reimport/Replace Source always stages a candidate beside the last valid generation. Diff covers:

- exact byte/source/provenance change;
- dimensions, format, channels, alpha and color metadata;
- Material properties, texture-slot mapping and sampler/UV values;
- stable subresource correspondence and added/retained/removed IDs;
- derived products invalidated or reusable;
- budget/validation change;
- affected Materials, Models, Prefabs and Scenes.

The review supports Current/Candidate preview and only allows selective acceptance where dependency
safety is proven. Ambiguous identities, removed used slots, incompatible interpretation or stale
review revisions block apply. Publish is atomic, advances the exact resource generation, retains the
prior valid generation for rollback and emits one receipt. Cancel/failure leaves current usages live.

## Baking and derived products

Channel packing, resize, mip generation, supported conversion/compression and Blender-authored bake
outputs are immutable derived products, never hidden mutations of the source Texture. The Derived
drawer displays Product ID, recipe/version, source/dependency hashes, color/sampler contract, target
profile, dimensions/format/bytes, validation, freshness and usages.

The flow is **Preview Recipe -> Run Task -> Review Candidate -> Publish**. Cancel, crash or failure
keeps the prior verified product. “Stale” states exactly which input changed. Rebuild does not change
Texture or Material Asset IDs. A baked product is not current until exact recipe, dependencies,
bytes and validation match.

Axiom must distinguish a deterministic texture-channel operation from a DCC render bake. It may
perform the former when approved. Ambient-occlusion, normal-from-geometry, curvature, thickness,
complex procedural graph, UDIM or ray-traced bake features require their actual external or engine
capability and must not be simulated by a misleading generic Bake button.

## Blender handoff and honest fallback

The Source tab offers Blender status, compatible version/add-on, last task, **Open Source**, **Send
Material/Texture Task**, **Pull Changes** and **Export Handoff**. A task is bound to exact Asset IDs,
source generation, requested operation, dependencies and output limits. Pull returns through the same
candidate diff, validation and explicit publication path as normal reimport; Blender never writes
authoring truth directly.

Blender is the preferred route for UV creation/repair, material-node authoring, geometry-driven
bakes, texture painting where appropriately configured, complex procedural materials and source
scene assignments. The task review states what Axiom can faithfully import and what will be baked,
preserved-only, approximated or rejected.

Without Blender, Axiom still supports direct supported image/GLB import, tested PBR factors and
texture slots, interpretation, channel packing, sampler and UV-transform overrides, variants,
deterministic supported products, material assignment, validation and offline handoff. It does not
claim UV unwrapping, topology changes, image painting, arbitrary node/graph editing, geometry-driven
bakes or lossless round-trip of unsupported shader graphs.

## Accessibility, responsive behavior and quality of life

- Every operation is keyboard operable with visible focus and logical Preview -> Properties ->
  Context -> Problems order.
- Drag/drop always has Choose/Assign buttons and a typed destination picker.
- Sliders always have labelled numeric inputs; swatches expose accessible names and values.
- Color is never the only carrier for channels, validation, overrides, alpha or budget state.
- Texture channels have letters, names and patterns; contrast is checked over both light and dark
  preview backgrounds.
- Preview motion obeys reduced-motion; auto-rotate defaults off when reduced motion is requested.
- At 200% zoom/reflow, identity, unsaved/candidate state, Apply/Cancel and Problems stay reachable.
- Long lists virtualize while retaining selection by stable ID and pinning the focused row.
- Undo/Redo describes the resource and slot, never only “property change.”
- Recent Texture/Material choices and favorites accelerate assignment without changing identity.
- Copy ID, Copy Diagnostic, Open Dependency, Find Usages and Return to Previous Context preserve
  filters, scroll, selected Asset and preview mode.
- Empty states provide New, Import and Learn routes; errors never erase the current valid preview.

## Shared UI and agent command parity

Every material/texture mutation follows the same boundary:

```text
bounded query -> immutable edit session -> non-mutating preview
-> explicit apply against exact revisions -> canonical receipt -> reconcile/close
```

UI fields do not directly modify catalogs, source bytes, renderer owners, Model slots or Scene
entities. Creator and agent previews show the same targets, disabled reasons, dependency effects,
cost change and receipt identity. Approval of a missing capability and its adoption into the Project
never automatically retries an old assignment, bake, conversion or reimport. The creator or agent
must refresh all revisions and targets, create a new preview and explicitly resume.

## Acceptance journeys

1. Create an opaque Material from a preset, adjust base/roughness, validate and assign it to a Model
   slot with IDs and one undo receipt.
2. Import base-color and normal images, correct their interpretation, preserve source bytes and
   inspect them on sphere, Model and Scene-context previews.
3. Pack separate occlusion/roughness/metallic sources into a reviewed immutable product and prove
   source Assets and IDs remain unchanged.
4. Create a variant, override two fields, update its parent, compare effective values and revert one
   override without losing identity.
5. Reimport a changed Texture, inspect channel/color/dimension/budget and Used By differences, cancel,
   then publish a fresh reviewed candidate while the prior valid generation remains live until commit.
6. Detect a wrong color-space usage, Locate the exact Material Slot ID, preview a safe repair and
   verify UI and agent commands produce equivalent receipts.
7. Replace a used Material through a cross-domain impact review and prove cancel/failure publishes
   nothing.
8. Run a cancellable derived-product task, restart during each journal boundary and reconcile only
   the exact prior or verified next state.
9. Complete Blender-connected and Blender-unavailable workflows with truthful capability labels and
   no unsupported editor claims.
10. Complete all journeys using keyboard only, at 200% reflow, reduced motion and high contrast.
11. Save/Open `.axiom2`, Play isolation and standalone build preserve exact effective Material/
    Texture references while excluding editor previews, source paths, tasks and Blender data.
12. Exercise wrong-kind IDs, stale sessions, missing sources, ambiguous reimport, parent cycles,
    unsupported shader data, context loss and target-profile fallback with plain-language Problems.

## Implementation sequence

1. Define native Material/Texture documents and typed stable subresource IDs, including explicit
   source/override/effective and parent/variant layers.
2. Reuse approved image/material parsing, texture ownership, sampler and channel-bake capabilities;
   request only the smallest missing session, compiler, product or publisher seams.
3. Build the shared resource header, library cards/list, Dependencies/Used By/Problems drawers and
   read-only previews before mutation.
4. Add revision-fenced Material and Texture sessions with query, preview, apply, receipt and close;
   use the identical boundary for UI and agents.
5. Add isolated shape/Model/Scene-context previews, exact target-profile estimates and context-loss
   recovery without renderer-to-authoring mutation.
6. Add import/reimport semantic diff, variant propagation and cross-domain assignment/repair
   transactions.
7. Add derived-product jobs and governed Blender handoff with cancellation, restart reconciliation
   and last-valid preservation.
8. Prove accessible browser journeys, representative performance budgets, Save/Open, Play isolation,
   standalone closure and UI/agent parity.
9. Only then publish independently approved capabilities and adopt exact releases into Projects.

## Definition of done

This design is not complete merely because controls render. Completion requires native documents
to round-trip; typed IDs to survive rename, move, compatible reimport and variant propagation;
source/override/effective layers to stay distinct; preview to remain non-authoritative; assignments
and repairs to be revision-fenced and atomic; validation/budgets to bind exact inputs and profiles;
derived work to be cancellable and recoverable; Problems to explain failures; UI and agents to share
commands and receipts; accessibility journeys to pass; and standalone output to contain only the
reachable compiled runtime resources. Unsupported shader, UV, topology, paint and bake operations
must remain visibly unavailable or routed through an honest governed handoff.
