# Player & Controls recovery audit and post-recovery contract

Status: DESIGN COMPLETE — CATALOG RECOVERY REQUIRED BEFORE REQUEST OR EXPERIMENT  
Date: 2026-08-24  
TODO scope: R6 Player & Controls

## Decision

Do not create a capability request or candidate while
`npm run catalog:validated:verify` fails. On 2026-08-24 the read-only verifier
stopped at stale AX-AST-135 evidence. The checked-in catalog and approved registry
remain useful incident-era discovery clues, but they cannot prove the current
composition search required by AXCAPCOMP1. No request ID, transition, approval,
benchmark result, or production authority is claimed by this document.

After recovery, search first for the exact boundary below. If an approved
capability already supplies it, use that capability and retire this proposal. If
composition still fails, record the searched contracts and rejected compositions
in AXCAPCOMP1 before publishing one Project-linked request.

## Current evidence and exact gaps

The following capabilities are recorded as approved in the incident-era registry;
their evidence must be reverified before reliance:

| Concern | Existing discovery clues | What they appear to cover | R6 gap still to verify |
|---|---|---|---|
| Semantic actions | AX-INP-005–012, AX-INP-019–021 | bounded semantic resolution, authored readable maps, canonical persistence | no complete Player & Controls workspace projection over a Project/Game revision |
| Binding edit and conflicts | AX-INP-008, AX-APP-240–242, AX-APP-417 | one resolver binding replacement and a resolver-backed browser | current UI is attached to one hard-coded diagnostic resolver rather than durable Game authoring truth; shared-descriptor display is not an authoritative conflict decision |
| Accessible alternatives | AX-INP-022, AX-APP-372, AX-APP-376 | candidate composition plus touch/switch physical capture | no requirement projection proving every required action has a usable alternative without upgrading unrun device evidence |
| Live testing | AX-INP-010–018, AX-APP-133 | semantic snapshots and bounded trace | diagnostic UI owns a fixed Move/Look/Jump/Interact sample; no authored-map, selected-player, or selected-profile binding |
| Controller intent | AX-CTL-001, AX-PLY-001–004 | camera-relative intent and isolated Play controller | no durable controller-profile selection or player-to-controller pairing authoring boundary |
| Camera pairing | AX-CAM-006–011, AX-APP-190 | camera rigs/shots and visible numeric controller configuration | no typed Game-owned player/controller-to-Scene-camera reference projection with missing/disabled reason |
| Dead zones | hard-coded 0.12 in AX-APP-133 discovery implementation | one diagnostic adapter's first two axes | no authored per-profile axial/radial inner/outer dead-zone policy, curve preview, drift diagnostic, or proof that processing occurs exactly once |
| Runtime remapping | AX-INP-008 and AX-INP-020/021 | resolver remap and authored map codec | no separation of authored defaults from player save-profile overrides, reset-to-default, or portable override receipt |

The smallest missing shared creator/agent boundary is therefore a **pure Player &
Controls workspace projection**, not another device listener or physics owner. It
must join existing immutable authorities into the same readable model for the UI
and agents without becoming mutation, capture, Play, retry, or approval authority.
It lets the rewrite expose honest gaps immediately while subsequent commands remain
independently governed.

## Post-recovery candidate contract: `composePlayerControlsWorkspaceProjection`

### Ownership and domain

Primary domain: **Game**. Semantic actions, controller policy, player pairing and
camera behavior are cross-scene player rules. A selected camera entity remains
Scene-owned and is referenced by stable typed Scene and entity IDs. Reusable camera
rig presets remain Assets. Player-specific runtime remap overrides belong to a
separate save-profile Data record and are read here only as an immutable overlay.

### Input

One exact, deeply frozen record containing:

- Project ID and revision; Game document ID and revision;
- canonical authored semantic action-map snapshot (readable and durable action IDs,
  kind, components and bindings);
- exact controller-profile snapshot including stable profile ID, movement/look
  policy and explicitly typed dead-zone processors;
- exact player-pairing snapshot containing stable player ID, controller-profile ID,
  camera Scene ID and camera entity ID;
- resolved camera-reference status from the Scene authority (`available`,
  `missing-scene`, `missing-camera`, or `incompatible`), never an inferred name;
- optional frozen player remap overlay with its Data/save-profile ID and revision;
- optional bounded semantic live-test snapshot/trace metadata; and
- explicit device-evidence rows. Each row distinguishes `connected`, `emulated`,
  `tested`, `not-run`, `blocked`, and `unsupported`; presence is never upgraded to
  compatibility.

All arrays are dense, frozen and bounded: at most 256 actions, 1,024 bindings, 32
controller profiles, 16 players, 32 dead-zone processors, 64 device-evidence rows,
and 512 live semantic components. Input records are exact; accessors, sparse arrays,
prototype surprises, non-finite values, duplicate stable IDs, dangling references,
and inconsistent revisions reject before output.

### Dead-zone model

Each processor is exact
`{componentGroup,shape,inner,outer,invertX,invertY}` where `shape` is `axial|radial`,
`0 <= inner < outer <= 1`, and the component group identifies one scalar or vec2
semantic source. The projection reports authored values and a deterministic curve
sample but never processes device input. The eventual adapter must prove one and
only one dead-zone stage; device, binding and action processing may not silently
stack. Drift observations are diagnostics, not authority to change authored values.

### Output

A deeply owned, deeply frozen deterministic record with:

- revision fence and stable accessible section/action IDs;
- action rows sorted by readable action ID, with durable action ID always visible;
- binding rows grouped by action/component and annotated with exact conflict class:
  `none`, `same-component-alternative`, `cross-action`, or `context-shadow`;
- controller/profile and player/camera pairing cards using visible copyable IDs;
- dead-zone curve samples and plain-language invalid/double-processing Problems;
- live-test semantic values and evidence labels without raw browser device identity;
- per-action alternative coverage (`covered`, `missing`, `not-run`, `blocked`) with
  no evidence upgrading;
- a Problems list with stable codes and target IDs; and
- action availability for Add action, Add alternative, Edit binding, Resolve
  conflict, Test, Pair controller, Pair camera, Edit dead zone, Reset override and
  Open owning Scene/Data record. Each disabled action has the same plain-language
  reason for UI and agent consumers.

The projection returns no callbacks, mutable collections, DOM nodes, resolver,
device handles, runtime owner, command token, or automatic retry authority.

### Determinism, allocation and performance

Same canonical inputs produce byte-equivalent JSON after ordinary JSON encoding.
Complexity is `O((A+B+D) log (A+B+D))` from stable sorting. It retains no input and
allocates only bounded output. Proposed cold maximum-corpus budget: **25 ms P95** on
the governed Windows/Node reference host and **8 MiB** modeled output. These are
proposed contract values, not a passed benchmark or permission to relax a baseline.

### Failure policy

Failure is atomic and uses stable codes: `player-controls-input-invalid`,
`player-controls-revision-incoherent`, `player-controls-duplicate-id`,
`player-controls-reference-missing`, `player-controls-dead-zone-invalid`,
`player-controls-conflict-incoherent`, and `player-controls-limit-exceeded`.
No input is mutated and no partial projection is returned.

### Compatibility and fallback

ES2022, browser-independent projection. Until approval and Project-lock adoption,
keep the existing separate semantic input, binding, controller and camera surfaces.
Display that controller profiles, camera pairing and authorable dead zones are not
yet available in one governed workspace. Do not copy candidate code into a game.

## Required hostile, accessibility and performance evidence

Before validation, the isolated candidate must prove:

1. exact maximum and maximum-plus-one bounds for every collection;
2. sparse, accessor-bearing, aliased, proxy-like, non-NFC, duplicate and dangling
   reference rejection without invoking accessors or mutating input;
3. deterministic ordering across all input permutations and independent deep
   ownership of every output branch;
4. conflict classification across contexts and alternatives without treating an
   intentional same-component alternative as an error;
5. axial/radial boundary sampling, `inner == outer`, NaN/infinity, inversion and
   double-processing Problem coverage;
6. missing Scene/camera/profile/player/save-profile references with copyable stable
   IDs and identical UI/agent disabled reasons;
7. keyboard-only traversal and operation, visible focus, no keyboard trap,
   24-by-24 CSS-pixel target-size/spacing checks, screen-reader names and status,
   200%/400% reflow, RTL, localization expansion, high contrast and reduced motion;
8. keyboard, pointer, touch, switch-emulation and standard-gamepad alternatives,
   recording `not-run` for every untested physical device or assistive technology;
9. no raw `Gamepad.id`, browser index, DOM event, device handle or candidate path in
   the projection or persisted authoring data;
10. maximum-corpus fresh-process benchmark, simpler unsorted baseline, retained raw
    samples, declared machine/runtime/dependency lock, and no silent budget change;
11. Project Save/Open round trip, isolated Play projection and discard, Data remap
    overlay separation, and standalone compilation using authored defaults; and
12. UI/agent parity: the same projection plus later validated commands must produce
    identical availability, preview, receipt and Problems semantics.

## Research decisions

- Unity's Input System separates semantic actions/bindings, control schemes,
  processors and interactive rebinding. Its documentation warns that applying a
  stick dead zone at both control and binding layers processes it twice. Axiom
  therefore needs an explicit single-stage processor projection rather than an
  unexplained slider.
- Unreal Enhanced Input uses actions, prioritized mapping contexts, modifiers and
  runtime remapping. Axiom's existing semantic contexts align with that model, but
  the workspace must explain context shadowing rather than label every reused
  descriptor a conflict.
- The W3C Gamepad specification defines a canonical `standard` mapping when the user
  agent recognizes a device, while unrecognized devices may remain raw. Axiom must
  retain portable semantic descriptors and evidence status, not persist browser
  indices or claim universal physical layouts.
- WCAG 2.2 requires keyboard operation for functionality and addresses focus,
  concurrent input mechanisms, pointer cancellation/drag alternatives and minimum
  target sizing. Live capture cannot be the only way to edit a binding; searchable
  keyboard-operable selection and cancellation are required.

Primary sources:

- Unity Input System, [Input bindings](https://docs.unity.cn/Packages/com.unity.inputsystem%401.0/manual/ActionBindings.html)
- Unity Input System, [Processors](https://docs.unity.cn/Packages/com.unity.inputsystem%401.7/manual/Processors.html)
- Unity Input System, [runtime rebinding](https://docs.unity.cn/Packages/com.unity.inputsystem%401.10/api/UnityEngine.InputSystem.InputActionRebindingExtensions.html)
- Epic Games, [Enhanced Input](https://dev.epicgames.com/documentation/unreal-engine/enhanced-input-in-unreal-engine?lang=en-US)
- W3C, [Gamepad](https://www.w3.org/TR/gamepad/)
- W3C, [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Recovery continuation checklist

1. Restore the approved evidence set and make `catalog:validated:verify` pass
   without regenerating approval-bound bytes as repair.
2. Search the recovered catalog by every input/output/intent above and inspect the
   linked contracts.
3. Attempt composition of recovered capabilities; retain exact contract IDs and
   blocking constraints.
4. If still missing, create one Project-linked requirement and AXCAPCOMP1-backed
   request for this projection only. Do not bundle mutation commands into it.
5. Research, contract, isolate, test and benchmark; independent review/approval and
   atomic publication remain required.
6. Adopt the exact approved tuple into a Project capability lock, re-preview the
   originating workspace action against current revisions, and require explicit
   creator resume. Approval or adoption never retries automatically.

