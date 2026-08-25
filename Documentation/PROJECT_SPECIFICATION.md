# Axiom product specification

Status: AUTHORITATIVE PRODUCT SPECIFICATION  
Updated: 2026-08-24

## Product definition

Axiom is a local-first 3D game creation workbench and reusable validated game
runtime. It serves two equal authors:

1. creators working through a readable, forgiving visual editor; and
2. agents working through strict, typed, stable-ID commands.

Both surfaces use the same validated command and immutable receipt boundaries.
Axiom supplies approved reusable code, Asset and Data management, isolated Play,
and deterministic standalone projects that run without the editor but can be
reopened and edited from their separately packaged source.

## Creator information architecture

Project is the transactional container. It is not a fifth authoring workspace.
Creators see exactly four persistent workspaces:

- **Game:** player experience, rules, input, objectives, events, AI, physics
  policy, HUD, audio policy, scene flow, Play, and Build.
- **Scene:** scenes, entities, components, transforms, cameras, lighting,
  environment, terrain, navigation, walkable intent, and placed prefabs.
- **Asset:** source files, Asset library, import/reimport, models, materials,
  textures, audio, rigs, animation, physics products, VFX, prefabs, derived
  products, dependencies, Blender tasks, and fallbacks.
- **Data:** schemas, tables, items, equipment, stats, localization, narrative,
  campaign flags, save profiles, derived values, and durable references.

Every resource header exposes its stable typed ID, Copy ID, validation state,
Find Usages, Locate, and the primary safe action. Asset ID is always visible in
the library, editor, pickers, placement preview, Scene Inspector, Problems, and
receipts so creators and agents can communicate unambiguously.

## Project v2 authority

The portable source format is `.axiom2`. Its canonical manifest owns Project ID,
four domain-root inventories, sorted content-addressed blobs, entry Game/start
Scene, build settings, migration provenance, exact approved capability locks,
journal/checkpoint/recovery metadata, and typed-reference closure.

Legacy `.axiom` packages are dual-read migration input only. A v2-backed
workspace writes only `.axiom2` and must not downgrade during Save, autosave, or
recovery. Candidate state, editor layout, runtime owners, caches, thumbnails,
and build products are excluded from portable authored truth.

## Project lifecycle

- **New** prepares all four domain roots and publishes only after validation.
- **Open** verifies canonical bytes, limits, references, blobs, migrations, and
  capability compatibility before replacing the current Project.
- **Edit** executes a validated domain command through a Project revision fence.
- **Save** coordinates domain prepare/commit and emits one canonical package;
  failure preserves the last valid source.
- **Play** compiles a reachable isolated fork; Stop discards runtime changes.
- **Apply from Play** is explicit, reviewed, revision-fenced, and never automatic.
- **Build** compiles only reachable approved content and publishes transactionally.
- **Reopen source** imports separately packaged source, never editor state
  recovered from a disposable standalone build.

Cross-domain commands prepare every owner, validate the post-command closure,
commit in a declared order, and roll back in reverse on failure. Partial
publication is forbidden.

## Approved capability contribution loop

Agents search the generated approved catalog and compatible open/rejected
requests before proposing code. When approved functions cannot satisfy an
authored command, Axiom records a durable Project requirement with the attempted
command, stable targets, revision, required contract, visible fallback, and
retry policy. Development then follows:

1. **Discover:** prove no approved composition or compatible request suffices.
2. **Research:** compare primary sources and existing engine behavior.
3. **Contract:** define signature, ownership, allocations, complexity,
   determinism, compatibility, fallback, failures, tests, and budgets.
4. **Experiment:** implement only in the isolated candidate area.
5. **Verify:** run correctness, failure, compatibility, accessibility,
   Play/standalone, and performance gates.
6. **Independently approve:** bind reviewed evidence; implementers cannot
   self-approve.
7. **Publish:** atomically generate implementation, facade, catalog, import map,
   allowlist, registry, and evidence outputs.
8. **Adopt:** add the exact contract/version/evidence hash to a Project lock.
9. **Reviewed retry:** recheck revisions and let the creator explicitly resume
   or cancel the original command.

Candidates, failed experiments, approval-only capabilities, and published but
unadopted capabilities cannot execute in a game. Another Project may adopt the
same approved capability without copying its implementation.

## Asset workflow

The Asset workspace combines folders/collections, searchable grid/list views,
Preview, type-specific editor, Inspector, dependencies, Used By, Problems,
imports, tasks, and receipts. Import and reimport are candidate-first:

1. stage owned source bytes;
2. detect type and sub-resources;
3. select a validated recipe or preset;
4. show cost, dependencies, IDs, license/provenance, and replacement effects;
5. validate the complete candidate generation;
6. publish source, catalog, derived products, and Project references atomically;
7. retain the prior validated generation on any failure.

Replace Source preserves Asset ID. Duplicate as New Asset creates a new ID.
Delete requires a Used By review and an explicit replace/remove plan. Derived
products are keyed by source and recipe hashes and are reproducible.

## Scene and system ownership

Reusable physics shapes/materials are Assets; placed bodies/colliders are Scene
components; authoritative gameplay policy belongs to Game; tunable values and
profiles belong to Data; runtime solver state is derived.

Reusable VFX definitions and textures are Assets; emitters are placed in Scene;
Game decides when to trigger them; cosmetic particles never feed gameplay.
Cameras and lights are authored Scene resources, while Game selects camera
behavior and quality policy. Walkable areas are authored Scene intent;
navigation meshes, grids, paths, and dense handles are derived products keyed by
Scene revision, geometry/physics hashes, and agent profile.

## Blender and fallback

The governed Blender bridge supports versioned authenticated tasks for mesh
creation, scene assembly, rigging, skinning, animation, collision, LOD, and
bakes. Round trips retain Asset/node/bone/clip IDs, units, axes, tool versions,
recipes, source/export hashes, and license provenance. Pull is staged and shows
a semantic diff plus affected references before publication.

Without Blender, creators can import GLB/glTF, use primitives and blockout tools,
override materials, generate colliders, map rigs, and edit clip metadata. Axiom
must clearly state that these fallbacks do not provide Blender-equivalent
sculpting, weight painting, or complete keyframe authoring.

## Standalone boundary

Build lowers reachable authored documents into data-only compiled game IR with
exact capability locks. Output contains hashed content, licenses, integrity and
diagnostic reports, and minimum runtime materializers. It does not import Axiom
editor modules, authoring sessions, project-storage owners, candidate state, or
implicit network dependencies. Identical source, locks, settings, and toolchain
produce byte-identical output.

## Usability, safety, and completion

Every workflow provides keyboard access, visible focus, non-color-only status,
plain-language disabled reasons, actionable Problems, consequential
confirmations, undo/redo or an explicit limitation, and retained last-valid
state. Automation additionally requires exact frozen inputs, stable IDs,
bounded queries, machine-classifiable failures, expected revisions, immutable
receipts, and explicit teardown.

A requirement is complete only when specification, validated implementation,
tests, evidence, independent approval, publication, Project adoption,
persistence, creator UI, agent workflow, failure behavior, performance,
accessibility, Play, migration, browser, and standalone acceptance agree.
`../TODO.md` remains the authoritative unfinished-work list.
