# audio-engine research

Status: RESEARCH — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## Platform evidence

Web Audio defines a control/render thread graph, float PCM, listener/panner 3D
spatialization, equal-power/HRTF modes, cones, distance models, latency concerns,
and dynamic node lifetime. Axiom uses native graph nodes for the minimum engine and
adds no custom DSP until an AudioWorklet capability/latency experiment passes.
<https://www.w3.org/TR/webaudio-1.1/>

AudioWorklet moves custom processing off the main thread but requires a secure
context on affected browsers, conflicting with Axiom's direct-file standalone goal.
It is therefore an optional HTTP/HTTPS tier, never the only audio path.
<https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet>

Browser autoplay can suspend a context until user activation. The editor/player
must expose a clear accessible Enable Audio action and preserve pending intent
without pretending sound played. <https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay>

## Asset and runtime ownership

Audio source assets preserve immutable original bytes and derived metadata: MIME,
duration, channels, sample rate, loudness/peak analysis, loop region, cue points,
content digest, and import recipe. Short sounds decode to independently owned
`AudioBuffer`s under residency budgets. Long music/ambience uses browser media
stream elements only after deterministic lifecycle/cancellation experiments; an
unbounded decoded buffer is forbidden.

One `AudioContext` owner creates buses: master, music, ambience, dialogue, effects,
UI, and accessibility. Each bus has gain, mute/solo editor state, optional dynamics,
and declared sends. Emitters are generation handles with asset, bus, priority,
gain/pitch, loop, spatial mode, attenuation, cone, start tick/time, and virtualization
policy. Every created browser node is owned and disconnected exactly once.

Authoritative gameplay emits timestamped sound intents at fixed ticks. Audio is
presentation: it schedules against a periodically measured simulation/audio-clock
mapping and never feeds gameplay. Rollback/replay uses intent sequence IDs to avoid
duplicates. Lost focus, pause, seek, scene handoff, and device/context state have
explicit policies.

## Voice management

Hard voice ceilings are per tier. Candidates receive deterministic value from bus
importance, gameplay priority, audibility estimate, dialogue/UI protection,
distance, age, and starvation. A physical voice can be stolen with a short ramp;
virtual voices retain logical playback position only when later resumption matters.
One-shot inaudible voices may be dropped with diagnostics.

Spatial positions are updated from interpolated presentation transforms, bounded to
audible emitters. Tier 0 uses equal-power stereo and simple attenuation. Higher
tiers may use HRTF for selected sources. Occlusion is a budgeted M27 ray/portal
query producing smoothed gain/low-pass targets. Reverb zones select bounded
convolution/algorithmic sends; impulse responses have explicit residency.

## Accessibility and dialogue

Every dialogue event can carry caption text key, speaker, timing, direction, and
importance. Captions do not depend on audio decode success. Visual sound indicators
use authored semantic categories and authoritative emitter direction, not signal
analysis. Separate controls cover dialogue/music/effects, dynamic range, mono mix,
captions, and reduced startling peaks.

## Novel hypotheses

### H33-A — portal-assisted acoustic relevance

Reuse M28 room/portal connectivity to reject/attenuate indoor emitters before ray
occlusion. Adopt if occlusion queries fall >=60%, loudness error is within 2 dB on
the acoustic corpus, and doors update within the declared latency.

### H33-B — deterministic perceptual voice scheduler

Against distance-only stealing, improve protected-event retention and a blinded/
metric corpus by >=20% at the same voice count, remain <=0.25 ms for 1,000 emitters,
and produce identical selections after authoring reorder.

### H33-C — hybrid decoded/streamed residency

Choose decode versus stream using duration, reuse, latency, and bytes. Adopt if peak
memory falls >=50% on the reference game, start P95 remains within 100 ms for SFX
and 500 ms for music, and all cancel/seek/loop cases pass.

### H33-D — clock-map drift controller

Use robust linear samples between simulation performance time and audio time, with
bounded rescheduling. Adopt if one-hour sync error stays <20 ms without audible
pitch changes and suspension/resume recovers without bursts.

## Required experiments and Safe budget

Autoplay suspended/resume; offline/direct-file/HTTP; decode failure/cancel; repeated
play/steal/virtualize; loop/seek/pause; 1,000 emitters; HRTF/equal-power; listener
teleport; occlusion/portal/door; context suspend/device changes where observable;
scene rollback; captions with audio disabled; one-hour clock drift; node leak and
GC pressure. Safe: 32 physical voices, 256 virtual, 64 MiB decoded audio, four
streams, <=0.5 ms main-thread update, no allocation proportional to all emitters on
steady frames, and graceful silent fallback.

No production API is approved.
