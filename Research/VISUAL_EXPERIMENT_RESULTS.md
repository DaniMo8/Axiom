# visual-governor experiment results

Status: PARTIAL EXPERIMENT EVIDENCE — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## H32-A benefit-per-microsecond scheduler

Across 2,000 fluctuating frames, the fair value/cost scheduler improves aggregate
modeled quality `64.8740%` at 694 microseconds P95 versus 695 for fixed tier. Both
have zero hard-ceiling misses; maximum subsystem starvation is 11 frames under the
12-frame bound. Structural gates pass. Golden-scene calibration, real delayed CPU/
GPU queries, invalid timings, memory emergencies, user locks, reduced motion,
thermal behavior, and browser P95/P99 remain.

## H32-B transient attachment aliasing

Twenty-four compatible 8 MiB resources compile to three non-overlapping slots,
reducing ownership from 201,326,592 to 25,165,824 bytes (`87.5%`). Exhaustive interval
checks find zero overlap conflicts; recovery compilation is identical and uses 45
comparisons. Real FBO completeness, formats/samples, pass-output goldens, failure
injection, context loss, and the browser/driver matrix remain.

## H32-C shadow value scheduler

After mandatory first-frame initialization, the near cascade updates every frame
while mid/far cascades use change/staleness. Updates fall from 6,000 to 2,667
(`55.55%` reduction), maximum latency is 11 frames, modeled edge error is 0.1193
pixels, and near misses are zero. Real casters, cascade snapping/bias, camera cuts,
GPU timers, and temporal edge captures remain.

## H32-D precision specialization

Three of four normalized-expression classes remain within `0.0004883` error in the
100,000-sample quantization control. World-space quantization reaches 4.0 m error and
is not eligible. No representative mobile GPU is available, so the required 10%
timing improvement is unmeasured and H32-D is **NOT ADOPTED**. High precision remains
the production control.

Eight isolated tests cover scheduler quality/time/fairness, interval ownership and
recovery, shadow initialization/latency/error, precision bounds, explicit non-
adoption, and malformed limits. Governance and TypeScript gates pass.
