# particle experiment results

Status: PARTIAL EXPERIMENT EVIDENCE — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## H30-A stateless cell populations

For 250,000 rain-like particles, 32-byte stateful records require 8,000,000 bytes.
Seed/cell ownership requires 15,696 bytes, a `99.8038%` reduction. Stateless and
stateful-control positions match exactly at common one-second checkpoints under
30/60/144 Hz presentation traces. This passes suitable-effect model gates but remains
provisional pending camera motion, spawn/lifetime boundaries, visual goldens, GPU
shader equivalence, context loss, and unsuitable-effect rejection.

## H30-B priority reservoir overflow

The deterministic weighted reservoir returns an identical 1,000-of-10,000 selection
under reverse request order. Its retained-value error improves `19.2893%` over
oldest-drop, missing the declared 20% perceptual gate, and costs `6.0421 ms`, far
above the 0.2 ms gate. H30-B is **REJECTED** in this form. Oldest-drop remains the
control until a bounded bucketed alternative proves both quality and cost.

## H30-C bounded reconstruction checkpoint

A 1,024-emitter checkpoint occupies 4,128 bytes against 8,000,000 live GPU bytes
(`0.0516%`). Replaying the maximum 120 ticks reproduces uninterrupted integer emitter
state exactly. Numeric gates pass; real transform-feedback buffers, event windows,
spawn/death compaction, context-loss injection, and f32 output tolerance remain.

## H30-D effect-local dynamic resolution

Keeping sharp effects full resolution while rendering 80% soft coverage at half
width/height reduces the fill model `59.9991%`. Linear reconstruction of the smooth
reference signal has RMS error `0.0001069`; alternating ten-frame requests cause zero
target churn under the required 30-frame hysteresis. Numeric gates pass; real depth
edges, temporal motion, target ownership, GPU timing, and golden images remain.

Eight isolated tests cover memory, rate traces, state equivalence, reorder, negative
adoption, checkpoint caps, zero replay, resolution hysteresis, and hostile limits.
Governance and TypeScript gates pass.
## Production result — 2026-08-08

AX-PAR-001–006 adopt the stateless-cell result for eight bounded visual kinds:
rain, snow, dust, embers, fire, smoke, splashes, and local fog. One uint32 identity
per cell plus fixed configuration replaces per-particle persistent state; the same
fixed tick reconstructs byte-identical Float32 instances independent of presentation
cadence. Wind replacement is atomic and warm reconstruction/hash paths construct no
typed storage.

AX-GPU-031–033 upload the active prefix to one preallocated buffer and submit one
point-sprite draw with circular or rain-streak coverage. AX-APP-123/124 transfer the
field into SceneEngine, rebuild GPU resources after context loss, include exact CPU/
GPU bytes, and clear displaced ownership exactly once. Reduced-motion preference
suppresses the default; native controls expose every kind and an off switch.

The production Safe tier uses 4,096 particles, 65,696 CPU bytes, and 65,536 GPU
bytes. Thirty Chromium reconstructions measured P50/P95/P99 0.2/0.4/2.3 ms; the
isolated P99 scheduler spike is retained as governor headroom. The complete live
scene measured about 0.16 ms GPU in the available Chromium trace, renders visible
depth-tested rain streaks, switches to embers, disables/re-enables, and survives
intentional context recovery. A 65,536-particle CPU control measured 2.9/3.8/4.8 ms,
so higher tiers are not enabled by default on budget hardware.
