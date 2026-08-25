# audio specifications

Status: LOCALLY COMPLETE — NATIVE FILE-CHOOSER AND DEVICE-MATRIX EVIDENCE PENDING  
Date: 2026-08-08

Research and negative/adoption evidence are canonical in
`../Research/AUDIO_RESEARCH.md` and
`../Research/AUDIO_EXPERIMENT_RESULTS.md`. Audio is presentation only:
no function in this milestone may read back into fixed-tick gameplay authority.
H33-B remains rejected. The control scheduler below is a deterministic bounded
lexicographic policy, not the rejected measured perceptual policy.

## Browser graph and buses

- AX-AUD-001 `createAudioGraph(context,maximumVoices,maximumDecodedBytes)` accepts
  an unclosed native `AudioContext`, an integer physical-voice ceiling `[1,256]`,
  and safe-integer decoded budget `[1,268435456]` bytes. It creates exactly one
  master gain and six child gains (`music`, `ambience`, `dialogue`, `effects`, `ui`,
  `accessibility`), connects each child once to master and master once to the
  destination, owns fixed-capacity voice records, and returns a frozen authentic
  owner. Partial node creation/connection failure disconnects every created node.
- AX-AUD-002 `resumeAudioGraph(owner)` returns a promise. It calls native `resume`
  only while suspended, reports whether the context is running, coalesces concurrent
  calls, and never reports success for a closed/interrupted context. Rejection does
  not close or corrupt graph ownership.
- AX-AUD-003 `setAudioBusGain(owner,bus,gain,muted)` accepts one declared child or
  master bus, finite linear gain `[0,4]`, and boolean mute. It publishes the exact
  f32 setting and writes `0` or gain to the native parameter at current context time.
  Validation precedes mutation; identical writes are quiet.

## Decoded assets and voices

- AX-AUD-004 `decodeAudioAsset(owner,assetId,bytes)` accepts a stable lowercase
  32-hex asset ID and a non-empty private/caller Uint8Array up to 64 MiB. It copies
  before asynchronous native decode, admits only finite positive duration, sample
  rate `[8000,384000]`, channels `[1,8]`, and modeled PCM bytes
  `length*channels*4`. The graph retains the decoded buffer only if the aggregate
  budget still fits at publication time. Duplicate/in-flight IDs, close races,
  decode rejection, and budget overflow publish nothing.
- AX-AUD-005 `releaseAudioAsset(owner,assetId)` stops all voices using the asset,
  releases its decoded-buffer reference and exact byte ledger, and returns whether
  a live asset existed. Release and repeated release are bounded and idempotent.
- AX-AUD-006 `playAudioVoice(owner,request)` accepts a deeply frozen request with
  decoded asset ID, bus, integer priority `[0,255]`, boolean protected flag, finite
  gain `[0,4]`, pitch `[0.25,4]`, loop flag, offset `[0,duration]` seconds, scheduled
  context time `[currentTime,currentTime+60]`, spatial mode `none|equalpower|hrtf`,
  finite position components `[-100000,100000]` metres, reference distance
  `(0,10000]`, and maximum distance `[referenceDistance,1000000]`. It creates a
  source, gain, and optional panner, connects them only to the selected bus, starts
  exactly once, and returns a nonzero generation handle. At capacity it steals the
  lowest unprotected `(priority,startSequence,slot)` voice only when the request is
  strictly more valuable; protected voices are never stolen. Any native failure
  disconnects partial nodes and preserves the previous voice set.
- AX-AUD-007 `stopAudioVoice(owner,handle,fadeSeconds)` accepts a live generation
  handle and finite fade `[0,1]` seconds. Zero stops immediately; a positive fade
  schedules a bounded linear ramp and stop. It disconnects and releases the voice
  exactly once on completion; stale handles return false without mutation.
- AX-AUD-008 `setAudioListener(owner,position,forward,up)` accepts three exact
  Float32 vectors, validates finite components `[-100000,100000]`, nonzero forward/
  up, and nonparallel orientation, then writes native listener parameters at current
  time without retaining caller storage. Invalid input is failure atomic.

## Presentation diagnostics and teardown

- AX-AUD-009 `readAudioSnapshot(owner)` returns a frozen cold snapshot containing
  context state, active/maximum voices, decoded and streamed asset counts, decoded bytes/budget, steals,
  drops, resume failures, generation, and the seven bus gain/mute pairs. It exposes
  no native nodes or decoded buffers.
- AX-AUD-010 `destroyAudioGraph(owner)` stops and disconnects every voice, clears
  decoded references, disconnects all seven gains, and authentic/idempotently closes
  graph ownership. It does not close the caller-owned `AudioContext`.
- AX-AUD-011 `registerAudioStream(owner,assetId,element,bus,gain)` accepts a unique
  validated asset ID, caller-owned `HTMLMediaElement`, music/ambience/dialogue bus,
  and finite gain `[0,4]`. At most four streams exist. It creates one media-element
  source and gain, connects exactly once, and retains no encoded bytes. Native
  creation/connection failure publishes nothing and disconnects partial nodes.
- AX-AUD-012 `controlAudioStream(owner,assetId,action,time)` accepts `play|pause|seek`.
  Seek requires finite seconds `[0,duration]`; other actions require zero. Play
  resolves true only when the native promise succeeds and graph/stream ownership is
  still current. Pause/seek are synchronous but returned through the same promise.
  Native rejection increments drops and becomes false without releasing ownership.
- AX-AUD-013 `releaseAudioStream(owner,assetId)` pauses the caller element,
  disconnects its source/gain exactly once, clears retained references, and returns
  whether a live stream existed. It does not revoke caller-owned URLs or destroy the
  caller-owned element.

## Editor audio bridge

- AX-APP-129 `initializeAudioUi(enable,importInput,play,volume,captions,caption,status)`
  accepts seven distinct connected native controls/outputs. It owns their listeners
  plus, only after explicit activation, one 32-voice/64-MiB AX-AUD graph and its
  caller-owned `AudioContext`. Enable resumes suspended audio and decodes a bounded
  self-authored 0.2-second mono diagnostic wave. Import accepts one browser `File`
  no larger than 64 MiB, hashes its bytes to a 128-bit display identity, decodes
  candidate-first, and releases the displaced asset only after success. Play emits
  a dialogue-independent caption even while audio is unavailable. Files at or below
  8 MiB use bounded decode; larger files use one hidden caller-owned media element,
  bridge-owned object URL, and AX-AUD-011 stream. When ready Play submits one effects
  voice or resumes the stream. Volume publishes master gain. Every asynchronous
  publication is fenced by owner generation/closed state and errors become status.
- AX-APP-130 `destroyAudioUi(owner)` removes every listener, cancels caption timing,
  destroys graph ownership, closes its UI-owned `AudioContext`, clears retained file
  state, and authentic/idempotently closes the bridge.

## Simulation-to-audio clock map

- AX-AUD-014 `createAudioClockMap()` owns a fixed 16-pair binary64 observation ring,
  initialized without a mapping and below 384 bytes.
- AX-AUD-015 `addAudioClockSample(owner,performanceMilliseconds,audioSeconds)` accepts
  finite nonnegative performance time `[0,1e15]` ms and audio time `[0,1e9]` s.
  Samples must advance in performance time. A backward audio clock or residual above
  100 ms is treated as suspension/device discontinuity and atomically starts a new
  epoch. With two or more samples, centered least squares publishes slope only in
  `[0.0005,0.0015]` seconds/ms; otherwise the newest offset and nominal 0.001 slope
  remain the conservative mapping.
- AX-AUD-016 `mapPerformanceToAudioTime(owner,performanceMilliseconds,minimumAudioTime)`
  accepts finite bounded times and returns the mapped seconds clamped to the supplied
  nonnegative current/scheduling floor. It never changes the map.
- AX-AUD-017 `readAudioClockSnapshot(owner)` returns a frozen cold sample count,
  epoch, slope, offset, maximum accepted residual, reset count, and bytes.
- AX-AUD-018 `destroyAudioClockMap(owner)` authentic/idempotently releases both rings.

## Required approval evidence

Tests cover suspended/running/closed resume; concurrent resume; every bus and gain
boundary; copied decode bytes; malformed decoded metadata; duplicate and close races;
aggregate 64 MiB budgeting; full-capacity deterministic stealing after reorder;
protected/drop behavior; partial source/gain/panner/start failures; stale generation
handles; ended callbacks; fade scheduling; listener degeneracy; exact disconnect;
idempotent teardown; direct-file browser activation; captions with audio disabled;
and no warm allocation proportional to inactive capacity. Only after those tests,
governance, and browser evidence pass may AX-AUD-001–010 be approved or imported by
production.
