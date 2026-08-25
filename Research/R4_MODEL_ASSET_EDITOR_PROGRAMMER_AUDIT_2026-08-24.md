# R4 Model Asset editor programmer audit

Date: 2026-08-24  
Role: engine and Asset programmer  
Scope: GLB/model/mesh/node/material/skin/morph/LOD/collision/viewer/import/reimport/Scene placement/Play/standalone  
Status: recovery-safe design audit; no production, catalog, evidence, lifecycle, or approval mutation

## Executive decision

Axiom does not need another GLB parser, model renderer, Asset source store, Scene placement path, or standalone document compiler. It needs one durable, stable-identity-bearing **Model Asset authoring document** and one DOM-free, revision-fenced **Model authoring session** that compiles authored intent into the already approved immutable/runtime foundations.

The minimum complete editor boundary is:

```text
open exact Model Asset revision
  -> query stable subresources and effective state
  -> preview one command and its reimport/usage/budget effects
  -> explicitly apply the authentic preview atomically
  -> receive one durable receipt
  -> close
```

The editor UI and agents must use the same session and commands. The UI may render a tree, viewport and Inspector, but must never treat GLB array indices, DOM state, decoded scene objects, GPU handles, thumbnails, or runtime projections as authoring identity.

The Model document owns edits and stable mappings; original GLB bytes remain immutable source; generated LOD/collision/thumbnail/runtime products remain reproducible derived Assets; Scene owns placements. A failed preview, edit, import, reimport, compile, Play projection, or package build must preserve the prior published Model revision and prior usable derived generation.

## Governance condition of this audit

`npm run catalog:validated:verify` was run first as required. It stopped because AX-AST-135 evidence is stale for `src/assets/asset-package-rights-evidence.ts`. This audit therefore does not regenerate the catalog or make any new approval claim. `Documentation/APPROVED_FUNCTIONS.md`, specifications, source and tests were read only as discovery/current-design evidence. Every capability named below must still be resolved through a lawfully verified catalog before production composition.

## Existing capability map

### Source, parse and validation

- AX-AST-004 `parseGlb`: strict GLB container ownership and bounds.
- AX-AST-005 `parseGltfScene`: supported profile, accessor use, POSITION/NORMAL, node/primitive and corruption validation.
- AX-AST-006 / AX-AST-011 `loadGlbScene` / `loadGlbFile`: bounded network/browser-file ownership, image limits, decode rollback and real assets.
- AX-AST-009/010/012-018: animation, skin attributes, accessors, materials, images, nodes and meshes.
- AX-AST-020 `validateGlbAssetBytes`: frozen structural summary from independently owned bytes.
- AX-AST-118 `readEmbeddedAxiomAssetId`: bounded embedded Asset-ID discovery with conflict rejection.

These already establish a capable immutable GLB ingestion foundation. The decoded types include meshes, primitives, node forest, materials, images, samplers, skins, animations, primitive morph targets, mesh/node morph weights and bounds. They do **not** expose durable Model subresource identities. Most relationships remain numeric array ordinals. Animation paths currently cover translation, rotation and scale, not morph-weight animation.

### Import, catalog, source and reimport

- AX-ADB-005-020 and AX-ADB-090-095 provide immutable source storage, stable Asset catalog records, artifact keys, dependency topology, prepared batches, atomic publication and rollback.
- AX-APP-050 imports or reimports a validated browser file and returns frozen identity/source receipts.
- AX-PRJ-039/043 and AX-APP-071/072 coordinate durable Project Asset entries, blobs and live manager reconstruction.
- AX-ADB-052 detects optimistic reimport conflict from exact generation/source hash.
- AX-AST-117/118 match replacement GLBs by embedded Asset ID and governed filename rules.
- AX-APP-484-487 validate, export selected source files, preview reimport and apply explicitly non-atomic bulk replacements.
- AX-APP-493-495 provide the narrower failure-atomic Asset/Project reimport transaction.
- AX-ADB-055 repairs one declared dependency through retained-source reimport.

This is strong Asset-level identity and publication ownership. It does not provide semantic Model subresource reconciliation, authored override rebasing, or a Model editor document.

### Preview, diagnostics and budgets

- AX-APP-013-018 create, run, stop, destroy and reconstruct a real GLB Scene engine.
- AX-APP-196-200 provide a deliberately projectless Asset Viewer with isolated decode/renderer/animation ownership.
- AX-APP-337 returns an owned validation/warning summary.
- AX-APP-443 toggles skeleton, weights, nominal LOD rings and collision bounds overlays without mutation.
- AX-ADB-056/057 account for decoded CPU, estimated GPU, draw, geometry, texture, animation and skin costs and evaluate a target profile.
- AX-ADB-058 adds source size, strict LOD coverage and collision-complexity findings.
- AX-APP-051 and AX-ADB-028-030 provide deterministic thumbnails.
- AX-ADB-021-027/031 provide measured residency and eviction ownership.

The current Viewer is valuable as a preview kernel, not an editor authority. It keys material overrides by material index and checks imported override compatibility by source filename. Its LOD overlay draws illustrative radius rings and its collision overlay draws a radius-derived rectangle; neither is proof that authored LODs or collision products exist. Diagnostics are bounded summaries rather than stable subresource Problems.

### LOD, skin, morph and collision

- AX-GEO-002 and AX-AST-008 produce deterministic static edge-collapse LODs with scene-wide adoption and rollback.
- Skin-aware/pose-aware LOD attempts AX-GEO-003-006 and AX-REN-003 are frozen after quality rejection. They must not be presented as supported production generation.
- Skinning validation, skeleton binding/signatures, GPU skinning and rig analysis have approved foundations.
- Morph target arrays and default weights are parsed, but no durable morph-target identity, morph authoring document, morph animation channel, editor command or independently governed LOD preservation rule was found.
- AX-ADB-078-080 compile/encode/decode a separate Physics Asset; AX-PHY-028-032 own runtime/static collision primitives. AX-ADB-058 can report collision product presence/complexity.

Therefore the Model editor may assign or request a typed Physics/Collision Asset and preview exact derived bounds/geometry when available. It must not persist collision triangles inside the Model document as an anonymous array or claim the Viewer rectangle is collision truth.

### Placement, Play and standalone

- AX-AST-143 exposes an authentic typed placement capability shared by UI and agents. It fences Asset generation, stable Asset ID, source/artifact hashes, validation, Scene identity/revision and placement draft, and reconciles uncertain outcomes without duplicate commands.
- Models are valid Scene-entity placement sources. The Scene stores the stable Model Asset ID; it does not copy decoded mesh state.
- World/Scene runtime projection and isolated Play owners provide ordinary runtime materialization and teardown. Play must consume immutable compiled products and may not write preview changes back to the Model document.
- AX-PRJ-158-160 compile, encode and reopen canonical reachable standalone Game IR with exact approved capability locks.
- Asset Package planning/open/import and rights evidence provide dependency-complete Asset transfer foundations.

The remaining standalone gap is a verified runtime-resource closure that maps reachable Model Asset revisions to exact immutable runtime artifacts and payload hashes. Game IR documents alone do not prove that GLB/texture/LOD/collision bytes are packaged, opened offline and matched to the same document revision.

## Proposed `AXMODEL2` authored document

The Model document is ordinary canonical Asset-domain data. It is not the GLB JSON and does not duplicate source bytes.

```ts
interface ModelAssetDocumentV2 {
  readonly format: "AXMODEL2";
  readonly assetId: AssetId;
  readonly revision: number;
  readonly displayName: string;
  readonly source: ModelSourceBinding;
  readonly importRecipe: ModelImportRecipe;
  readonly subresources: ModelSubresourceIdentityMap;
  readonly overrides: ModelAuthoredOverrides;
  readonly lodPolicy: ModelLodPolicy;
  readonly collisionBinding: ModelCollisionBinding | null;
  readonly dependencyIds: readonly AssetId[];
}
```

Required source binding fields are the exact source hash, recipe hash, imported profile/version, source coordinate system, units, selected glTF scene identity, last accepted semantic inventory digest and source-provenance revision. Host paths and timestamps are not portable truth.

### Stable typed subresource IDs

Every addressable imported element receives a persistent, Model-scoped typed ID:

- `ModelSceneId`
- `ModelNodeId`
- `ModelMeshId`
- `ModelPrimitiveId`
- `ModelMaterialSlotId`
- `ModelTextureSlotId`
- `ModelImageBindingId`
- `ModelSkinBindingId`
- `ModelMorphTargetId`
- `ModelLodLevelId`
- `ModelCollisionBindingId`

IDs are opaque canonical values and unique within their declared scope. They are allocated only when an import/reimport transaction publishes a genuinely new semantic element. Name, source index, tree order, material ordinal, primitive ordinal, rename, folder move, reimport and derived rebuild cannot change them. Runtime compilers may create dense integer handles, but those handles are generation-local and never serialized.

Animation clips and rig bones belong to their corresponding Rig/Animation authoring authorities where separated; the Model holds stable typed bindings to those Assets/subresources rather than competing ownership. A source-integrated skin can have a stable Model skin binding that resolves to the separately governed Rig Asset identity.

### Identity map record

Each imported subresource record contains:

- stable typed ID and kind;
- parent stable ID where applicable;
- last accepted source locator, used only as reimport evidence;
- normalized bounded display name;
- semantic fingerprint version and fingerprint;
- structural facts required to explain a match;
- status: `present`, `missing-after-reimport`, or `tombstoned`;
- optional replacement stable ID only after an explicit reviewed repair.

Source locators may include the old glTF index and normalized name, but neither is identity. Tombstones remain long enough to preserve undo, references and reimport reconciliation. Reusing a deleted ID for unrelated content is prohibited.

## Four-layer ownership

### 1. Imported source layer

Immutable source bytes, decoded structural facts and accepted source-to-stable-ID map. This layer changes only through staged import, Replace Source or semantic reimport. Imported bytes are never silently rewritten by the editor or Blender bridge.

### 2. Authored override layer

Creator decisions that survive reimport:

- node visibility/export policy;
- pivot/origin and axis/unit correction policy;
- material Asset assignments and bounded factor overrides;
- tangent/normal generation policy;
- mesh/primitive enablement and optimization policy;
- LOD membership, thresholds and generation recipe;
- collision Asset binding and generation recipe reference;
- rig/morph binding metadata where supported;
- editor preview pose/environment preferences only when stored separately as editor metadata.

Overrides target stable subresource IDs. They never patch a source array index.

### 3. Derived product layer

Immutable, content-addressed outputs: decoded runtime mesh products, generated tangents/normals, optimized/index-reordered geometry, static LODs, collision products, thumbnails, bounds and platform variants. A derived key binds:

```text
Model Asset ID + Model revision + source hash + recipe hash
+ exact stable target IDs + dependency artifact keys
+ compiler/version/profile + relevant authored-policy digest
```

Derived bytes are cacheable and replaceable. Publication never changes the Model document and cannot become authored truth merely because a cache exists.

### 4. Runtime layer

Decoded image owners, GPU buffers/textures, scene graph arrays, skin palettes, draw queues, LOD selections, collision acceleration and dense handles. Runtime owns teardown and context reconstruction. It contains no save authority and cannot allocate persistent subresource IDs.

## Semantic reimport

Reimport must first parse and validate independently owned candidate bytes, then build a read-only `AXMODELREIMPORTPREVIEW1`. The prior validated generation remains live.

### Deterministic matching order

For every old and candidate subresource, use kind-specific matching in this order:

1. Valid embedded Axiom stable subresource ID, with global conflict rejection.
2. Exact exporter-stable provenance token recorded by a governed Blender bridge.
3. Unique exact semantic fingerprint in the same parent scope.
4. Unique bounded composite match, scored only from reviewed deterministic fields.
5. Explicit creator/agent mapping.

No match is inferred from visual order. A composite match may use normalized name, parent stable ID, topology signature, attribute semantic set, vertex/index counts, material binding signature, skin joint signature, morph delta signature and local transform within a declared tolerance. Geometry positions alone are not identity, and fuzzy display-name matching cannot auto-apply.

### Preview categories

The preview must classify each stable subresource as:

- unchanged;
- content changed, identity preserved;
- renamed/moved, identity preserved;
- added, new ID proposed;
- removed, old ID tombstoned;
- ambiguous, explicit mapping required;
- incompatible, replacement/repair required.

It also reports authored overrides preserved, rebased, orphaned or invalidated; dependent Rig/Animation/Material/Physics Assets; used Scenes and prefabs; budget deltas; derived products invalidated; Play/standalone readiness; and every unavailable comparison category. Apply is disabled for ambiguous or incompatible mappings without an explicit reviewed repair.

### Atomic application

One Model reimport applies source, identity map, override rebase, dependency changes, Project blob and live catalog record as one project-coordinated transaction. It fences Project ID/revision, Asset revision, catalog generation, prior source/artifact hashes, candidate hash, mapping digest and preview identity. Either every owner publishes and one receipt is durable, or the prior Model/source/catalog generation remains authoritative. The existing explicitly non-atomic bulk reimport remains labelled as such and cannot satisfy this single-Model editor contract.

## Model authoring session

```ts
interface ModelAuthoringSession {
  query(request: ModelQuery): ModelQueryResult;
  preview(command: ModelCommand): Promise<ModelCommandPreview>;
  apply(preview: ModelCommandPreview, live: ModelRevisionFence): Promise<ModelCommandReceipt>;
  reconcile(operationId: string): Promise<ModelCommandOutcome>;
  close(): void;
}
```

The session is opaque, authentic, single-Model, Project-ID-bound and revision-fenced. It owns no DOM and accepts no decoded scene aliases. Query results and previews are deeply owned/frozen and bounded. Apply accepts only an authentic, unused preview from the same session. Unknown outcomes require reconciliation; an exception is never proof of no mutation. Undo uses the canonical inverse stored by the commit owner, not a reverse UI gesture.

Initial commands should include:

- rename Model presentation without changing Asset ID;
- set import recipe and axis/unit policy;
- set node/mesh/primitive inclusion;
- set material Asset assignment or approved override reference;
- set static LOD policy and assign imported LOD members;
- set Physics/Collision Asset binding;
- request a governed derived rebuild;
- preview/apply semantic reimport mapping;
- repair an orphaned stable subresource reference;
- restore a tombstoned mapping when the same semantic content returns.

Raw vertex editing, sculpting, UV editing, skin weight painting and arbitrary keyframe editing are not first-tranche commands. They belong in Blender or another DCC until independently governed authoring capabilities exist.

## Blender bridge and fallback

### Governed Blender route

The handoff manifest includes the full Model Asset ID, exact source/revision hash, stable subresource identity map, coordinate/unit policy and requested operation. Blender-side generated objects carry stable Axiom IDs as governed custom properties. Pull Changes produces an ordinary replacement GLB plus handoff receipt and enters the exact semantic reimport preview above. Blender never writes the live catalog, Project document, source store or derived products directly.

Supported Blender tasks may include mesh/UV editing, normals/tangents, node organization, shape keys, skinning, authored LOD meshes, collision meshes and baking. Each claim still depends on the bridge's actual validated version and operation contract.

### Honest fallback when Blender is unavailable

Axiom can offer:

- direct GLB/glTF replacement import;
- primitives/blockout generation;
- node inclusion and transform/pivot correction policy;
- material assignment and bounded non-destructive factor overrides;
- static edge-collapse LOD generation only for profiles where its quality contract applies;
- primitive/hull/mesh collision generation through governed Physics capabilities;
- rig mapping/profile and animation clip metadata in their own editors;
- diagnostics, budgets, thumbnails, dependency repair and Scene placement;
- a portable handoff package and exact export requirements for another DCC.

It must explicitly disable and explain unavailable sculpting, UV unwrap/editing, manual topology work, weight painting, full shape-key authoring, skin-aware LOD generation and full keyframe authoring.

## Scene placement and instance overrides

`Place in Active Scene` uses AX-AST-143 after resolving it through the verified catalog. The placement preview shows full Model Asset ID, short ID, Model revision/artifact, validation, active Scene ID/revision, entity count and transforms. Apply delegates to the governed Scene command and returns stable Entity IDs.

The resulting Scene entity owns transform, visibility, component state and allowed instance overrides. It references the Model Asset ID and, where needed, stable Model subresource IDs. Editing the Model changes reusable content; editing the placed entity changes only that Scene instance. `Find Usages` must enumerate exact stable references before deletion, subresource tombstoning or incompatible reimport.

## Play contract

Play compiles an immutable Model revision and exact derived product set into a fork-local runtime owner. The Play receipt binds Project revision, Scene revision, Model Asset ID/revision, source/artifact keys, derived product keys and compiler profile. Runtime material/animation/LOD state and GPU resources are disposable.

Model edits during Play create a new authoring revision but do not hot-patch the running fork unless an explicit validated preview-reload operation exists. Runtime transforms, morph weights, animation pose, material state, selected LOD and collision contacts never apply back to Model authored truth. Stop destroys all fork-owned resources and leaves the authoring session unchanged.

## Standalone packaging contract

Reachability begins at compiled Game/Scene documents and follows stable Model/Material/Texture/Rig/Animation/Physics Asset references. For every reachable Model revision, the build must include:

- canonical Model runtime descriptor;
- exact required source or platform-derived mesh products;
- required textures/material products;
- required rig/animation products;
- required LODs and collision products;
- product hashes, dependency topology, license/provenance/rights evidence;
- compiler/profile/capability-lock identity.

The integrity manifest orders dependencies before consumers and uses stable Asset IDs in collision-free paths. A standalone opener rechecks containment, topology, aggregate limits and every byte hash before exposing owned products. Offline browser/native smoke must load, render, animate, choose LODs and collide as declared without Axiom or editor-only state. The reopenable `.axiom2` Project source is a separate build product; it is not read by the standalone runtime.

## Performance and capacity contracts

Performance budgets are proposed research targets, not approved baselines:

- Opening/querying the already-published Model document: proportional to document/subresource count; no source decode on ordinary Inspector queries.
- Tree query: virtualized window over up to 100,000 stable nodes; bounded result, deterministic order.
- Preview command excluding async digest/derived build: P95 <= 12 ms for ordinary edits at 10,000 subresources and <= 50 ms at 100,000.
- Apply metadata-only command excluding durable adapter latency: P95 <= 25 ms at 10,000 and <= 100 ms at 100,000.
- Semantic reimport: benchmark 1k/10k/100k nodes, repeated names, reordered arrays, split/merged meshes, changed topology, skins and morphs; target near-linear matching with bounded candidate buckets, not an all-pairs comparison.
- Memory: identity/reconciliation working storage linear in old + candidate subresources with a declared byte ceiling and cancellation cleanup.
- Viewer: preserve existing real-browser frame/GPU/context-recovery budgets; overlays and Inspector queries cannot add per-frame document traversal or construction.
- Derived work: worker-owned, cancellable, content-addressed and quota-aware; old validated products remain live until complete verification.

Every benchmark records cold/warm classification, hardware/runtime, corpus hashes, percentile samples, allocations and independent review. A failed target cannot be raised silently.

## Validation and Problems

Problems key to Model Asset ID, Model revision, source hash, artifact key, validator ID/version and optional stable subresource ID. Required findings include malformed GLB, unsupported profile/extension, missing normals/tangents/UVs, non-finite transforms, invalid topology/bounds, excessive costs, broken material/image links, skin/joint/weight errors, unsupported morph behavior, missing or rejected LOD/collision, orphaned override, ambiguous reimport, stale derived product, missing provenance/rights and standalone closure failure.

Every Problem has plain-language impact, stable Locate target, Copy ID, Copy Diagnostic for Agent, relevant setting and an approved fix only when one exists. Diagnostics never include source bytes, filesystem paths, private values or runtime handles.

## Smallest capability gaps in implementation order

1. **`AXMODEL2` canonical document codec and validator.** Stable typed subresource IDs, exact source/recipe/dependency bindings, override targets, tombstones, round-trip and hostile-input limits.
2. **Model semantic inventory and identity reconciler.** DOM-free old/candidate matching, explicit ambiguity, deterministic preview, stable-ID preservation and performance corpus.
3. **Revision-fenced Model authoring session.** Shared UI/agent query-preview-apply-reconcile-close boundary with authentic receipts and canonical inverses.
4. **Atomic Model reimport coordinator.** Project/blob/catalog/source/document/validation transaction and unknown-outcome recovery.
5. **Model runtime materializer.** Compiles exact Model revision plus dependencies/derived keys into disposable renderer/physics inputs without document aliases.
6. **Standalone Model resource closure/packager/opener.** Reachability, rights, dependency ordering, integrity, offline launch and `.axiom2` separation.

Static LOD generation, skin-aware LOD, morph animation, collision cooking and Blender bridge operations are separate capability requests only where approved composition does not satisfy the exact contract. Do not hide those gaps inside the document/session proposal.

## Required verification corpus

- Canonical encode/decode, insertion-order identity, hostile descriptors/accessors/proxies, Unicode, capacity, cycles and alias independence.
- Import/reimport with array reorder, rename, reparent, duplicate names, mesh split/merge, primitive reorder, material replacement, skin topology change, morph add/remove, LOD add/remove and collision replacement.
- Stable-ID preservation and tombstone/non-reuse properties across repeated reimport and Save/Open.
- Ambiguous mapping blocks before mutation; explicit mapping is revision-bound; stale preview rejects.
- Failure injection at every participant prepare/commit/rollback and durable unknown-outcome reconciliation.
- UI/agent parity: identical command produces identical preview digest, receipt and authored bytes.
- Dependency/Used By and deletion repair across Scene, Prefab, Material, Rig, Animation and Physics references.
- Play isolation, stop teardown, context loss/recovery and no apply-back from runtime state.
- Standalone dependency closure, corrupt/missing/substituted payload rejection, offline load and source-package reopen separation.
- Blender round-trip stable IDs plus unavailable-Blender fallback matrix.
- Keyboard, screen reader, 320 CSS px, 200% zoom, RTL, reduced-motion and Problems navigation for the eventual UI.

## Definition of done for the Model editor slice

The slice is complete only when a Model document with stable subresource identities round-trips through `.axiom2`; creator and agent edits use the same revision-fenced session; semantic reimport preserves or explicitly repairs identity; source/authored/derived/runtime ownership cannot be confused; placement yields stable Scene references; Play remains isolated; standalone output packages and verifies every reachable runtime product; Blender round trips are governed; fallback limits are honest; performance/accessibility budgets pass; and every exact candidate has independent approval before production adoption.

