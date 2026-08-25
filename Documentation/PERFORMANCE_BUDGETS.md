# Performance and memory budgets

Status: Approved baseline; device-class calibration remains ongoing  
Version: 1.1.0

## Reference milestone budget

At 1920x1080 on a representative mid-range desktop system:

- Display target: 60 Hz
- Total frame budget: 16.67 ms
- Fixed simulation: <= 2.0 ms at milestone scene scale
- Visibility and render preparation: <= 2.0 ms
- JavaScript-to-WebGL submission: <= 2.0 ms
- GPU work: <= 10.0 ms, leaving presentation margin
- P95 total frame time: <= 16.67 ms after warm-up
- P99 total frame time: <= 25.0 ms
- Intentional steady-state hot-path allocations: 0 bytes/frame

Mobile uses capability-derived quality tiers and a 30 or 60 Hz target selected
from sustained measurements. The engine must not pretend that one absolute
budget fits every device.

## Memory policy

- Each CPU pool has a named capacity and byte ledger.
- Estimated GPU allocation includes dimensions, bytes per texel or vertex,
  mip levels, samples, faces/layers, and depth/stencil storage.
- The GPU cache budget is computed from physical drawing-buffer pixels and a
  calibrated bytes-per-pixel allowance.
- Budget overflow triggers controlled eviction or quality reduction, never
  blind allocation.
- Temporary frame storage has a high-water mark reported by diagnostics.

## Measurement rules

Warm up before measurement. Report median, P95, P99, maximum, sample count,
resolution, browser, OS, GPU class, power state, and active quality tier. FPS is
derived information and never the only result.

## Current reference evidence

The retained `human-rigged.glb` browser evidence at 200% scale measured 7.00 ms
frame P95 and 0.18–0.61 ms GPU time after recovery, with an estimated 77.0 MiB
of GPU ownership. Milestone 15 Chrome evidence measured 7.00–7.10 ms frame P95
and 0.11–0.18 ms GPU time across its recorded viewport cases. These results
approve only the measured reference configuration; they do not certify Tier 0,
Tier 1, mobile, thermal sustainability, or other browsers.

The current ledger omits material-pass queue CPU storage. GPU ownership is cached
at resource publication/restoration rather than scanned each frame. Dirty
pose/camera generations reduce 5,000 unchanged preparations from 37.8 ms to
6.4 ms in Chrome 150 (5.91×), with zero work flags and no warm allocation.
The world-space queue preserves exact legacy visibility. Its per-call validation is
about 0.00023 ms slower for the one-instance default, but at the enforced 4,096
instance ceiling Chrome measured 9.9 ms versus 41.7 ms across 100 builds (4.21×).
The default scene's separately labelled CPU preparation ownership is 7,061 bytes,
including all material-pass queue buffers.

## Milestone 20 cold project-processing budgets

Canonical encoding is cold persistence work and must run outside the rendering
thread for projects above 1,000 authored objects. On the current reference host,
seven-sample P95 limits are 25 ms at 1,000 objects, 150 ms at 10,000 objects, and
1,500 ms at 100,000 objects. Output must remain byte-identical. A production
worker protocol must impose a 64 MiB manifest cap, report progress between owned
pages, and support cancellation before publication. These provisional limits
require later low-tier calibration; failure selects incremental/page-fingerprint
encoding rather than increasing a UI-blocking allowance.

Full v1 envelope validation additionally clones, structurally validates, and
recursively freezes ownership. Its provisional worker P95 budgets are 60 ms at
1,000 entries, 450 ms at 10,000 entries, and 4,500 ms at 100,000 entries. The
measured reference values are 43.15, 315.96, and 3,665.71 ms respectively.
Editor publication must remain transactional while this work is in flight.
