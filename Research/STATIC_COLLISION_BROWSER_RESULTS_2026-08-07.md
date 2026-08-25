# static collision browser results — 2026-08-07

Chromium exercised 20,000 exact sphere queries per sample against a 256×256 flat
heightfield (130,050 triangles, 32,767 BVH nodes) after 100,000 warm queries.

- P50: 53.9 ms per 20,000 queries (2.70 µs/query)
- P95: 72.1 ms per 20,000 queries (3.61 µs/query)
- P99: 77.6 ms per 20,000 queries (3.88 µs/query)
- collision owner: 18,739,560 bytes
- all 700,000 warm and measured queries reported the expected contact

The benchmark page is
`experiments/browser-static-triangle-collision.html`. This intentionally measures
a large general triangle BVH; a later terrain-specific cell lookup may only replace
it after receiving its own contract and comparative seam/edited-terrain evidence.

The follow-on closed-form sphere/OBB query measured 20,000 calls at Chromium
P50/P95/P99 1.7/2.3/2.7 ms after 100,000 warm calls. Its benchmark page is
`experiments/browser-sphere-obb.html`.

The exact piecewise-quadratic capsule/AABB query measured 20,000 calls at
Chromium P50/P95/P99 1.1/1.6/1.6 ms. Its benchmark page is
`experiments/browser-capsule-aabb.html`.

Full 15-axis quaternion OBB SAT measured 20,000 calls at Chromium P50/P95/P99
19.9/21.6/22.4 ms. Its caller-owned 31-value scratch removes hot typed-array
construction. The benchmark page is `experiments/browser-obb-sat.html`.

Support-mapped convex distance with witnesses measured 20,000 translated-box
queries at Chromium P50/P95/P99 6.6/7.5/7.9 ms. The reusable owner is 376 bytes.
The benchmark page is `experiments/browser-convex-distance.html`.

The hybrid XPBD joint foundation solved 2,048 durable-ordered distance joints for
eight iterations at Chromium P50/P95/P99 1.4/2.0/2.3 ms. Its complete staged
positions, lambdas and handle columns own 296,984 bytes. The benchmark page is
`experiments/browser-joint-world.html`.

The upright-capsule controller performed 100 complete movements against 1,024
validated AABB candidates at Chromium P50/P95/P99 46.0/48.2/48.5 ms, or at most
0.485 ms per movement at P99. Its analytic scratch owner is 56 bytes. The
benchmark page is `experiments/browser-character-controller.html`.

Canonical replay of 600 fixed steps plus 600 durable-ID impulse commands measured
Chromium P50/P95/P99 1.1/1.4/1.6 ms. The 1,200-command typed trace owns 58,800
bytes and encodes to 67,220 checksummed bytes; thirty decodes took 9.1 ms total.
The benchmark page is `experiments/browser-physics-replay.html`.

Indexed scene/physics synchronization for 1,024 requested bodies measured
Chromium P50/P95/P99 2.7/3.1/3.2 ms for complete kinematic staging and
2.3/2.9/3.1 ms for complete dynamic publication. This is at most 0.0032 ms per
body at P99 and replaces the rejected linear-scan candidate, whose P99 was 27 ms.
The binding owns 346,168 explicitly measured bytes at this capacity and produced
the expected checksum 65,536. The benchmark page is
`experiments/browser-scene-physics-binding.html`.
