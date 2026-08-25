# Asset workspace specification

Status: Approved rewrite direction  
Version: 1.0.0

## Purpose and layout

Assets is Axiom's most detailed non-viewport workspace. It has three resizable panes:

```text
Folders and Collections | Asset grid or list | Preview and Inspector
Bottom drawer: Dependencies | Used By | Imports | Problems | Metadata
```

Built-in collections are All Assets, Favorites, Recent, Imported, Modified, Needs Attention, Unused, and Trash. Type collections cover Models, Materials, Textures, Rigs, Animations, VFX, Audio, Prefabs, Physics, and Other. Folders are metadata rather than physical-path identity, so moving an asset cannot break a reference.

## Asset identity contract

The selected asset header remains visible while scrolling and always shows:

```text
Hero_Run
Animation Clip · Validated
Asset ID  8f32…a91c  [Copy]
Source    hero_character.glb
```

- Full Asset ID appears on focus/hover and in Metadata.
- Copy reports “Copied Asset ID”.
- Search matches full or partial Asset ID.
- Pickers show thumbnail, name, type, short ID, and validation.
- Rename, folder move, reimport, and source replacement preserve Asset ID.
- Duplicate as New Asset creates and announces a new ID.
- Find Usages and Locate are available from the header and context menu.

This visibility is mandatory because Asset ID is the unambiguous shared language between a creator and an agent.

## Browser, search and bulk work

Search covers name, Asset ID, tag, folder, source filename, clip/material/bone names, dependencies, users, and validation text. Filter chips cover type, validation, source kind, modified state, used/unused, favorite, tag, size/budget, license, rig/animation/collision capability, and compatible profile. Searches can be saved as smart collections.

Smart collections store stable collection identity and a normalized query definition, never a copied Asset-ID result list. Create, rename, update, duplicate and delete use the same validated command for creators and agents. Delete affects only the saved query. Resolution records the exact catalog generation and deterministically sorted matching Asset IDs. The saved definitions round-trip as editor organization metadata and are not supplied to Play or standalone runtime owners.

Grid cards show thumbnail/waveform, name, type, favorite, validation, source/link, and reimport state. List view adds Asset ID, folder, tags, source, used-by count, size, modified time, and import status with sortable, resizable columns.

Bulk actions include tags, folder, favorite, validate, reimport, preset, thumbnails, usages, export, trash, restore, and cost comparison. An unavailable bulk action explains which selected assets prevent it.

Every bulk mutation has a separate read-only review. The preview fences the exact requested Asset IDs, selection digest, catalog generation, and organization revision, and categorizes records as Ready, Already in requested state, Skipped, Blocked, or Needs review. Apply accepts only that preview ID; selection, query, catalog, or organization drift rejects without partial mutation. Repeated apply cannot replay work. Atomic organization actions change all Ready records or none and report exact changed and unchanged IDs.

## Import and reimport

Import is staged: choose or drop files; detect types; review proposed asset grouping; select a preset; preview validation and estimated runtime cost; publish; then reveal created assets and issues. Presets include Character, Environment Prop, Modular Environment, Animation Only, Texture/UI, Audio, VFX Flipbook, and Custom. A persistent import queue performs thumbnails and derived work without blocking editing.

Reimport shows mesh, material, skeleton, clip, collision, metadata, dependency, and used-by differences. The prior validated generation remains live until the candidate passes. Reimport preserves Asset ID, reports affected overrides/scenes, and permits rollback. Replace Source and Duplicate as New Asset are separate commands.

The first approved bulk content slice is deliberately narrower than that completed design. It validates current published model/scene GLB sources without mutation, exports independently owned exact source bytes only as **Selected Files**, and applies reviewed replacement bytes sequentially with `atomic: false`. Each failed replacement keeps that asset's prior published source; earlier successful replacements are not rolled back. Dependency-complete packages, persistent validation evidence, confirmation/change-target controls, reimport diffs, durable project/catalog coordination, and true all-or-none batch rollback remain required before the broader workflow is complete. Asset Selected Files export is never presented as Game Build or standalone export.

The creator bulk review now matches replacement files in governed order: embedded Axiom Asset ID, exact recorded source filename, then a unique case-insensitive normalized source filename. Display-name matches require confirmation; ambiguous, duplicate-target, incompatible, unmatched, and outside-selection IDs are blocked. Current automatic apply proceeds only when every selected asset has one exact ready match. GLB identity may be stored as `extras.axiom.assetId`, `extras.axiomAssetId`, or `extras.axiom_asset_id` on the root, scene, or node; all occurrences must agree.

The approved reimport review now shows the visible stable Asset ID and read-only before/after GLB facts for source bytes, meshes, materials, skeletons, and animation clips. It states that identity and dependency links are preserved and that the prior validated version remains active until publication. Collision, metadata, scene-usage, and editor-override comparisons remain explicitly labelled unavailable rather than inferred; these require their own governed authorities before the full reimport-diff design is complete.

Asset Package export is distinct from Selected Files and Game Build. Its plan fences the catalog generation and exact source/artifact identities, expands required dependencies deterministically, orders dependencies before consumers, uses stable Asset IDs for collision-free package paths, and applies an explicit aggregate byte budget. Preparation copies and hashes every source; an independent verifier rechecks canonical manifest shape, plan identity, topology, containment, bounds, and every payload hash before the browser receives one package. `AX-AST-130` is the only approved opening boundary: it repeats complete verification before returning owned manifest records and source bytes, so consumers never parse offsets or trust caller-owned storage. The current package is still not a reopenable interchange contract: destination identity policy, import/migration, derived runtime products, and transactional destination adapters remain required.

Provenance and license truth is a separate revisioned Asset manifest keyed by stable Asset ID and exact source hash. It records origin, creator, optional HTTPS/URN source reference, license kind/expression, attribution, redistribution permission, and modification permission without host paths or timestamps. `AX-AST-134` creates a deterministic package-rights projection and blocks publication when provenance is absent or stale, the license is unknown, redistribution is forbidden, or third-party attribution is missing. SPDX-shaped expressions are syntax-fenced but are not legal interpretation; custom and proprietary terms remain human-authored declarations. `AX-AST-135` binds complete redistribution-ready records and their provenance revision to the exact package hash, plan ID, stable Asset IDs, and source hashes. `AX-AST-136` independently verifies that canonical binding before import or build consumers rely on it. Both asynchronous boundaries snapshot caller package bytes once before verification and hashing; verification also snapshots evidence bytes before decode, preventing caller mutation between awaited checks from changing the authority being evaluated.

Package import begins with a read-only identity plan, not writes. `AX-AST-137` opens and verifies the package, preserves each stable Asset ID when it is free, reuses an existing ID only when source, recipe, artifact, and mapped dependencies are identical, and rejects every true collision until the creator or agent supplies an explicit unused stable-ID remap. Dependencies are rewritten through that same reviewed map. `AX-AST-138` fences destination generation and import/reuse preconditions immediately before publication. `AX-APP-501` then verifies the exact package rights evidence, reopens the exact package, owns every staged source byte and mapped catalog record, verifies dependencies against the destination plus import set, and prepares source and catalog owners before any write. `AX-APP-502` publishes catalog then sources through the shared two-owner transaction and reverses the catalog publication if source publication fails; both participant commits must themselves be failure-atomic. Its `AXASSETPACKAGEIMPORTCOMMIT1` result is immediate commit evidence, not the durable receipt; callers create the rights/package-bound `AX-AST-139` receipt after success. `AX-APP-503` cancels uncommitted staging source-first. Concrete durable-store adapters and format migrations remain required beyond this destination-neutral transaction boundary.

The creator package-import surface is review-first and keyboard operable. It shows every full package Asset ID, preserved or remapped destination ID, identical reuse versus new import, included dependency IDs, and independently verified rights state. Unresolved collisions create labelled explicit-remap fields; missing or rejected rights, unresolved identities, stale review state, and an unavailable durable transaction adapter each appear as a plain-language disabled reason. Apply is unavailable until all gates pass, rechecks the exact destination generation, and delegates to the same transaction boundary used by agents rather than mutating catalog or source state in the UI.

Every successful transactional import must publish one durable `AXASSETPACKAGEIMPORTRECEIPT1`. `AX-AST-139–142` bind its identity to the exact package and rights-evidence hashes, package plan, exact catalog generation outcome, unique package-to-destination Asset ID mapping, imported versus identical-reuse outcomes, and source/catalog commit tokens. A real import advances exactly once; an identical-reuse-only review preserves the generation. Canonical decode recomputes the receipt identity, and verification requires the original package and rights evidence bytes. The receipt contains no runtime owner, host path, timestamp, or UI state.

The production adapter now composes `AX-ADB-090–095`, `AX-PRJ-135`, and `AX-APP-501–503`. All new live sources and derived catalog records stage as one dependency-first manager batch, while all durable project Asset entries, blobs, and canonical receipts stage as one workspace revision. The workspace commits first and exposes an inverse token; if the live batch cannot publish, that exact durable revision is reversed. Save/Open tests verify imported source bytes and receipt collections, and identical-reuse-only imports append evidence without inventing a live catalog generation.

## Editors by type

- **Model:** orbit preview, wireframe, normals, bounds, LOD, skeleton, collision, nodes, submeshes, materials, axes, scale, tangents and optimization.
- **Material:** lit shapes/models, texture slots, base color, metallic, roughness, normal, emissive, alpha, ORM packing, inheritance and GPU cost.
- **Rig:** skeleton tree, signature, root, humanoid map, reference pose, joint limits, retarget profile and compatible assets.
- **Animation:** clips, timeline, loop/speed, root motion, trim, events, masks, bounds, compatible rigs and state graph link.
- **Physics:** collision preview, primitive/hull/mesh policy, physical material, generation, convexity/complexity warnings and test-drop preview.
- **VFX:** emitter preview/scrub, spawn, lifetime, shape, motion, material, color/size curves, bounds, sorting, budget, quality tiers and Place in Scene.
- **Audio:** waveform, loop/trim/gain, spatial defaults, loudness, duration, channels, captions/localization and streaming policy.
- **Prefab:** mini hierarchy, exposed properties, nested dependencies, variants and isolated prefab editing.

Primary settings are task-focused. Secondary settings use More. Raw documents, UUID internals, derived keys, numerical diagnostics and engine evidence live under Advanced/Diagnostics.

## Dependencies and placement

Dependencies answers what the asset requires. Used By answers what editing or deleting it can affect. Both support tree/list views, search, navigation, validation, and Copy ID. Delete opens dependency review with Cancel, Replace References, Move to Trash, and only governance-permitted destructive choices.

Drag targets are typed:

- model, prefab, VFX, or audio → Scene viewport;
- material → visible mesh or material field;
- animation → animation component/state graph;
- physics asset → collider field;
- audio → audio source;
- texture → material slot.

Invalid targets explain the incompatibility. Successful scene placement creates an entity referencing the Asset ID in one undoable validated transaction.

## Blender and fallback

The Source tab reports Blender connection/version, source path, last sync, Open Source, Send Selection, Pull Changes, and Reimport. Tasks include model/UV editing, rigging, animation, collision, LODs and baking. Pull Changes always enters the normal staged diff and validation path; Blender never publishes directly.

When Blender is unavailable, offer material overrides, primitive collision, rig profiles, clip trim/metadata, supported LOD/cache generation, replacement GLB import, a handoff package, and concise GLB export requirements for another DCC. Missing Blender blocks only operations that truly require it.

## Validation

States are Valid, Valid with Warnings, Invalid, Pending, Source Missing, and Modified Since Validation. Validation runs after import, reimport, and meaningful edits. Each Problem states why it matters, affected sub-resource, runtime/performance impact, Locate, validated automatic fix when available, relevant setting, documentation, and Copy Diagnostic for Agent.

Validation evidence is editor-owned durable evidence, never asset source or runtime truth. Each record is keyed by stable Asset ID, exact source hash, artifact key, validator ID, and validator version. Save/Open round-trips the canonical evidence section. A changed source or artifact key immediately projects as Not validated while retaining historical evidence for audit. The current approved executor records structural GLB results from AX-AST-020; richer image/GPU/profile validators and Problems integration remain separate required evidence.
