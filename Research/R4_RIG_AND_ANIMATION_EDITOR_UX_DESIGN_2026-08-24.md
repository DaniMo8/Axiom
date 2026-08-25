# R4 Rig and Animation editor UX design

Status: recovery-safe product research only; not an approval, implementation, or production contract  
Role: senior game-editor UX/UI design review  
Date: 2026-08-24

## Outcome

Axiom should present Rig and Animation as two closely connected Asset editors, not
as one giant character tool and not as disconnected JSON panels. The creator moves
through a stable chain:

```text
Asset Library -> Rig -> Animation Clips -> Animation Graph -> Scene use -> Play preview
```

Rig answers **what can move and how skeletons correspond**. Animation answers
**how that rig moves over time and how clips are combined**. A selected character
may link between both editors without changing Asset identity or losing context.

Existing approved foundations should be composed rather than replaced:

- `AX-ADB-068/069` inspect rigs and explicitly repair skin weights;
- `AX-ADB-070–076` own canonical rig profiles and retarget edits;
- `AX-ANI-039` owns canonical clips, curves, events, masks, additive/root-motion,
  blend, retarget-profile, and state-graph references;
- typed Asset placement already directs Animation Assets to Animation components
  or state graphs instead of placing them as Scene entities.

The current islands remain incomplete as one creator workflow. This document does
not claim the R4 Rig or Animation editor TODO complete and does not authorize new
production imports.

## Identity and ownership

Names are presentation. Every durable reference uses a typed stable ID.

| Identity | Owner | Visible form and behavior |
|---|---|---|
| Asset ID | Asset catalog | Full ID in sticky header; short ID in lists; **Copy Asset ID** everywhere |
| Bone ID | Rig Asset | Stable across rename and compatible reimport; shown in hierarchy and inspector; **Copy Bone ID** |
| Clip ID | Animation Asset | Stable across rename, trim, and compatible reimport; shown in clip list/timeline header; **Copy Clip ID** |
| Event ID | Animation Asset | Stable within the clip; visible in event list and marker inspector; **Copy Event ID** |
| Mask ID | Animation Asset | Stable within the animation authority; visible in mask list; **Copy Mask ID** |
| Retarget Profile ID | Rig Asset | Visible in mapping header and compatible-rig pickers; **Copy ID** |
| State Graph ID | Game | Linked from Animation but edited in Game because transitions and behavior are gameplay policy |
| Scene Entity ID | Scene | Shown only when previewing or locating a placed animation component |

Bone identity must not be inferred from a display name or hierarchy path. Reparenting,
renaming, Blender round-trips, and source replacement preserve a Bone ID only when
the reviewed import diff proves it is the same bone. Ambiguous correspondence is a
blocking mapping decision, never an automatic nearest-name match. Duplicate creates
new IDs and announces them.

Asset owns source clips, rig topology, rest pose, profiles, masks, clip metadata,
and derived products. Scene owns an entity's Animation component, selected rig and
initial presentation. Game owns state graphs, transitions, parameters, events that
affect gameplay, and root-motion policy. Play owns disposable playback state. Data
may supply parameter values but never owns animation topology.

## Entry from the Asset Library

The Asset Library includes Rigs and Animations type collections. Cards show a pose
thumbnail, name, kind, validation state, short Asset ID, source-link state, and a
compact compatibility summary such as `65 bones` or `20 clips / Humanoid`. List
view adds full searchable Asset ID, skeleton signature, compatible-profile count,
duration, source, used-by count, and reimport state.

Opening a Rig or Animation retains the Library's folder/search/selection context.
The sticky editor header is identical for both:

```text
[Back to Assets] Hero Rig                 Rig Asset · Valid with warnings
Asset ID 8f32...a91c [Copy]   Source hero.glb   [Used By] [Dependencies] [...]
```

Rig headers also show skeleton signature and bone count. Animation headers show
selected Clip ID, duration, and target-rig compatibility. A breadcrumb can read
`Assets / Characters / Hero / Rig` without treating folders as identity.

Quick actions are contextual: **Open Rig**, **Open Animations**, **Preview Together**,
**Find Compatible**, **Validate**, and **Review Reimport**. Unavailable actions stay
visible with one plain-language reason. The editor never publishes on selection.

## Shared editor frame

Both editors use the same spatial model so switching does not require relearning:

```text
Toolbar and identity header
+--------------------+-----------------------------+----------------------+
| Hierarchy / Clips  | 3D preview                  | Inspector            |
| search + filters   | overlays + camera controls  | task-focused fields  |
+--------------------+-----------------------------+----------------------+
| Timeline / mapping / graph strip (resizable, collapsible)             |
+------------------------------------------------------------------------+
| Drawer: Problems | Dependencies | Used By | Reimport | Diagnostics      |
+------------------------------------------------------------------------+
```

Pane presets are **Animate**, **Map Rig**, **Inspect**, and **Review Reimport**.
Layouts persist per user, not in portable authored truth. Double-clicking a divider
resets it; `Shift+F` frames selection; Space plays/pauses; arrow keys step; `[` and
`]` set trim bounds when focus is on the timeline. A command palette exposes every
mouse action. Undo/redo reports the authored command, affected stable IDs, and
receipt; preview camera movement is not added to authored history.

## Rig editor

### Hierarchy

The left pane is a virtualized skeleton tree with name, validation icon, mapped
humanoid role, constraint icon, and short Bone ID. Search accepts name, Bone ID,
role, warning, and unmapped state. Filters include Roots, Deforming, Control,
Mapped, Unmapped, Constrained, Weighted, and Problems.

Selection synchronizes tree, viewport, and inspector. Multi-select supports bulk
role clearing and joint-limit review, but each proposed mutation is previewed with
exact Bone IDs. The tree offers **Copy Bone ID**, **Frame**, **Find Weighted Meshes**,
**Find Children**, and **Show Usages**. It never permits structural reparenting when
the imported source owns topology; **Edit in Blender** explains that boundary.

### Viewport

The center pane provides orbit/pan/frame and toggles for mesh, x-ray skeleton,
bone names, Bone IDs, axes, rest/current pose, influence heatmap, unweighted
vertices, joint limits, bounds, and root-motion trail. Clicking a bone selects the
same stable Bone ID in the tree. High-density labels declutter by selection and
zoom. Pose presets are Reference, A/T Pose when available, and selected Animation
preview; they are disposable previews until an explicit authored command exists.

### Inspector and mapping

The inspector's primary sections are Identity, Hierarchy, Rest Pose, Humanoid Map,
Joint Limits, Retarget, Skin Diagnostics, and Compatible Assets. Identity shows
full Bone ID and source node correspondence. Imported transforms and topology are
read-only. Editable Axiom-owned fields clearly carry an `Override` badge.

**Map Rig** expands the bottom pane into a two-column mapping table:

```text
Humanoid role        Source bone                 State
Hips                 pelvis · bone:... [Copy]    Mapped
Left Upper Arm       upper_arm.L · bone:...      Mapped
Left Toe             —                           Optional missing
```

Auto-map is only a preview. It shows exact proposals, confidence and reasons;
ambiguous required roles block apply. Manual mapping uses searchable Bone-ID-aware
pickers, prohibits duplicate exclusive roles, and previews affected Animation
Assets. Reference height, scale policy, orientation, root choice, twist policy,
and constraints belong to the Retarget Profile. Publication advances its revision
only after complete validation; it does not mutate meshes, weights, or source rig.

## Animation editor

### Clip browser

The left pane lists clips with name, short Clip ID, duration, loop, root-motion,
event count, target rig, validation, and source/override badges. Search accepts
Clip ID, event, mask, rig/profile ID, source take name, and problem text. Multi-
selection supports compare, validate, set loop metadata, and export selection only
through reviewed commands.

The selected clip header always exposes full Clip ID and **Copy Clip ID**. Renaming,
trimming, changing speed, or editing metadata preserves Clip ID. **Duplicate as New
Clip** creates a new ID and announces it. Source take and Axiom clip are shown as
different concepts so trim does not appear to destructively edit imported keys.

### Timeline and dope sheet

The timeline has a time ruler, current-time cursor, trim-in/out handles, loop region,
event lane, root-motion lane, track hierarchy, and mini curve/dope-sheet modes.
Zoom-to-fit, frame selection, snapping, seconds/frames display, and playback speed
are prominent. Scrubbing is allocation-bounded and never changes authored state.

Track rows show stable target Bone ID, property, interpolation, key count, mute,
and validation. Missing targets remain visible and red; Axiom never silently
retargets them by name. Imported source keys are read-only unless a future governed
keyframe-authoring capability exists. Current fallback editing is honestly limited
to metadata, trims, events, masks, references, policies, and supported overrides.

### Clip inspector

Primary sections are Playback, Trim, Root Motion, Events, Masks, Additive, Retarget,
Bounds, Compatibility, and Source. Advanced contains curve/key diagnostics and
artifact evidence.

- **Trim:** nondestructive source-time range, with visible source versus effective
  duration and a before/after preview.
- **Loop:** loop toggle plus seam warning; no fabricated loop correction.
- **Speed:** authored playback multiplier with effective duration.
- **Events:** sorted markers with stable Event ID, time, label, typed payload schema,
  and destination preview. Gameplay-affecting handling is linked to Game; cosmetic
  preview does not become an authority.
- **Root motion:** extraction preview by translation/rotation axes, trajectory and
  cycle delta. Asset owns extraction metadata; Game decides whether gameplay may
  consume it. Scene transforms are never modified while editing.
- **Masks:** named stable Mask IDs, searchable rig hierarchy, include/exclude and
  weight preview; missing Bone IDs are blocking or explicitly reviewed degradation.
- **Additive:** reference clip/pose/time and compatibility result.
- **Retarget:** exact target Rig and Retarget Profile IDs with a compatibility report.
- **Bounds:** sampled animated bounds, overflow warnings, and frame worst pose.

### Blends and state graphs

Simple clip-to-clip blend duration and additive layering can be previewed inside
the Animation editor because they help judge an Asset. Gameplay transition logic
belongs to the linked Game-owned State Graph editor. The Animation editor shows a
read-only mini graph with **Open State Graph**, usages, missing references, and a
Play transition test. It must not create a competing Asset-owned behavior graph.

The Game graph uses typed Clip IDs, parameter IDs, mask IDs and Rig/Profile IDs.
Nodes show thumbnail, clip name, short Clip ID, loop/root-motion badges and Problems.
Transitions expose conditions, duration, interruption and exit policy. Any future
blend-tree authoring follows the same ownership: reusable blend sample definitions
may be Assets, but behavior and parameter-driven selection remain Game policy.

## Validation and Problems

Validation is continuous after meaningful edits but never silently repairs. A
sticky summary reports Valid, Valid with Warnings, Invalid, Pending, Source Missing,
or Modified Since Validation. Every Problem includes severity, stable Asset/Bone/
Clip/Event/Mask ID, why it matters, runtime or performance impact, **Locate**,
**Copy ID**, documented setting, and **Copy Diagnostic for Agent**.

Rig checks include topology cycles, roots, finite rest transforms, inverse-bind
cardinality, joint limits, invalid or zero weights, normalization, unmapped required
roles, duplicate roles, skeleton signature and profile compatibility. Animation
checks include finite monotonically ordered keys, missing Bone IDs, trim bounds,
loop seams, events outside effective time, duplicate event identity, mask targets,
root-motion discontinuity, additive/retarget incompatibility, animated bounds,
state-graph references and standalone support.

Automatic fixes appear only when an approved command owns the exact repair. For
example, weight normalization must be an explicit reviewed repair producing new
owned bytes and a receipt. Suggested human actions and Blender tasks are not styled
as automatic fixes.

## Reimport and source replacement

Reimport opens a dedicated before/after review while the prior validated generation
remains active. Tabs cover Skeleton, Skinning, Clips, Events/Overrides, Dependencies,
Scene/Game Usages, and Cost. Each row has stable ID, before, after, outcome and action:

- preserved exactly;
- renamed with identity preserved;
- added with new ID;
- removed and referenced;
- ambiguous correspondence requiring mapping;
- incompatible signature;
- override remains compatible, needs review, or is blocked.

Skeleton comparison includes root count, parent, rest transform, inverse binds,
joint count, signature and weighted meshes. Clip comparison includes source take,
duration, target tracks, keys, events, bounds and root-motion availability. The
review previews retarget-profile, mask, additive, state-graph, Scene component and
Game usage impacts. Apply is atomic for the reviewed candidate or does nothing;
rollback restores the previous generation. Reimport never changes Asset ID, never
reuses a removed Bone/Clip ID for new content, and never publishes merely because
Blender export succeeded.

## Blender tasks and round-trip

The Source tab shows connection, supported Blender version, source revision/digest,
last successful sync, units/axes, and outstanding local/source changes. Tasks are:

- **Open Source and Select Rig/Clip**;
- **Create/Edit Rig**, **Skin/Weight Paint**, **Edit Rest Pose**;
- **Create/Edit Animation**, **Bake Constraints**, **Clean Curves**;
- **Export Selected Rig/Animations**, **Validate in Blender**;
- **Pull Changes into Review**.

Every task is authenticated and revision-fenced. Axiom sends exact Asset, Bone and
Clip IDs plus expected source digest; Blender preserves IDs in governed metadata and
returns a receipt with tool version, prior/current digest and changed stable IDs.
Pull always enters the ordinary reimport diff and validation flow. Blender never
publishes directly, and an unrecognized or duplicate stable ID blocks the review.
Root-motion extraction, loops, transition blends and event policy remain Axiom
overrides even when Blender supplies deformation/source animation.

### Honest fallback without Blender

Axiom can still:

- import or replace GLB/glTF through staged review;
- inspect and validate skeletons, weights, clips and compatibility;
- create/edit retarget profiles and humanoid mappings;
- trim clips and edit loop/speed, events, masks, root-motion extraction metadata,
  additive references, bounds and state-graph links;
- map an existing rig and preview compatible existing animations;
- export a handoff package with exact stable IDs and GLB requirements.

Axiom must state that fallback tools do **not** provide mesh deformation, rig
creation/reparenting, weight painting, inverse-bind editing, constraint baking, or
full curve/keyframe authoring. Those actions show **Requires Blender or another
compatible DCC**, not a disabled control with no explanation.

## Scene use and Play preview

**Use in Scene** opens a reviewed flow; it does not drop an Animation Asset into
empty space. The creator chooses an existing entity with a compatible Rig/Animation
component or adds an Animation component to a selected compatible entity. The
preview lists exact Scene Entity, Rig Asset, Animation Asset, Clip/Profile/Graph IDs,
initial state, affected revision and validation. One shared validated command serves
UI and agents and returns one receipt.

Play preview runs in an isolated fork. The toolbar provides Rig Pose, Single Clip,
Blend Test, State Graph and In Active Scene modes; speed, loop and deterministic
restart; event log; root-motion trajectory; current state/transition; and frame/
memory cost. Runtime state, event firings and entity transforms cannot flow back to
authoring. **Apply** is offered only for separately supported authored changes and
requires an explicit reviewed command after Play stops.

Preview uses the same standalone runtime projection and fallbacks where practical,
so editor-only behavior cannot masquerade as shipping support. Missing target rig,
unsupported runtime feature, stale artifact, or absent active Scene produces a
specific blocker with Locate/Fix/Open action.

## Accessibility and quality of life

- Complete keyboard navigation follows header, left pane, viewport tools, inspector,
  timeline, then drawer; pane shortcuts and a skip-to-timeline action are provided.
- Trees, tables and graph nodes expose role, name, stable ID, state, depth, selection
  and problem count to assistive technology. Timeline markers have a parallel sorted
  list; no operation requires drag alone.
- IDs use text plus Copy buttons and never color alone. Copy confirms exactly what
  was copied. Full IDs remain available at 200% zoom and narrow widths.
- Playback, selection, warnings, mapped roles, interpolation and root motion combine
  icon, label and pattern. Contrast, focus rings and target sizes meet the editor's
  accessibility baseline.
- Reduced-motion mode disables decorative transitions without disabling animation
  content preview; the preview pauses by default when focus leaves it.
- RTL mirrors navigation/inspector layout while the time axis retains its documented
  chronological direction. Frame numbers and transforms remain locale-readable but
  canonical values are available for agents.
- Unsaved edits, source changes and candidate reimport are distinct badges. Closing
  with authored changes requests Save/Discard/Cancel; disposable preview state does
  not trigger a false warning.
- Compare poses, pin bones/tracks, recent Clip IDs, saved timeline zoom, synchronized
  selection, breadcrumbs, presets and searchable commands reduce repetitive work.

## Required future acceptance evidence

This design is complete only after lawful implementation proves, at minimum:

1. stable Asset/Bone/Clip/Event/Mask/Profile IDs round-trip through Save/Open,
   rename, compatible reimport and standalone build;
2. identical UI and agent command previews/receipts for every authored mutation;
3. keyboard-only and assistive-technology completion of mapping, trim, event, mask,
   reimport review, Scene use and Play preview journeys at 100% and 200% zoom;
4. large-rig/clip virtualization, scrub latency, preview frame time, memory and long-
   session budgets on representative low/ordinary/high capability devices;
5. hostile/malformed source, accessor/sparse input, stale revisions, bridge loss,
   cancellation, rollback and crash recovery without partial publication;
6. Blender round-trip preservation and honest no-Blender fallbacks;
7. animated visual acceptance at start/mid/end and transitions, not clip counts only;
8. isolated Play and a reproducible standalone game with no editor-only authority.

Until those gates exist, the current approved foundations remain the source of
truth and the editor umbrella remains partial.

## Repository evidence consulted

- `Documentation/ASSET_WORKSPACE_SPECIFICATION.md`
- `Documentation/DOMAIN_OWNERSHIP_MATRIX.md`
- `Documentation/ANIMATION_ASSET_EDITOR_SPECIFICATIONS.md`
- `Documentation/RIG_PROFILE_SPECIFICATIONS.md`
- `Documentation/RIG_VALIDATION_SPECIFICATIONS.md`
- `Documentation/AXIOM_BLENDER_BRIDGE_SPECIFICATION.md`
- `Documentation/BLENDER_CHARACTER_SCENE_AUTHORING_SPECIFICATIONS.md`
- `Documentation/TYPED_ASSET_PLACEMENT_SPECIFICATION.md`
- `Research/UNIFIED_ASSET_EDITOR_ROUTING_RESEARCH_2026-08-24.md`

