# Milestone 13 cross-fade function specifications

Status: APPROVED FOR PRODUCTION  
Date: 2026-08-02

These contracts implement the researched fixed-storage model in
`MILESTONE13_BLEND_RESEARCH.md`. All isolated and production integration gates
listed below have passed.

## AX-ANI-010 — `createAnimationBlendWorkspace`

- Signature: `(scene: LoadedGltfScene, graph: SceneGraph) => AnimationBlendWorkspace`.
- Inputs: matching validated scene/graph with node count `[1,65535]`.
- Output owns source and output TRS arrays, per-node views, a node mask,
  membership map, fixed dirty-node queue, quaternion scratch, and transition
  clocks. Initial output equals immutable scene base TRS.
- Target player/storage is absent until a transition begins.
- Allocation occurs once during engine creation; O(nodes) bytes and time.

## AX-ANI-011 — `beginAnimationBlend`

- Signature: `(workspace, currentPlayer, currentTime, targetClip, duration,
  nodeMask?) => void`.
- `currentTime` finite `[0,1e12]`; target clip is valid; duration finite `[0,10]`;
  optional mask is `Float32Array(nodeCount)` with finite values `[0,1]`.
- Constructs and samples a target player on an isolated shadow graph before
  publishing transition state. Failed construction leaves the visible graph,
  previous transition, clocks, mask, and player references unchanged.
- Source pose is the exact workspace output when interrupting; otherwise it is
  the current player's already sampled TRS pose. The source is frozen for the
  transition, while target time advances. This makes interruption continuous
  and bounds runtime work to one clip sample.
- Missing target channels resolve to immutable base TRS. Dirty nodes are the
  deterministic union of prior-transition, current-player, and target-player
  target nodes; no dynamic collection survives into frame sampling.
- No mask means all ones. Duration zero publishes the target pose immediately.
- Interaction-time allocation is permitted only for the target player/shadow
  graph. Workspace arrays never resize.

## AX-ANI-012 — `sampleAnimationBlend`

- Signature: `(workspace, deltaSeconds) => boolean`.
- Input delta finite `[0,0.1]` seconds. Paused playback supplies zero.
- Advances target time, samples the target player, and applies
  `smoothstep(0,1,elapsed/duration) * nodeMask[node]`.
- When the remaining clock interval is at most `1e-12` seconds, elapsed time
  snaps to duration so ordinary decimal frame steps cannot strand completion.
- Translation and scale use component linear interpolation. Rotation uses
  normalized shortest-path AX-QUA-001. AX-MAT-006 composes output local matrices.
- Returns `true` only when time is complete and every dirty-node mask is one;
  the caller may then publish the target player as the normal active player.
- Partial masks remain active after time completion so target channels continue
  advancing while unmasked source components remain frozen. This is an explicit
  lightweight layer, not accidental incomplete completion.
- No allocation, collection growth, closures, strings, or storage publication
  occurs. Work is O(target tracks + dirty nodes).

## AX-ANI-013 — `transitionSceneAnimationClip`

- Signature: `(engine, targetClip, duration=0.2, nodeMask?) => void`.
- Requires a live animated engine with an AX-ANI-010 workspace. It delegates
  validated setup to AX-ANI-011 while preserving pause and speed state.
- The frame loop advances AX-ANI-012 using elapsed seconds multiplied by playback
  speed, or zero while paused. On full-mask completion it atomically publishes
  the target player/index/time and returns to the ordinary single-player path.
- AX-ANI-009 immediate selection cancels and clears any active transition.
- Context loss/restoration changes GPU ownership only and preserves the CPU
  transition workspace.

## Production integration rules

- Engine creation allocates one workspace when animations exist.
- Immediate selection AX-ANI-009 remains available and cancels any transition.
- A transition request preserves pause/speed. Target phase begins at zero.
- Frame order: advance/sample blend, update world transforms, update palettes,
  visibility, draw. Context loss does not alter CPU transition state.
- UI selection initially uses a measured default fade of 0.2 seconds. A future
  control may expose `[0,2]` only after usability testing.

## Approval matrix

- Workspace bounds/ownership and scene/graph mismatch.
- Canonical half fade and completion against a brute-force TRS reference.
- Same clip, zero duration, maximum duration, pause, speed-scaled delta.
- Disjoint/missing channels and all-zero/all-one/partial masks.
- Antipodal and near-parallel quaternion paths; negative/non-uniform local scale.
- Interruption at 0%, 50%, and 100% with output discontinuity `<1e-6` per TRS
  component and normalized rotations.
- Context reconstruction during transition and target publication afterward.
- 10,000-sample allocation tripwire and sparse-dirty/all-node A/B comparison.

## Approval evidence

- Reference half pose, endpoint publication, visible-pose interruption, partial
  mask persistence, invalid input atomicity, zero/maximum duration, missing
  channels, antipodal rotation normalization, and negative non-uniform scale pass.
- A 10,000-sample tripwire observes zero authored `Float32Array` construction in
  AX-ANI-012; the loop completes in approximately 25 ms in the Node test host.
- Production integration reaches the exact half pose, survives forced WebGL
  context reconstruction, reaches the target pose, and publishes the new player.
- Real WebGL browser same-clip transition and forced context restoration retain
  visible animated pixels at 7.00 ms P95 and 0.13 ms GPU.
