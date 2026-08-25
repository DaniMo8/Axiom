# Milestone 13 animation selection specifications

Status: APPROVED FOR PRODUCTION  
Date: 2026-08-02

## AX-ANI-009 — `selectSceneAnimationClip`

- Signature: `(engine: SceneEngine, clipIndex: number) => void`.
- Input clip index is an integer in `[0, asset.animations.length - 1]`.
- Output: no return value. On success the engine owns a newly allocated fixed-
  storage player for that clip and exposes the selected index.
- Restart rule: every successful selection starts at time zero and samples the
  first pose immediately. Playback speed and paused state are preserved.
- Before selection, every graph local matrix is restored from the immutable
  asset node matrix. This prevents channels present only in the old clip from
  leaking their final pose into the new clip.
- Selecting the already active clip is an explicit restart, not a no-op.
- Failure atomicity: index and asset/graph compatibility validate before graph
  mutation. Player construction completes before publication. If construction
  fails, the existing player, selected index, time, and graph remain unchanged.
- Allocation: interaction/cold transition only; no frame-time allocation.
- Compatibility: static scenes reject with a clear range error.

## UI composition

- Clip choices and the current title are populated from immutable glTF animation
  names; no clip name or first-clip assumption is authored in HTML.
- The native select retains keyboard, focus, and assistive-technology behavior.
- Changing selection invokes AX-ANI-009 and refreshes duration/timeline output.

## Approval gates

- First, last, same-clip restart, invalid index, paused/speed preservation,
  time reset, first-pose sample, and stale-channel reset.
- Existing one-clip `human-rigged.glb` remains behaviorally identical.
- Full governance, strict builds, unit/integration tests, browser pixels, and
  lifecycle restoration must pass before production approval.

## Approval evidence

- Selection/restart/stale-channel/invalid-index tests pass against a real parsed
  `human-rigged.glb` plus a reduced-channel second-clip fixture.
- Real browser exposes the asset name `Idle` in both the title and native clip
  selector; animated pixels remain visible after the rebuilt production load.
- Warm diagnostics after integration: 312,920 triangles, 77.0 MiB GPU estimate,
  200% scale, 7.00 ms frame P95, 0.13 ms GPU.
