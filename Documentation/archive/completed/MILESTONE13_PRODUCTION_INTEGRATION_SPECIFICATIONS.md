# Milestone 13 production integration specifications

Status: APPROVED AND PRODUCTION-INTEGRATED  
Date: 2026-08-06

## AX-ANI-020 — configureSceneAdditiveLayer

`configureSceneAdditiveLayer(engine, clipIndex, referenceClip, referenceTime,
weight, nodeMask?): void`

- `clipIndex` is `null` to disable or a valid animation index; reference index is
  `-1` for bind pose or valid; reference time `[0,600000]`; weight `[0,1]`;
  optional mask follows AX-ANI-017.
- Builds replacement ownership before publishing it. Disabling releases engine
  references. Additive sampling follows base sampling and is suspended during a
  cross-fade so the blend remains its sole pose owner.

## AX-ANI-021 — configureSceneRootMotion

`configureSceneRootMotion(engine, rootNode, axisMask, inPlace): void`

- `rootNode` is `null` to disable or a valid node for AX-ANI-018; mask is three
  binary bytes; `inPlace` is boolean.
- Builds replacement state before publishing it and clears pending delta.

## AX-ANI-022 — consumeSceneRootMotion

`consumeSceneRootMotion(engine, out): Float32Array`

- `out` is caller-owned `Float32Array(>=3)` and may not alias engine storage.
- Copies the accumulated delta since the previous consume, then clears engine
  accumulation. This is the animation/gameplay ownership boundary and allocates
  nothing.

Production order is base sample/cross-fade, additive layer, root extraction and
optional removal, world transforms, palettes/bounds, visibility, render.
