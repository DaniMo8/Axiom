# audio experiment results

Status: PARTIAL EXPERIMENT EVIDENCE — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## H33-A portal-assisted acoustic relevance

The 1,000-emitter, 100-room corridor corpus reduces occlusion queries from 1,000 to
100 (`90%`). Maximum portal/oracle loudness difference is 0.5000 dB and a door change
publishes in one tick. Numeric gates pass; cyclic/multi-floor acoustics, diffraction,
real M27 rays, moving listeners, dynamic doors, browser audio, and perceptual tests remain.

## H33-B deterministic perceptual voice scheduler

At 32 voices, the scheduler retains all 16 protected events versus zero for distance
only and is exactly reorder-invariant. Quality improves `19.4145%`, missing the 20%
gate, and selection takes `0.8254 ms`, missing the 0.25 ms gate. H33-B is
**REJECTED**. A bounded bucket scheduler needs fresh predeclared evidence.

## H33-C hybrid decoded/streamed residency

The reference library falls from 729,600,000 decoded bytes to 42,594,304 peak bytes,
a `94.1620%` reduction. Modeled start P95 is 27 ms for SFX and 129 ms for music;
cancel/seek/loop state controls pass. Real decode/media elements, autoplay, direct-
file/HTTP behavior, cancellation races, device changes, and browser memory remain.

## H33-D clock-map drift controller

The one-hour 100-ppm-drift corpus with bounded jitter and a five-second suspension
has maximum mapped error `0.5001 ms`, no recovery bursts, and no pitch changes. The
numeric gate passes. Real `AudioContext` timestamps, long background suspension,
latency changes, sample scheduling, and supported-browser evidence remain.

Eight isolated tests cover portal relevance, negative voice adoption, residency,
empty assets, one-hour mapping, suspension, and malformed ceilings. Governance and
TypeScript gates pass.
