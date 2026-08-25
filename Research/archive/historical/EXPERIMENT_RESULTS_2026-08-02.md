# Optimization experiment results — 2026-08-02

Environment: Node.js 22.21.0, Windows, deterministic synthetic inputs. These are
CPU/model results only; they do not establish browser-GPU performance.

## H-UPLOAD-1: cost-model dirty-range compaction

Correctness/model verification:

- 2,000 deterministic randomized interval sets
- 1–9 dirty intervals per set
- Candidate compared with exhaustive enumeration of every merge/split pattern
- Result: candidate matched the global minimum modeled cost in every case

Throughput trace:

- Input: 4,096 sorted dirty spans
- Output for tested gap/call-cost distribution: 1 compacted span
- Modeled cost reduction against one call per span: 69.30%
- Median compaction CPU time: approximately 0.0101 ms
- P95: approximately 0.0112 ms
- P99: approximately 0.0115 ms
- Timed samples: 101, with 200 compactions per sample after warm-up

Interpretation: the algorithm is mathematically correct for its stated linear
cost model and its CPU overhead is small in this synthetic trace. It is **not
approved** because equivalent call cost must be calibrated and real WebGL upload
behavior may be nonlinear, asynchronous, driver-dependent, or affected by GPU
contention.

## H-BUDGET-1: bottleneck-directed quality controller

Deterministic trace verification:

- 1,000 frames alternating between above-threshold and strong-headroom timings
  caused zero quality changes.
- Sustained GPU-bound input reduced resolution rather than CPU detail.
- Sustained CPU-bound input reduced CPU detail rather than resolution.
- Sustained headroom eventually restored the reduced CPU-detail tier.

Interpretation: asymmetric thresholds, consecutive-frame requirements, and
cooldowns meet the first anti-oscillation and directionality invariants. The
controller remains **experimental**. Recorded browser traces with delayed/noisy
GPU timing, thermal throttling, display refresh changes, and mixed bottlenecks
are required before its thresholds or policy can be approved.

## Reproducibility

Run `npm run experiment:optimization`. The experiment uses a fixed random seed,
preallocated timed-loop storage, warm-up passes, and a checksum to keep results
observable.
