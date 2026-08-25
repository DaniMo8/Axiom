# R4 Rig and Animation editor programmer audit

Status: recovery-safe design audit; not an approval, publication, or production change  
Date: 2026-08-24

## Decision

Axiom should present Rig and Animation as one task-oriented Asset workspace while preserving separate durable Asset authorities. A source model, its Rig Profile, Animation Set, optional Retarget Profile, and Game-owned Animation State Graph are related resources, not one mutable object.

The editor must never edit imported GLB bytes in place. It edits an identity-bearing sidecar document, previews an immutable candidate against the published source generation, and publishes through the same revision-fenced command used by agents. Blender pulls and replacement GLBs enter that same candidate/diff path.

The smallest missing production boundary is a DOM-free, revision-fenced **Rig/Animation authoring session** that composes existing approved validators and artifacts while adding stable sub-resource identity. It should expose:

`open exact source + sidecars -> query -> edit candidate -> validate -> preview diff -> explicit atomic apply receipt`

This is not a new animation runtime, GLB parser, asset store, or project transaction system.

## Recovery condition

`npm run catalog:validated:verify` was run before this audit and stopped on the known stale AX-AST-135 evidence for `src/assets/asset-package-rights-evidence.ts`. Consequently this report uses the checked-in catalog and approval ledger only as discovery evidence. It does not regenerate the catalog, register a request, create candidate code, alter evidence, or claim current catalog verification.

## Ownership

| Authority | Primary owner | Durable truth | Must not own |
| --- | --- | --- | --- |
| Imported model/skeleton/skin/clip source | Asset | exact source blob hash, import recipe, source-generation receipt | editor selection, live pose, Scene placement |
| Rig Asset | Asset | stable bone ledger, hierarchy identity, humanoid mapping, reference-pose overrides, constraints, retarget metadata | Game state transitions or Scene entity state |
| Animation Asset | Asset | stable clip/channel/key/event/mask ledger, trim/loop/additive/root-motion policy | state-machine decisions or live playback time |
| Retarget Profile Asset | Asset | source/target rig compatibility contract and mapping policy | baked pose buffers or a live player |
| Animation State Graph | Game | states, parameters, transitions, referenced Animation/Rig Asset IDs | source clips or Scene component instances |
| Animator component | Scene | placed entity plus referenced Rig, Animation, graph and initial-state IDs | duplicated Asset documents |
| Play fork | runtime projection | disposable player, pose, event cursor, transitions and root-motion accumulator | authoring changes unless explicitly reviewed and applied |
| Standalone products | build generation | compiled runtime projection and dependency-complete source/artifact closure | editor-only documents, handles, caches or UI state |

Cross-domain references use stable typed IDs. Names, source indices and array positions are presentation or import observations only.

## Stable identity model

All IDs are immutable, visible in the relevant inspector, searchable, copyable, and represented canonically in receipts. Rename, reorder, trim, source replacement and successful reimport do not change an ID. Duplication creates new IDs. Deleted IDs become tombstones for diagnostics and cannot be silently reused.

| Resource | Required identity and rule |
| --- | --- |
| Rig Asset | `AssetId`; the library-level identity |
| Bone | `BoneId`; scoped by Rig Asset, assigned once and independent of joint index/name |
| Animation Asset | `AssetId`; may reference one compatible Rig or Retarget Profile |
| Clip | `ClipId`; stable through reorder, rename and source range changes |
| Channel | `ChannelId`; binds one `BoneId` plus translation/rotation/scale or an explicit non-bone property path |
| Key | `KeyId`; recommended for authoring selection, move, merge and reimport conflict receipts even if runtime compilation discards it |
| Event | `AnimationEventId`; event name/payload may change without changing identity |
| Mask | `AnimationMaskId`; owns sorted `BoneId -> weight` entries, never display-name keys |
| Retarget profile | `AssetId`; mappings contain source and target `BoneId` pairs |
| State graph resources | existing stable graph/state/transition IDs; clip references use `AssetId + ClipId` |

The durable Rig source map records, per `BoneId`, the last accepted source anchor: source node index/path, normalized name, parent `BoneId`, local rest transform fingerprint, and descendant/skin-use fingerprint. The Animation source map similarly records source animation index/name, time range, affected `BoneId` set and channel fingerprints. Anchors aid matching; none alone is identity.

Existing approved documents do not fully meet this rule:

- `AXANIMASSET1` has stable clip IDs, but tracks use binding strings, masks use joint names, events have no IDs, and channels/keys have no IDs.
- `AXRIG1` stores humanoid mapping and constraints by joint index.
- The approved rig/animation override layer stores joints, clips and masks by indices; only event markers have stable IDs.
- Rebase accepts an equal-count permutation and therefore cannot express insertions, removals, ambiguous matches, split clips or independently reviewed partial preservation.

These formats remain valid approved primitives. The combined editor needs a versioned authoring document or identity adapter above them; it must not reinterpret their indices as durable IDs.

## Source, authored overrides and derived products

The editor displays three explicit layers:

1. **Imported Source** — read-only facts from the exact published source hash: nodes, joints, inverse binds, weights, clips and raw channel ranges.
2. **Axiom Overrides** — durable sidecar edits: presentation names, mapping, limits, reference pose adjustments, trim/loop, root motion, masks, events and compatible retarget links.
3. **Effective Preview** — a disposable composition compiled from exact source generation plus exact override revision.

Every field states its layer. Reset Override removes only that override. Apply Source Value copies a reviewed source value into the sidecar when meaningful; it never changes source bytes. Derived thumbnails, sampled poses, joint palettes, bounds, compatibility results, retarget tables and standalone buffers are reproducible products keyed by source hash, authoring revision, compiler capability/version and quality target.

## Editor architecture

The selected Asset header remains pinned and shows full Asset ID, Copy ID, validation, Find Usages and Locate. The content is one workspace with task tabs:

- **Overview:** source status, Rig/Animation dependency chain, validation summary, compatible Assets, last reimport and primary Preview/Place actions.
- **Rig:** searchable skeleton tree, Bone ID, parent, reference pose, skin influence diagnostics, humanoid mapping, joint limits and source/override comparison.
- **Clips:** clip list with Clip ID, source/effective duration, loop, trim, additive reference, blend, root motion and compatibility.
- **Timeline:** transport, dope sheet/curve lanes, stable channel and event selection, masks, range selection and accessible list equivalents.
- **Retarget:** source/target rig headers, signature compatibility, mapping table, unmapped/ambiguous bones, scale/root policy and representative-pose comparison.
- **Reimport:** exact source-before/source-after/override/effective four-way diff with preserve/remap/drop/conflict decisions.
- **Source & Blender:** connection and task status, Open Source, Send Selection, staged Pull Changes, export/handoff and honest fallback actions.
- **Dependencies / Used By / Problems / Diagnostics:** shared Asset drawer surfaces keyed by full IDs.

Rig and Animation tabs may navigate between related Asset IDs without merging their persistence. Saving one dirty Asset cannot silently publish another.

## Command/session contract

The future shared session should accept only immutable ordinary-data snapshots and exact fences:

- Project ID and revision;
- Asset catalog generation;
- source Asset ID, exact source hash and import-recipe revision;
- Rig/Animation/Retarget Asset IDs and document revisions;
- capability-lock revision;
- requested stable target IDs;
- canonical command ID and operation ID.

Queries return deeply owned projections and never live owners. Mutations update a private candidate only. `preview` recompiles all referential, topology, range and compatibility rules and returns a content-addressed preview ID, ordered Problems, exact before/after diff, affected Scene/Game usages, estimated derived/build work, fallback limitations and whether publication is enabled. `apply` accepts only that preview ID, rechecks every fence, prepares all affected Asset and Project owners, commits atomically, returns one immutable receipt and makes a separately governed undo record. Stale, ambiguous, invalid, cancelled or partially prepared operations publish nothing.

UI buttons and agent commands call this same boundary. Direct JSON remains an Advanced diagnostic/import view, not the primary editor or mutation authority.

## Reimport matching and review

Reimport is deterministic and conservative:

1. Preserve an embedded Axiom sub-resource ID only when unique and type/parent compatible.
2. Otherwise score the complete prior/new corpus using parent identity, normalized name, rest transform, hierarchy neighborhood, skin usage, affected bones, time range and channel fingerprint.
3. Auto-preserve only unique matches above a contract threshold with a sufficient runner-up margin.
4. Present ambiguous, inserted, removed, merged and split resources for explicit mapping.
5. Validate the proposed complete mapping before showing Apply.

The diff must show at least hierarchy, bone/rest/inverse-bind/weight changes, clip/channel/range changes, events, masks, constraints, retarget mappings, derived invalidations, dependencies and Used By. Each override is classified `preserved`, `rebased`, `needs review`, `orphaned`, or `dropped by explicit choice`. Dropping an override requires a separately labelled confirmation. Changed rest pose is never accepted through a generic boolean; the receipt identifies affected Bone IDs and reviewed consequences.

The old published generation remains active through validation and derived compilation. Publication is all-or-none. Rollback restores the entire prior Asset document/source-generation association, never only the UI sidecar.

## Retargeting

Retarget authoring and retarget execution are separate:

- The profile records exact source/target Rig Asset IDs, topology/rest hashes, stable Bone ID pairs, humanoid roles, reference heights, translation policy per chain/root, rotation-space policy, root-motion policy and compatibility Problems.
- Preview compiles a disposable mapping and samples a representative corpus: reference pose, locomotion extremes, root turns, hands/feet and creator-selected clips.
- Runtime/build compilation resolves IDs to dense indices once, validates both exact rig signatures, produces bounded immutable tables, and fails before player mutation.
- Retargeted clips are virtual derived products by default. **Bake as New Animation Asset** is explicit, creates a new Asset ID, records provenance and never overwrites the source clip.

Approved AXRIG1 mapping, constraints, height/scale policy, skeleton signatures, sampling/blending and override runtime can be composed for inspection and same-rig preview. No approved general source-rig-to-target-rig pose compiler was found. That compiler is a genuine future capability request, not something the editor should approximate with joint names.

## Preview and Play isolation

Editor preview owns a private runtime projection keyed by exact candidate revision. It may select/scrub/blend clips, toggle root motion, show bones/mesh/bounds/events and compare source/effective/retargeted poses. It must not:

- advance authoring revisions;
- mutate the active Scene or Game graph;
- consume production event queues;
- write root motion to an authored transform;
- reuse a Play runtime owner;
- persist playback time, pose buffers, selection or camera as Asset truth.

Starting Play forks only published authoring authorities. Dirty candidates are excluded unless the creator explicitly publishes them first. Stop discards the fork. Any proposed Play-to-authoring change returns through the general reviewed apply mechanism.

## Blender round trip

The governed Blender bridge remains preferred for skeleton construction, weight painting, constraints that must be baked, clip/key authoring and source scene assembly.

1. Send Selection exports exact source/sidecar identity metadata and a receipt to a workspace-owned staging path.
2. Blender preserves Asset and sub-resource IDs in custom properties where possible and records its revision.
3. Pull Changes returns source bytes plus a receipt binding prior/current digest, changed IDs, counts and Blender revision.
4. Axiom treats the pull as replacement-source input, verifies readiness and structural/rig rules, computes the ordinary reimport diff, and requires reviewed Apply.
5. Blender never publishes directly to the Asset catalog, Project, Scene, Play or build.

An ID absent from Blender metadata is not reconstructed from its name without the conservative matching review. Duplicate or conflicting embedded IDs block the pull.

## Honest non-Blender fallback

When Blender is unavailable, Axiom should still provide:

- GLB/glTF import and replacement-source reimport;
- skeleton tree, signature, reference-pose and weight diagnostics;
- explicit approved zero-weight/normalization repair into a new candidate source generation;
- humanoid mapping, joint limits and retarget metadata;
- clip rename/trim/loop/speed metadata, root-motion axes, masks and event markers;
- same-rig clip preview, animation graph linking and derived bounds;
- primitives/blockout/collider tools elsewhere in Assets;
- export requirements plus a dependency-complete handoff package for another DCC.

Fallback UI must explicitly say it cannot provide sculpting, weight painting, bone creation/deletion/reparenting, arbitrary inverse-bind editing, full keyframe/curve authoring, constraint baking or equivalent DCC retarget baking. Metadata tracks supported by AXANIMASSET1 must not be presented as a replacement for full skeletal keyframe authoring.

## Persistence and standalone build

The portable `.axiom2` Project remains the only writable authority. It stores/references canonical Rig, Animation and Retarget Asset documents, exact source blobs, import recipes, validation evidence and receipts. Save/Open must preserve every stable ID and tombstone byte-for-byte under canonical encoding. Legacy `.axiom` may migrate once but is never a save target.

Build closure begins at Game and Scene references and includes only reachable published source/artifact generations, rig/animation/retarget documents, state graphs, event schemas and required runtime products. It excludes editor layouts, selections, preview poses/cameras, Blender paths/connection state, source-control paths, import queues, diagnostics caches and dirty candidates. Compilation resolves stable IDs into dense runtime indices while retaining an ID-to-diagnostic map. Standalone startup verifies exact capability locks and product hashes, requires no Axiom editor or Blender, and produces deterministic output for identical inputs.

Required round-trip corpus includes static mesh, skeleton-only, one and multiple skins, multiple roots, 19/24/65/96/1,024-joint boundaries, zero/unweighted vertices, multiple clips, additive/root motion/events/masks, reordered source, inserted/removed bones, changed rest pose, renamed/split/merged clips, ambiguous matches, source/target retarget mismatch, corrupt artifacts, Blender receipt mismatch, fallback-only editing, isolated Play, and offline standalone.

## Approved composition available now

The following checked-in approvals form most of the implementation rather than requiring replacement:

- GLB/glTF parsing, immutable asset import/catalog preparation, validation, skeleton signature and scene skeleton binding.
- AX-ADB-068/069 rig analysis and explicit non-destructive weight repair.
- AX-ADB-070–077 AXRIG1 profile ownership, mapping, constraints, retarget metadata and canonical artifact.
- AX-ADB-036–046 non-destructive rig/animation override layer, stable event IDs, rebase primitive and canonical evidence artifact.
- AX-ANI-001–038 sampling, player, joint palette, blending, bounds, additive/root motion and compiled override runtime.
- AX-ANI-039–042 AXANIMASSET1 clip policy/track sampling and canonical persistence.
- AX-AGR-001–009 Game-owned state graph compilation, runtime, transition port and persistence.
- AX-PRJ-064/065 and AX-PRJ-103/104 journaled state-graph and Animation Asset Project persistence.
- AX-PLY-032/033 Animation State Play owner and the general isolated Play/fork/review architecture.
- approved Blender patch preview/commit, readiness assessment and pool workbench validation as narrow bridge primitives.
- approved Asset package, provenance/rights, transactional import and deterministic standalone foundations.

## Smallest capability gaps

In priority order:

1. **Stable Rig/Animation authoring document and identity adapter.** Add Bone, Channel, Key, Event and Mask IDs and convert existing index/name-addressed approved artifacts only at bounded compile edges.
2. **Revision-fenced combined authoring session.** Shared query/edit/preview/apply command boundary with atomic multi-Asset receipts, Problems and undo integration.
3. **Semantic reimport planner.** Complete conservative old/new matching, ambiguity review, insertion/removal/split/merge support and per-override disposition; existing equal-count permutation rebase remains a low-level apply primitive.
4. **General retarget compiler.** Exact source/target signature and Bone-ID mappings to immutable dense runtime tables, representative-pose verification and optional explicit bake-as-new-Asset.
5. **Generic Blender task/receipt adapter.** Generalize the narrow pool/patch path without granting Blender publication authority.
6. **Rig/animation runtime-build projection.** Dependency-complete compilation from stable authoring IDs to dense standalone indices with deterministic product keys and diagnostic reverse mapping.
7. **Accessible combined editor projection.** Virtualized skeleton/timeline, list equivalents, stable focus after edits/reimport, contextual accessible names and the shared resource header.

Each gap must follow discover -> research -> contract -> experiment -> verify -> validate -> adopt. Until independent approval and exact Project adoption, the honest fallback is the existing separate Rig Profile, override, Animation Asset, state-graph, Blender workbench and Asset reimport surfaces. Approval alone must not retry a blocked creator command; the originating revision-fenced command must be re-previewed and explicitly resumed.

## Acceptance gates

- Stable IDs survive rename, reorder, Save/Open, reimport and deterministic standalone compilation.
- No UI or agent path can publish outside the shared command session.
- Imported bytes are unchanged unless an explicit replacement/repair publishes a new source generation.
- Reimport ambiguity never auto-resolves; stale review and mixed revisions publish nothing.
- Editor preview and Play have distinct owners and neither changes authoring truth.
- Retarget compilation rejects signature/mapping drift before pose/player mutation.
- Blender loss or receipt mismatch preserves the published generation and supplies an honest fallback.
- Keyboard-only and screen-reader users can select bones, clips, channels, events and masks, copy IDs, inspect Problems and complete review/apply.
- Representative cold/warm editor queries, large skeleton/timeline virtualization, preview sampling, reimport planning and runtime compilation have declared percentile budgets before approval.
- `.axiom2` round-trip is canonical; standalone output is deterministic, offline, independent of Axiom/Blender and contains no dirty/editor-only authority.

