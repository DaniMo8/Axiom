# Milestone 13 additive animation and root-motion specifications

Status: APPROVED AND PRODUCTION-INTEGRATED  
Date: 2026-08-06

No function in this document may be imported by the production engine until its
isolated tests pass and it is entered in `APPROVED_FUNCTIONS.md`.

## AX-ANI-016 — createAdditiveAnimationWorkspace

`createAdditiveAnimationWorkspace(scene, graph, additiveClip, referenceClip,
referenceTime): AdditiveAnimationWorkspace`

- Inputs: validated loaded scene; matching graph; additive clip index in
  `[0, animationCount)`; reference clip index in `[-1, animationCount)` where
  `-1` means bind pose; finite reference time in `[0, 600000]` seconds.
- Output: fixed-storage owner containing one additive player, reference pose,
  per-node views, mask storage, quaternion scratch, and the matching graph.
- Throws `RangeError` before returning ownership for mismatched graphs, invalid
  indices, or time. Cold path; allocation is permitted.

## AX-ANI-017 — applyAdditiveAnimation

`applyAdditiveAnimation(workspace, basePlayer, additiveTime, layerWeight,
nodeMask?): void`

- Inputs: matching base player; finite additive time in `[0, 1e12]` seconds;
  layer weight in `[0, 1]`; optional `Float32Array(nodeCount)` mask with every
  value in `[0, 1]`.
- Output: mutates the base player's affected local TRS arrays and graph local
  matrices using the researched composition model. No allocation after warm-up.
- Aliasing: the optional mask may be the workspace mask but may not alias TRS
  storage. Validation occurs before base or graph mutation.

## AX-ANI-018 — createRootMotionState

`createRootMotionState(player, rootNode, axisMask): RootMotionState`

- Inputs: animation player; integer node index in `[0, nodeCount)` with exactly
  one translation track; three-component `Uint8Array`, each value `0` or `1`,
  with at least one enabled axis.
- Output: fixed state containing exact clip endpoints, previous unwrapped
  position, output delta, and matrix references. Cold path.
- Throws `RangeError` for invalid nodes, masks, or absent/ambiguous translation
  ownership.

## AX-ANI-019 — extractRootMotion

`extractRootMotion(state, player, absoluteTime, inPlace): Float32Array`

- Inputs: the originating player; finite absolute time in `[0, 1e12]` seconds;
  boolean removal policy. The player must already be sampled at that time.
- Output: stable owned three-component delta in scene units. First sample and
  backward seeks return zero. When `inPlace` is true, selected-axis displacement
  from the first key is removed from the root local translation and its local
  matrix is rebuilt. No allocation.
- Looping: whole-cycle displacement is `end - start`; gaps spanning multiple
  cycles remain deterministic and bounded by finite-number validation.
