# R9 Blender content-pipeline UX design

Status: recovery-safe product research only; not an approval, implementation, evidence, or production contract  
Role: senior game-editor UX/UI design review  
Date: 2026-08-24

## Outcome

Axiom should present Blender as an optional governed authoring tool inside the Asset
workflow, not as a second editor authority and not as a folder watcher. The creator
journey is:

```text
Asset -> choose an exact Blender task -> work in Blender -> authenticated result
      -> stage owned outputs -> inspect diff and affected uses -> validate
      -> explicitly publish one Asset generation -> optionally place/use it
```

At every step the interface distinguishes:

- **Published in Axiom**: the validated Asset generation currently used by Scene,
  Game, Play, and Build;
- **Source in Blender**: editable DCC state, identified by task and source digest;
- **Staged candidate**: immutable returned bytes and metadata awaiting review;
- **Derived products**: collision, LOD, bake, or optimized products tied to exact
  source, recipe, tool, and capability versions;
- **Runtime projection**: disposable Play/preview state that is never pulled back.

Blender cannot publish, edit `.axiom2`, replace a stable ID, or silently update a
Scene. Axiom keeps the prior published generation live until the complete candidate
passes review and the creator explicitly accepts it. UI actions and agent actions use
the same authenticated task, query, preview, publish, reconciliation, and receipt
boundaries.

## Where this appears

Blender is not a fifth workspace. It appears in three connected Asset surfaces:

1. **Source tab** in each compatible Asset editor for the current source relationship,
   task actions, sync state, and staged change review;
2. **Content Jobs drawer** shared by Asset Library and editors for active, interrupted,
   completed, and failed work across multiple assets;
3. **Blender Setup** under Project tools for installation, compatibility, connection,
   authentication, diagnostics, and fallback/handoff configuration.

Scene assembly initiated from Blender still returns reusable source content to Asset.
Placing returned models, Prefabs, cameras, lights, colliders, or markers into a Scene
is a separate typed Scene review. Blender object collections never become Scene
authority by merely sharing names or positions.

## Persistent status model

The global status control uses text, icon, and accessible status—not color alone:

| State | Creator wording | Available next action |
|---|---|---|
| Not set up | Blender is optional and not connected | Set up Blender / Use fallback |
| Checking | Checking Blender and bridge compatibility | Cancel check |
| Ready | Blender 4.x · compatible bridge · authenticated | New task |
| Update required | Blender works, but the Axiom add-on is incompatible | Review update |
| Connection lost | A current task may still be recoverable | Reconnect / Inspect job |
| Busy | Blender is working on N named tasks | View Jobs |
| Attention | A result, conflict, or recovery decision needs review | Review issue |
| Offline handoff | Tasks are packaged for another computer or artist | Export/Open handoff |

The popover shows Blender version, bridge/add-on protocol version, connection scope,
authenticated session state, current Project, last successful exchange, and a **Copy
connection diagnostic** action. Host paths, ports, secrets, session tokens, and raw
stack traces remain under explicitly disclosed local Diagnostics and are excluded from
ordinary copied support text.

Setup never claims that process discovery is authentication. A connected process can
still be incompatible or unauthenticated. A successful compatibility check does not
authorize a task, and task authorization is one-use and Asset-bound.

## Setup and onboarding

The setup experience is a short, resumable wizard:

1. **Choose workflow**: Connected Blender, Offline handoff, or Axiom-only fallback.
2. **Check installation**: supported Blender range and platform; never launch or modify
   Blender without the creator's action.
3. **Install or update add-on**: show exact Axiom add-on version, protocol range,
   package hash, permissions, and install instructions. Manual installation remains
   available.
4. **Connect and authenticate**: explain the local connection in plain language,
   request the minimum scope, and confirm Project identity without exposing secrets.
5. **Verify round trip**: create a disposable verification task, confirm units/axes,
   stable custom-property support, task/error receipts, and owned result transfer. It
   creates no Project Asset.
6. **Finish**: show supported operations and the honest fallback list.

Each step has Back, Save and Exit, Copy instructions, and Troubleshoot. The wizard can
be completed without drag/drop or a mouse and restores focus after Blender returns.
It never requires the creator to understand ports, JSON, glTF extras, or hashes to
finish, while Advanced reveals those facts for diagnosis.

## Asset Source tab

The sticky Asset header remains the identity anchor:

```text
Hero Character · Model · Valid with warnings
Asset ID  8f32...a91c  [Copy]  Published generation 18
Source: Blender task source · Source changed since generation 18
```

The Source tab contains:

- connection and compatibility status;
- source kind, source digest, editable-source availability, and license/provenance;
- Blender/add-on/exporter versions, protocol, units, axes, recipe, and last successful
  published receipt;
- **Open Source**, **Send Selection**, **New Blender Task**, **Pull Result**, and
  **Review Staged Changes**;
- source/Axiom state comparison: In sync, Blender changes pending, Axiom metadata
  changes pending, both changed, staged candidate, conflict, source unavailable, or
  recovery needed;
- task history scoped to the Asset and stable subresource IDs.

`Open Source` says what will open and which Project/Asset the task is bound to. It
does not imply that the `.blend` file is Axiom truth. If a source is absent, the action
becomes **Create Blender working copy** or **Export handoff**, with an exact review of
the bytes and licenses included.

## Creating and sending a task

**New Blender Task** opens an intent-first task builder. Task types are grouped by
creator outcome:

- Model: edit mesh/UVs, set origin/scale, assemble nodes, author LOD source;
- Material: author source materials/textures, assign material slots, bake supported
  texture products;
- Rig/Skin: create/edit armature, map bones, skin/weight, inspect deformation;
- Animation: create/edit source clips, export selected clips, review root/source
  motion and compatible rig;
- Scene assembly: assemble an Asset/Prefab source hierarchy, sockets, markers,
  cameras/lights where the interchange contract supports them;
- Collision: create/edit collision meshes or convex source parts;
- Derived output: LOD, texture bake, collision bake, or another explicitly supported
  recipe.

The task review shows full Asset ID, selected node/bone/clip/material/shape IDs,
published generation and digest, exact allowed outputs, expected units/axes, recipe,
tool compatibility, destination policy, expiry, and fallback. A task can target one
Asset or an explicit set of compatible Assets. Multi-Asset tasks show each Asset in a
table and state whether publication will later be per-Asset or one coordinated atomic
transaction; the UI never imply atomicity that the publisher cannot provide.

The primary action is **Send Task to Blender**. If Blender is busy, creators may queue,
open now, or package for later handoff. Queue order is visible and adjustable before a
job starts. Sending creates an immutable task receipt and does not dirty authored
Asset state.

## Jobs, progress, and history

The Content Jobs drawer is persistent across navigation. Its compact row shows task
name, Asset names plus short IDs, phase, determinate progress when trustworthy, elapsed
time, and one next action. Expanded detail shows:

```text
Queued -> sent -> acknowledged -> editing externally -> exporting -> transferring
       -> staged -> validating -> ready for review -> published / rejected / failed
```

“Editing externally” is indeterminate unless Blender reports a bounded operation.
The UI does not invent percentages. Closing Axiom or losing connection records the
last confirmed phase; it never turns an uncertain job into success or failure.

Job actions include View Assets, Open/Focus in Blender, Pause queue, Cancel unstarted
task, Request cancellation, Review result, Retry as New Task, Export handoff, Copy Task
ID, Copy diagnostic, and Remove from visible history. Removing a row changes only local
presentation; durable receipts and published history remain.

History filters cover Project, Asset ID, type, state, Blender/add-on version, creator
or agent actor, date, and receipt ID. Retrying always creates a new one-use task bound
to current revisions. **Retry** never replays a result or silently accepts prior bytes.

For a multiple-Asset job, the summary names exact outcomes: 3 staged, 1 returned an
error, 1 timed out. Each Asset retains its prior published generation. A future atomic
multi-Asset publisher may offer one coordinated accept only when its preview proves
the complete set; otherwise reviews and receipts remain explicitly per Asset.

## Staged pull review

When a success result arrives, Axiom snapshots and verifies it before showing
**Changes staged—not published**. The review is a full Asset reimport candidate, with
four panes:

```text
Asset/subresource tree | before/after viewport or timeline | selected diff Inspector
Bottom: Summary | Changes | Used By | Validation | Cost | Provenance | Problems
```

The header shows Task ID, full Asset ID, base and candidate generation/digest, source
tool/exporter versions, units/axes, validation status, and candidate expiry/retention.
Tabs and counts distinguish Added, Removed, Changed, Renamed, Unchanged, Conflicts,
Unmapped, Unsupported, and Not compared. Rename is recognized only by stable identity,
never guessed from a name.

Each diff row shows stable typed identity and why the match was made. Relevant kinds
include Asset, node, mesh/primitive, material and slot, texture/product, rig, bone,
skin binding, animation clip/channel/event marker, collision shape, LOD, bake product,
Prefab node/occurrence, camera/light source item, and recipe. Missing IDs, duplicates,
cross-Asset IDs, or incompatible kinds block publication. Full IDs are copyable.

The visual comparison supports side by side, overlay, flicker-free Before/After,
wireframe, normals, UV/material views, skeleton and weight/deformation overlays,
animation scrub, collision overlay, LOD comparison, bounds/pivots, and cost changes
where lawful authorities exist. An unavailable comparison says **Not available in
this version**; it is never inferred from screenshots or names.

The affected-reference report groups impact by Asset Dependencies, Scene instances,
Game references, Data links, Prefab variants/overrides, Play/Build readiness, and
standalone products. Every row offers Open, Locate, and Copy ID. It distinguishes
“reference remains valid but result changes” from “reference breaks or needs mapping.”

## Conflicts and decisions

A conflict occurs when the base revision/digest changed, both Axiom-owned metadata and
Blender source changed incompatibly, correspondence is ambiguous, a returned stable
ID is missing/duplicated, a dependent override cannot rebase, or required capability/
license evidence differs.

The review never offers a generic “Keep mine/theirs.” Decisions are typed:

- preserve the published subresource and reject the returned row;
- accept returned source facts while preserve Axiom-owned metadata;
- explicitly map an old stable subresource ID to one compatible returned item;
- create a fresh ID for a genuinely new item;
- replace a reference with a selected compatible stable ID;
- retain a removed item only through an approved source/derived-product policy;
- return to Blender with a new task containing exact Problems;
- reject the entire candidate.

Identity mapping cannot coerce unlike kinds, reuse one destination twice, or infer by
array index/name. The interface shows how each resolution affects Scene instances,
variants, clips, material slots, collision bindings, and derived products. Revision or
dependency drift invalidates the review and offers **Refresh Review**, never automatic
rebase or publication.

## Accept, reject, undo, and recovery

**Publish Changes** is enabled only when authentication, identity, compatibility,
validation, provenance/license, reference closure, performance budget, current
revision, and publisher availability pass. The final confirmation lists the exact
changed stable IDs and whether old derived products become stale. Publication is one
reviewed transaction and returns a durable receipt. The prior generation remains
recoverable according to Asset retention policy.

**Reject Candidate** leaves the published generation unchanged and asks whether to
retain staged bytes for investigation, package feedback for Blender, or discard the
candidate under disclosed retention policy. Rejecting does not delete the `.blend`
source. Undo is a new validated transaction using receipt/inverse authority; it does
not rewind Blender or mutate original source bytes.

After crash, timeout, disconnect, or uncertain commit, the job opens in **Recovery
needed**. Axiom reconciles durable task, journal, candidate, Asset generation, and
publication receipts. It can report only Verified prior generation, Verified next
generation, Result staged, Task failed before staging, or Ambiguous—do not edit. The
creator may then Resume review, Open published result, Retry as New Task, Export
diagnostic/handoff, or Escalate. No button blindly reruns apply.

Wrong version, corrupt/partial export, digest mismatch, incompatible skeleton, missing
texture, inaccessible source, timeout, and Blender crash each retain a specific Problem
and lawful recovery action. An authenticated error receipt is visible as failure
evidence but never appears as a candidate.

## Content-kind expectations

### Models and materials

Model review preserves Asset and node/mesh/primitive/material-slot identities and
compares geometry facts, hierarchy, transforms, bounds, axes, scale, topology-derived
costs, UV sets, normals/tangents, morphs, LOD and collision bindings. Material review
shows stable slot/material identities, textures, parameters, alpha mode, color space,
packing, shader compatibility, estimated residency and Used By impact. Blender may
author source facts; Axiom retains ownership of supported material overrides and
runtime policy. A source bake is not current until its exact recipe and bytes validate.

### Rigs, skinning, and animation

Rig review shows stable Rig/Bone IDs, parent hierarchy, rest/reference pose, skeleton
signature, humanoid/semantic mapping, constraints supported by interchange, and
compatible Assets. Skin review shows bound mesh/skin identities, influence limits,
unweighted vertices, deformation checks, and mapping conflicts. Names and bone order
are presentation, not identity.

Animation review shows stable Clip IDs and supported channel/marker identities,
duration, sample rate, loop/source motion facts, affected rig signature, missing tracks,
bounds and start/mid/end visual comparison. Axiom-owned clip metadata, masks, events,
state graphs, and Game behavior are not overwritten by Blender unless a distinct
reviewed contract owns that field. Incompatible skeletons block; they are never treated
as renamed rigs.

### Scene assembly

A Blender collection may return a Model/Prefab source hierarchy with stable node IDs,
sockets, supported markers, source camera/light facts, and dependencies. The review
separates reusable Asset structure from proposed Scene placement. **Publish Asset** and
**Place in Scene** are separate commands. Scene placement shows exact Asset/Prefab ID,
active Scene and parent Entity IDs, transforms, typed components, affected references,
and one undoable receipt. Walkable intent, gameplay triggers, authoritative physics
policy, AI, and Data values remain in their owning Axiom workspaces.

### Collision, LOD, and baked products

Collision source meshes/parts preserve stable Shape IDs and show complexity,
convexity, transform, binding, physical-material compatibility, and affected Scene
colliders. LOD review shows stable LOD IDs, thresholds/policy ownership, mesh bindings,
screen/cost estimates, and weight/morph/rig preservation. Bake outputs show stable
product identity, exact source/recipe/tool/capability/platform inputs, byte hash,
validation, cost, and stale/current state.

Generated products never silently replace authored source. Cancellation/failure keeps
the prior verified product. A newer source revision marks dependent products stale and
offers an explicit regenerate task; it does not auto-run Blender or publish a partial
set.

## Honest no-Blender and handoff paths

When Blender is unavailable, each blocked action says **Requires Blender or another
compatible DCC** and immediately offers the useful lawful alternative:

- direct GLB/glTF import or reviewed source replacement;
- primitives and blockout Assets;
- material overrides and texture-slot assignment;
- primitive/compound collider creation and approved collider generation;
- rig-profile mapping and compatible-rig inspection;
- clip trim, loop, speed, event, mask, and metadata editing;
- supported LOD/cache/derived-product generation;
- Asset/Prefab assembly from existing compatible Assets;
- isolated preview, validation, typed Scene placement, and dependency review;
- export a content handoff package with manifest, full stable IDs, source bytes,
  requirements, units/axes, licenses, Problems, recipes, and expected return contract.

Axiom-only fallback does **not** claim sculpting, vertex/topology editing, UV authoring,
weight painting, full rig creation, full keyframe authoring, arbitrary Blender-node
material authoring, specialist collision decomposition, or arbitrary bake equivalence.
If an approved runtime materializer is absent, the UI says whether authoring can be
saved but Play/Build is blocked, or which explicitly documented fallback will ship.

Offline handoff is first-class. **Export Handoff** reviews every included Asset and
subresource ID, dependency/source byte, recipe, license, size, and privacy field. The
return flow is **Import Handoff Result**, which authenticates/verifies the task/result
where supported and always enters the same staged review. A returned filename or email
attachment is never sufficient identity or authority.

## Problems and support

Every Blender/content Problem includes severity, phase, Project/Asset/subresource and
Task IDs, plain-language cause, why it matters, published-versus-staged impact, Locate,
Open Asset/Job, Copy ID, Copy diagnostic for agent, documentation, and a lawful action.
Problems distinguish creator-fixable content, compatibility/setup, transient transport,
candidate validation, reference conflict, performance, provenance/license, and
ambiguous recovery.

Automatic Fix appears only when an approved command owns and reviews the exact repair.
“Open in Blender,” “retry,” “map identity,” and “accept candidate” are never styled as
automatic fixes. Copy diagnostics redact secrets and host paths by default and disclose
exactly what will be copied.

## Accessibility, responsive behavior, and quality of life

- Keyboard order follows status/header, task actions, job list or diff tree, visual
  comparison controls, Inspector, tabs, Problems, then final review actions. Skip links
  jump to Jobs, Changes, Preview, Inspector, and Problems.
- Trees/tables expose role, depth, expanded/selected/conflict/validation state, stable
  identity, owner, and Problem count. Virtualization retains accessible position,
  selection, search, and focus.
- Every viewport, timeline, skeleton, weight, UV, collision, and LOD interaction has a
  searchable list/table or labelled numeric-control alternative. Drag/drop is optional.
- At 200% zoom and narrow width, the layout becomes one primary pane plus labelled
  drawers; the sticky header retains full typed ID access, status, Problems, and the
  primary next action. No horizontal page scroll is required for ordinary controls.
- Progress changes, arrivals, failures, and recovery states use polite announcements;
  consequential dialog headings receive focus and dismissal restores the invoking job.
- Focus never moves merely because Blender reports progress. A new candidate produces
  a non-blocking announcement and badge.
- Before/After, conflicts, validation, stale state, identity, and ownership use text,
  icon, and pattern in addition to color. High contrast and forced-colors remain usable.
- Reduced-motion mode disables decorative model transitions and auto-playing animation;
  previews start paused. Scrubbing and explicit playback remain.
- RTL mirrors navigation and Inspector order, but canonical IDs, axes, transforms,
  timelines, hashes, and source notation retain documented direction.
- Long tasks can be backgrounded; creators may continue editing unrelated Assets.
  Project switch explicitly asks whether to keep watching, detach view, or cancel
  unstarted tasks. It never retargets a task.

Quality-of-life features include recent tasks, saved task presets with visible values,
favorite Blender actions, batch compatibility preflight, synchronized Axiom/Blender
selection where authenticated, Frame Selected, breadcrumbs, Copy all affected IDs,
saved diff filters, cost-delta sorting, Compare with published, pin/solo/hide, deterministic
Reset Preview, and **Send Problems to Blender** as a reviewed new task. Presets store
intent and settings, not mutable Asset selections, secrets, or hidden publication rules.

## Shared UI/agent boundary

Every task and authored mutation follows the same non-DOM sequence:

```text
query immutable Project/Asset/source/bridge authority
-> prepare exact authenticated one-use task or revision-fenced preview
-> perform external work without publication authority
-> snapshot and verify result into an immutable staged candidate
-> show diff, references, blockers, fallbacks, and stable IDs
-> explicit publish using the exact preview identity
-> durable receipt or unchanged failure
-> reconcile uncertain outcomes; never blind-retry
```

An agent may request a missing Blender/content capability through Axiom's governed
capability lifecycle, but candidate code cannot enter the bridge, Project, Asset,
Play, or Build before independent approval, publication, and exact Project adoption.
Adoption does not automatically resend, pull, publish, or retry an originating task;
the creator or agent reopens a current review against current revisions.

## Required acceptance evidence

This design is complete only after implementation proves at minimum:

1. real supported Blender versions negotiate protocol/add-on compatibility and carry
   complete stable Asset/node/bone/clip and applicable material/shape/LOD/product IDs
   through Blender custom properties and glTF round trip;
2. UI and agent paths produce identical tasks, staged candidates, diffs, blockers,
   commits, receipts, rejection, reconciliation, and reviewed retry behavior;
3. model, material, rig, skin, animation, source-assembly, collision, LOD and bake
   corpora preserve identities across rename/reorder and reject missing, duplicate,
   cross-kind, cross-Asset, incompatible, stale, and ambiguous returns;
4. pull diff and affected-reference reports cover Asset dependencies, Scene instances,
   Prefab variants/overrides, Game/Data links, Play/Build and standalone reachability;
5. unavailable, wrong version, authentication failure, expiry, replay, crash, timeout,
   partial/corrupt export, missing dependency, incompatible skeleton, disconnect at every
   phase, journal failure, Project switch, and restart recover without partial publish;
6. the prior validated generation and derived products remain usable through every
   cancellation, rejection, validation, allocation, publication, rollback, and recovery
   failure point;
7. multi-Asset jobs report exact per-Asset outcomes and only claim atomic publication
   when a coordinated publisher proves all-or-none behavior;
8. job/diff performance meets measured P50/P95/P99 and memory budgets for representative
   tiny, ordinary, and large GLBs, identity inventories, animations, textures, and
   multi-Asset batches without freezing unrelated editing;
9. keyboard-only, screen-reader, high-contrast, reduced-motion, RTL, narrow layout, and
   200% zoom journeys complete setup, send, progress, staged diff, conflict resolution,
   reject, publish, retry, recovery, history, and offline handoff;
10. `.axiom2` Save/Open, isolated Play, source reopen, and reproducible standalone Build
    retain only reviewed published Assets, stable IDs, exact capability locks, and
    reachable verified products—never Blender process state, secrets, host paths,
    staged bytes, job UI state, or editor/runtime handles.

Until this evidence and independently approved capabilities exist, the current bridge,
staged-pull experiment, Asset import/reimport commands, and honest fallbacks remain
partial islands rather than a completed content pipeline.

## Repository evidence consulted

- `AGENTS.md`
- `TODO.md`
- `Documentation/ASSET_WORKSPACE_SPECIFICATION.md`
- `Documentation/DOMAIN_OWNERSHIP_MATRIX.md`
- `Documentation/AXIOM_BLENDER_BRIDGE_SPECIFICATION.md`
- `Documentation/BLENDER_CHARACTER_SCENE_AUTHORING_SPECIFICATIONS.md`
- `Documentation/CREATING_A_GAME_WITH_AXIOM.md`
- `Research/BLENDER_STAGED_PULL_AUTHORITY_RESEARCH_2026-08-24.md`
- `Research/R4_MODEL_ASSET_EDITOR_UX_DESIGN_2026-08-24.md`
- `Documentation/MATERIAL_OVERRIDE_ARTIFACT_SPECIFICATIONS.md`
- `Research/R4_RIG_AND_ANIMATION_EDITOR_UX_DESIGN_2026-08-24.md`
- `Research/R4_PHYSICS_AND_PREFAB_ASSET_EDITOR_UX_DESIGN_2026-08-24.md`
- `Research/R10_BUILD_EXPORT_CREATOR_WORKFLOW_UX_DESIGN_2026-08-24.md`
