# R4 Material and Texture editor programmer audit

Date: 2026-08-24  
Status: rewrite design; no capability in this document is approved by publication  
Scope: Asset-owned Material and Texture authoring, compilation, preview, reimport, dependencies, Blender interchange, and standalone lowering

## Executive finding

Axiom has an approved and production-integrated glTF metallic-roughness renderer, immutable WebGL texture/sampler owners, material factor overrides, deterministic channel packing and procedural RGBA8 texture baking. It does **not** yet have a native Material Asset or Texture Asset authoring authority, stable sub-resource identity, revision-fenced editor session, material/texture compiler, semantic reimport, variant/instance model, compressed runtime texture pipeline, or standalone material-product packager.

The current Asset Viewer is valuable evidence, not the final editor. It chooses a glTF material by array index, writes nine transient factor floats into a renderer table, exports `AXMATOVR1` records keyed by `materialIndex`, and creates `AXTEXT1` RGBA8 previews. This cannot be the rewrite's durable authority: reorder/reimport can change an index; texture bindings cannot be authored; no Project revision fences the edits; and source, recipe, override, derived, and effective values are not distinguishable.

Adopt a constrained, typed metallic-roughness material document rather than an unrestricted shader graph. It matches the approved renderer and produces predictable variants, budgets, validation, accessibility, and standalone output. New shading models or glTF extensions enter through separately governed profile capabilities; raw GLSL, arbitrary nodes, dynamic loops, custom resource binding, and editor-only shader injection are never ordinary game data.

## Evidence in the current tree

### Approved foundations to reuse

- `AX-AST-015` parses the glTF 2.0 core metallic-roughness subset: base colour, metallic/roughness, normal, occlusion, emissive, alpha mode/cutoff, double-sided state, five texture uses, and sampler indirection. It deliberately rejects `TEXCOORD_1`, required extensions, and unsupported coordinate sets.
- `AX-GPU-007/008` and the linear/sRGB source paths own immutable RGBA8 WebGL textures and complete generated mip chains. `AX-GPU-023/024` own and deduplicate legal glTF sampler descriptors.
- The PBR program and material pass queues implement the current renderer contract, including OPAQUE/MASK/BLEND, derivative tangent basis, normal scale, occlusion, emissive, stable transparent-object sorting, light/fog/exposure integration, quality tiers, and context reconstruction.
- `AX-ADB-060/061` canonically encode/decode bounded factor-only `AXMATOVR1`; `AX-APP-388` applies those values non-destructively to a loaded scene.
- `AX-ADB-062–067` own channel packing, deterministic checker/noise/gradient production, pixels, teardown, and canonical `AXTEXT1` RGBA8 artifacts with explicit colour space and sampler.
- `AX-APP-404` publishes an `AXTEXT1` candidate through the existing Asset import manager and Project journal instead of letting UI code mutate Project state.
- `AX-ADB-056/057` account decoded texture pixels and coarse RGBA8 GPU estimates. Existing Asset catalog/package/import, provenance/rights, transaction, placement, Problems, Play, and standalone foundations remain the outer boundaries.
- Terrain has its own approved procedural biome/material graph and compiled terrain surface. VFX owns emitter behaviour and references an Asset material. Neither is authority for ordinary Material Assets.

### Exact limitations

1. `SceneMaterial` has no stable material, slot, texture-binding, sampler, or parameter IDs. All references are glTF indices.
2. `AXMATOVR1` binds a mutable source name plus `materialIndex`; it cannot safely survive rename, slot reorder, source replacement, split/merge, or cross-Asset use.
3. Viewer controls cover factors only. They cannot assign Texture Asset IDs, UV transforms/sets, swizzles, sampler policy, alpha policy review, variants, inheritance, or effective-value provenance.
4. `AXTEXT1` stores one uncompressed RGBA8 level. Runtime generates mipmaps at upload; there is no authored mip policy, alpha-coverage preservation, normal-map filtering, platform compression/transcode profile, streaming product, or per-derived-product hash.
5. Imported images are embedded PNG/JPEG only. External URI, KTX2/Basis, WebP/AVIF, HDR/environment roles, UDIM/virtual textures and texture arrays are unsupported. This must remain explicit rather than be inferred from browser decode support.
6. An image may be uploaded once as sRGB and once as linear when used in both roles. The budget analyser counts only pixels × 4 and does not report duplicate colour-space owners, mip overhead, compressed size, sampler variants, residency, alpha mode cost, shader variants, or overdraw.
7. The PBR shader supports one UV set and derivative tangents. There is no texture transform, vertex colour, clearcoat, transmission, sheen, specular, IOR, volume, unlit, anisotropy, iridescence, displacement, parallax, decals, or custom shader profile.
8. Material overrides are renderer-global by loaded material index rather than stable Scene-instance/Model-slot assignment. They are not a complete Asset variant or instance contract.
9. Reimport currently compares counts/facts. There is no semantic identity inventory for source materials, material slots, images, or texture uses and no atomic remap/invalidation of overrides and usages.
10. Baking returns useful ordinary artifacts but lacks a durable recipe document, dependency graph, job/result identity, stale-product detection, cancellation/progress, and transaction publishing source plus products.
11. There is no native Material/Texture compiler and materializer from Project-v2 documents to render IR. Standalone currently succeeds for imported GLB because its decoded scene is already runtime-shaped, not because editor-authored Material/Texture Assets lower independently.

## Ownership and cross-domain rules

| Concern | Authoritative domain | Rule |
|---|---|---|
| Material definition, Texture definition, sampler policy, import/bake recipe, variants, derived GPU products | Asset | Durable stable-ID documents; names and folders are presentation. |
| Model material slots and their default Material Asset assignment | Asset/Model | Slot owns a stable `MaterialSlotId`; assignment is a typed `MaterialAssetId` reference. |
| Reusable VFX render material | Asset | VFX references a compatible Material Asset/profile; emitter simulation remains VFX. |
| Terrain layer/material recipe | Asset/Terrain specialization | Terrain compiler may depend on Texture Assets and approved terrain profile; it does not mutate ordinary material truth. |
| Placed-instance material assignment/parameter overrides | Scene | References stable Scene entity/renderer/slot IDs and Material/Texture parameter IDs; never a glTF index. |
| Quality policy and allowed render profiles | Game | Selects compiled products/tiers; it does not rewrite Material Assets. |
| Tunable authored values intended as game data | Data | Material parameters may use typed Data references only where the material contract declares the parameter bindable. |
| Renderer program, GPU owners, draw queues, residency | Kernel/renderer | Reproducible projection; never saved as authoring truth. |
| Baked lightmaps/reflection/terrain/VFX atlases | Asset derived products | Producer recipe and source dependencies identify them; Scene/Game select them by typed ID. |

## Stable identity model

All IDs are typed, Project-unique, immutable, copyable, and allocated by Axiom. Import extras may carry IDs; glTF names and indices are projections only.

### Material document — `AXMATERIAL2`

- `MaterialAssetId`: catalog identity and document root.
- `MaterialParameterId`: stable exposed scalar/vector/colour/enum/texture parameter.
- `TextureBindingId`: semantic use such as base colour, ORM, normal, occlusion, emissive, or an approved extension use.
- `SamplerBindingId`: binding-level sampler policy; references a shared `SamplerAssetId` only if shared sampler Assets are later justified, otherwise remains an immutable child.
- `MaterialVariantId`: named sparse override set over the same contract.
- `MaterialDerivedProductId`: target/profile-specific compiled material table or pipeline key.
- `MaterialBakeRecipeId` and `MaterialBakeProductId`: exact offline bake authority and output.
- `MaterialExtensionInstanceId`: one instance of an approved extension schema and version.

The document contains format/version, Asset ID, revision, display metadata, shading model (`metallic-roughness` initially), render state, typed factors, texture bindings, sampler descriptors, exposed parameter declarations, variants, approved extension instances, source projection/identity map, recipe references, dependency records, derived-product declarations, validation policy and forward-compatible opaque **unknown optional** records. Unknown required extensions block compile; no unknown field is silently ignored.

### Texture document — `AXTEXTURE2`

- `TextureAssetId`: catalog and document identity.
- `TextureSourceId`: independently hashed imported/generated/baked source generation.
- `TextureRecipeId`: import, resize, channel, normal, mip and compression recipe.
- `TextureChannelId`: semantic R/G/B/A channel declaration.
- `TextureMipPolicyId`: generation/filter/alpha-coverage policy.
- `TextureDerivedProductId`: target-specific immutable product.
- Optional stable `TextureRegionId` only for an approved atlas/sprite-region authority; pixel coordinates alone are not identity.

The document records semantic role (`colour`, `normal`, `orm`, `occlusion`, `metallic-roughness`, `emissive`, `mask`, `height`, `data`, `ui`, `vfx-flipbook`, approved environment roles), exact source hash/media facts, colour space, alpha interpretation, channel semantics, dimensions, origin/orientation policy, sampler default, mip recipe, compression target policy, streaming/residency hints, budget class, license/provenance link, derived products and validation state. A single Texture Asset has one declared interpretation per derived product; incompatible sRGB and linear uses must either produce explicitly separate products or be blocked, never guessed from first use.

### Model/import identities

`MaterialSlotId` belongs to `AXMODEL2`; source `MaterialProjectionId`, `ImageProjectionId`, and `SourceTextureProjectionId` belong to its reimport identity sidecar. Promoting an imported material/image to a reusable Material/Texture Asset creates new Asset IDs through reviewed extraction while retaining typed provenance and replacement edges. Reordering glTF arrays cannot change any identity.

## Authoring layers and effective values

Every inspected value reports its owner and provenance. The deterministic stack is:

1. **Source** — exact imported material/image facts and stable source projections; immutable until staged reimport.
2. **Recipe** — explicit normalization/import/bake/compression decisions, including acknowledged lossy transformations.
3. **Asset override** — `AXMATERIAL2`/`AXTEXTURE2` authored changes and sparse Material variants.
4. **Derived** — compiler/baker output with exact input and recipe hashes; read-only and replaceable.
5. **Assignment** — Model slot or VFX/Terrain consumer chooses Material Asset plus variant.
6. **Scene override** — sparse permitted instance parameters over stable slot/parameter IDs.
7. **Game/runtime projection** — selected target and quality product; ephemeral.
8. **Effective** — query-only explanation of the resolved value, contributor IDs/revisions, compatibility decisions and Problems.

No command edits `effective` or `derived`. Reset targets one declared override layer. Source replacement does not overwrite overrides. A stale/invalid derived product leaves the prior validated product live until atomic publication.

## Supported material model and extension policy

### Initial required profile: `pbr-metallic-roughness/1`

- base colour RGBA factor and optional sRGB texture;
- metallic and roughness factors plus optional linear metallic-roughness or ORM packing;
- tangent-space normal texture and non-negative scale;
- linear occlusion texture and 0–1 strength;
- emissive factor and sRGB texture, within the renderer's validated HDR factor range;
- OPAQUE, MASK with cutoff, and BLEND; double-sided flag;
- UV0 only in the initial compiled profile; complete legal glTF sampler modes;
- explicit preview environment, exposure and quality are preview state, not Material truth.

The editor may offer a node-like **read-only relationship view** and task-oriented texture cards. It must not expose a general executable graph. A constrained graph becomes justified only when its node language, type system, acyclicity, bounded resource model, deterministic compiler, security policy, accessibility list view, platform lowering, shader-variant budget and real game need are independently approved.

Extensions are immutable versioned schemas with declared fields, texture roles, dependency types, renderer feature requirements, fallback, standalone compiler and cost model. Candidate families such as unlit, texture transform/UV1/vertex colour, clearcoat, transmission/volume/IOR, sheen/specular, emissive strength or anisotropy remain unsupported until separate lifecycle adoption. Unsupported source extensions are preserved in source bytes/inspection when safe but block or degrade compilation exactly as the chosen profile says. Material documents cannot contain GLSL/WGSL, include paths, URLs, arbitrary uniforms, storage buffers, executable scripts, or engine-internal pipeline keys.

## Texture workflow

### Import and inspection

Accept only media types with governed decoders and bounded dimensions/decoded bytes. The import review shows stable Texture Asset ID, source name/hash/type, dimensions, channels, bit depth, orientation/metadata, alpha facts, proposed semantic role, colour space, estimated decoded/mipped/product bytes, license state and incompatible usages. EXIF/ICC handling must be deterministic and recorded; do not trust filename suffixes (`_n`, `_orm`) as authority. Suggestions require confirmation.

Initial compatibility can reuse embedded PNG/JPEG and `AXTEXT1`. Production Texture Assets need separately validated direct PNG/JPEG import. KTX2/Basis and HDR/environment formats require explicit decoders/transcoders and capability profiles; OS/browser codecs are not a reproducibility contract.

### Colour space and channels

- Base colour and emissive are sampled as sRGB; normal, ORM, masks, height and numeric data are linear.
- ORM canonical mapping is R=occlusion, G=roughness, B=metallic, A=declared/constant. Any alternate packing is explicit in the recipe and compiled to a supported product.
- Normal maps declare tangent convention and Y orientation. Conversion is recipe-owned and non-destructive.
- Channel extraction, inversion, constants and packing compose `AX-ADB-062`; resampling, bit-depth conversion and colour transforms are new candidates, not hidden UI canvas operations.
- Alpha semantics are `none`, `straight`, `premultiplied-source-converted`, `mask`, or approved data use. Runtime material alpha mode must be compatible.

### Mips, compression, streaming and budgets

The recipe chooses `none`, `generated-colour`, `generated-normal-renormalized`, `generated-mask-alpha-coverage`, or `source-chain` only after those generators are approved. Filters, wrap, maximum resolution, power-of-two policy and alpha-coverage threshold are explicit. GPU product profiles declare uncompressed fallback and platform-qualified compressed format/transcoder, quality, block alignment, fallback and reproducibility version. Never label runtime-generated RGBA8 mips as authored/compressed products.

Budget reports must include source bytes, decoded CPU bytes, base and complete-mip texels, uncompressed bytes, compressed/transcoded bytes by target, duplicate colour-space products, resident/streamed mip policy, sampler count, texture fetch count, material pipeline variants, alpha/overdraw risk, bake peak memory/time and Used By fan-out. Profiles block oversize/dangerous assets before publication and show plain-language remedies without silently lowering quality.

## Material instances, variants and assignments

A Material variant is a sparse, same-contract override within one Material Asset and has a stable ID. It may change exposed values and compatible bindings, not shading model, parameter type, extension set, or render contract. A reusable Material instance as a separate Asset is justified only where independent catalog lifecycle/Used By/rights are needed; it references a parent exact release and owns a sparse override document. Parent cycles are forbidden; chain depth is bounded and flattened by the compiler with provenance.

Model slots reference Material Asset + optional variant. Scene instances may override only parameters explicitly marked instance-editable and budgeted. VFX and terrain compile against declared compatible material profiles. Renaming any Asset, variant, parameter, binding or slot preserves references. Deletion/replacement presents complete Used By and requires a typed remap or removal transaction.

## Semantic reimport and Blender round trip

Reimport constructs a candidate source inventory and never mutates the published generation. Matching order is:

1. exact embedded Axiom typed ID;
2. exact prior source identity plus content/structural signature;
3. unique semantic match using binding role, Model slot identity, image hash/dimensions/channels and material topology;
4. explicit creator review.

Names and array indices are evidence only. Ambiguous match, duplicate identity, material split/merge, image repack, colour-space/role change, removed live binding, extension change, sampler incompatibility, changed alpha policy, lost UV set, or destructive bake invalidation blocks automatic mapping. Review shows source, overrides, effective result, dependencies/Used By, Scene overrides, VFX/Terrain/Model consumers, derived products made stale and prior validated fallback. Apply atomically publishes source bytes, source identity map, Asset documents, remaps, dependency edges, validation and derived invalidations or publishes nothing.

Blender receives stable Asset/material/slot/texture-binding/variant/bake IDs through the governed task package. Its names, datablock order, node sockets and image paths are not identity. Axiom can request approved material baking and import resulting images, but Blender cannot directly publish or insert shader nodes into a game. Returned material/node results enter the same authenticated semantic diff. The no-Blender fallback honestly supports imported GLB, constrained PBR factors/bindings, sampler choices, channel packing, approved procedural textures, variants, assignment and handoff; it does not claim shader-node authoring, UV editing, texture painting, procedural-node baking or colour-managed DCC parity.

## Session and command boundary

Use one DOM-free revision-fenced session shared by UI and agents:

```text
open(document ID, document revision, dependency generation, product generation)
→ query immutable source/recipe/override/derived/effective snapshot
→ prepare(command, stable targets, expected revisions)
→ preview ID + exact diff + dependencies + cost + blockers/warnings
→ explicit apply(preview ID)
→ durable command receipt
→ reconcile published/rejected/interrupted transaction
→ close idempotently
```

Commands cover factor/render-state edits, texture/sampler binding, role/colour-space/alpha declarations, channel recipe, mip/compression policy, variant/instance lifecycle, extraction from model, assignment/remap, bake/build/cancel, reimport review/apply, derived-product invalidation/rebuild, and deletion/replacement. Prepare owns all values and fences every referenced Asset/document revision. Apply is one-use, rejects drift and publishes prior-or-next atomically. Approval/adoption of a missing capability never automatically retries a blocked command.

Problems carry stable IDs, field paths, severity, disabled reason, owner, suggested reviewed action and safe diagnostics. Undo is a new validated inverse command against current revision, not mutation of receipt history. Preview rendering uses an isolated runtime projection and never writes authoring state.

## Compiler, runtime materializer and standalone

The compiler accepts validated frozen `AXMATERIAL2`/`AXTEXTURE2`, exact dependency closure, target/profile and budget. It resolves inheritance/variants, validates bindings and extension availability, chooses exact texture derived products, emits deterministic render IR/pipeline descriptors/material parameter tables and a source map back to stable IDs. It retains no editor session, DOM, source path or caller aliases.

The runtime materializer consumes only compiled IR and independently verified immutable texture products. It creates/reuses approved GPU owners, sampler owners and bounded pipeline variants; reports ownership/cost; is failure-atomic; supports context loss/recreation; and destroys exact owners once. The existing glTF PBR path remains the compatibility materializer until the native compiler proves parity. Do not fork a second renderer in the editor.

Standalone reachability starts from compiled Scene/Game IR, expands Material/Texture/variant dependencies, selects exact target products and rights evidence, packages dependency-first with stable collision-free IDs, and verifies all hashes. It excludes source paths, editor previews, Blender files/tasks, unselected variants, stale products, candidates, journals, raw authoring UI state and approval secrets. Offline launch must not require Axiom, Blender, browser decoding of source images, or network access. Save/Open rebuild and standalone compile from identical authoritative documents and product hashes.

## Dependencies and Used By

Dependency edges include exact typed source/target ID, role, revision/generation, required/optional status and compatibility profile. Material depends on Texture Assets, sampler/bake products, approved extensions and optionally parent Material. Texture depends on exact source/provenance and recipe inputs. Derived products depend on all compiler/transcoder/tool versions and inputs.

Used By resolves Model material slots, Material variants/instances, Scene entity renderer slots and sparse overrides, prefabs, VFX renderers, terrain layers, UI assets where supported, Game quality/build profiles and standalone products. Views must distinguish authored reference from derived reachability, show stale/missing/incompatible/cycle edges, support Locate/Open/Copy full ID, and refresh against an exact reference-index generation.

## Exact missing capability seams

These planning request IDs are not approvals. Each must search/link compatible lifecycle records, keep candidates isolated, preserve every failed attempt, and be independently approved and adopted.

1. `AX-REQ-20260824-MATTEXDOC1` — canonical `AXMATERIAL2` and `AXTEXTURE2` ownership, hostile decode, stable typed IDs, schemas, migration and round trip.
2. `AX-REQ-20260824-MATTEXSESSION1` — shared query/preview/apply/reconcile session and command receipts for Material/Texture authoring.
3. `AX-REQ-20260824-MATCOMPILE1` — constrained metallic-roughness compiler, variants/instances, render state, source map, dependency closure and deterministic render IR.
4. `AX-REQ-20260824-TEXIMPORT1` — bounded deterministic direct Texture import/metadata/colour-space/alpha/channel inspection and semantic source identity.
5. `AX-REQ-20260824-TEXMIP1` — colour, normal and mask/alpha-coverage mip production with canonical product codec and reproducible budgets.
6. `AX-REQ-20260824-TEXPRODUCT1` — qualified compression/transcode profiles, immutable target products, fallback, verification and runtime product selection.
7. `AX-REQ-20260824-MATREIMPORT1` — material/texture/slot semantic matching, complete diff, affected-reference plan and atomic Asset/Project adoption composition.
8. `AX-REQ-20260824-MATBAKE1` — durable bake recipes/jobs/products, progress/cancel/recovery, stale detection, Blender/handoff result verification and transactional publication.
9. `AX-REQ-20260824-MATMATERIALIZE1` — compiled material/texture IR materializer, GPU reuse/ownership, bounded variants, context recovery and teardown.
10. `AX-REQ-20260824-MATPACK1` — standalone reachable material/texture product planner, rights binding, package verification and offline materialization.

Do not create requests for already approved factor override, sampler, RGBA8 channel pack or glTF PBR functions. Compose them. Texture transforms, UV1/vertex colour, KTX2/Basis, HDR/environment maps and every new material extension should be separate requirement-led requests instead of silently widening the ten foundations.

## Verification matrix

### Documents and sessions

- canonical encode/decode, hostile bytes, unknown optional/required fields, ownership/no aliasing and Save/Open round trips;
- rename/reorder/move preserve every ID; duplicate creates new IDs; cross-kind/duplicate/cross-Asset IDs reject;
- stale Project/document/dependency/product revisions, replayed preview, double apply, interruption at every transaction edge, reconcile and inverse command;
- UI and agent issue identical commands and receive identical receipts; keyboard-only editing and Problems navigation.

### PBR and rendering

- every factor boundary/default, five texture roles, all sampler enums, alpha modes/cutoff, double-sided and variant resolution;
- golden parity against the current glTF renderer in all quality tiers, lighting/fog/shadows, context loss and Play isolation;
- incompatible colour-space/channel/alpha/UV/extension combinations block with plain language;
- stable opaque/mask ordering and transparent sorting; pipeline-variant explosion and overdraw budgets.

### Texture products

- PNG/JPEG/AXTEXT1 valid and corrupt corpora; decompression bombs, dimensions, metadata/ICC/EXIF orientation and caller mutation;
- sRGB/linear reference pixels, channel pack/invert/constants, normal Y conversion, resampling once approved;
- full mip chains including normal renormalization and mask alpha coverage, odd sizes and 1×1;
- compression/transcode golden hashes per qualified platform/tool version, fallback, capability mismatch and device loss;
- peak memory, cold/warm time, output bytes and cancellation budgets over UI, character, environment, terrain, VFX and stress corpora.

### Identity, dependencies and reimport

- embedded-ID rename/reorder, unique structural match, ambiguous/split/merge/delete/repack and copied-ID rejection;
- Model slot, Scene override, prefab, VFX and terrain usages remain bound by typed IDs;
- all affected references and stale derived products are reported; failed apply keeps the prior validated generation live;
- Blender save/reopen/export and no-Blender handoff preserve IDs or block explicitly.

### Standalone and product evidence

- native and migrated Project Save/Open; Material/Texture edit, undo, Play comparison and reproducible Build;
- exact reachable variants/products only, dependency-first paths, rights checks and byte/hash verification;
- offline Chrome/Edge launch with no editor/Blender/network/source-path dependency and context recovery;
- no candidate, stale bake, preview canvas, job journal, secret or unsupported source extension enters output.

## Implementation order

1. Keep the existing Viewer and glTF runtime stable; label index-based overrides as compatibility tooling.
2. Recover governed evidence before publication work. Create/link the ten requirement-led requests rather than editing approved manifests.
3. Implement `AXMATERIAL2`/`AXTEXTURE2`, stable source projections and migrations; prove Save/Open and hostile decode.
4. Implement the shared session/query/preview/receipt boundary and non-DOM tests.
5. Add native Texture import and semantic role/colour/alpha inspection, then the constrained Material editor over existing PBR parity.
6. Add Model-slot assignment, variants/instances, Dependencies/Used By and Scene sparse override migration from index-based compatibility artifacts.
7. Add mip/product capabilities and calibrated budgets; keep RGBA8 as the honest fallback.
8. Implement semantic reimport and transactional source/document/reference/product invalidation.
9. Add durable bake jobs and governed Blender/handoff integration.
10. Compile native documents to render IR, materialize through the existing renderer, and prove Play/context recovery.
11. Add standalone product planning/verification and offline browser acceptance.
12. Independently approve/publish/adopt exact releases; re-preview originating game commands and require explicit creator resume.

## Definition of R4 Material/Texture completion

This editor is complete only when a creator or agent can address a visible stable Material/Texture/slot/binding/variant ID; inspect source, recipe, override, derived and effective truth; safely import or reimport; author the supported PBR contract and texture products through identical revision-fenced commands; review complete dependencies, usages, cost and Problems; survive interruption without partial publication; Save/Open; compare in isolated Play; and build a reproducible offline standalone using only independently verified reachable runtime products. Existing factor sliders, `AXMATOVR1`, `AXTEXT1`, terrain material UI and glTF rendering alone do not prove that outcome.
