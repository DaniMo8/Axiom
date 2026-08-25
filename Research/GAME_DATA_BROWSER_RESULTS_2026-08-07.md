# browser experiment evidence

Status: MEASURED CHROMIUM EVIDENCE — PARTIAL  
Date: 2026-08-07

Environment: in-app Chromium 151 on Windows (`Win64; x64`), served from
`http://127.0.0.1:4173/experiments/m24-browser-benchmark.html`.

- Twenty warmed 100,000-node/1%-dirty derived-DAG samples are checksum-exact.
- Full-dirty fallback evaluates exactly 100,000 nodes and matches the oracle.
- Corrected compute-only speedup is `0.4000x` P50 and `0.6667x` P95, rejecting
  H24-B's required `3x` threshold.
- Layout checksums match at 1/10/25/50/100% occupancy. At 100%, dense is 800,000
  bytes versus 1,200,000 sparse and measures 4.3 versus 5.7 ms for 20 read rounds.
- 1,000 modifier removal/expiry samples remain exact. Timer-limited P99 is
  `0.1000 ms` for both ordered scan and rebuild, so the removal rejection does not fire.

This covers one Chromium/browser/hardware combination only. Edge, Firefox, Safari,
mobile, long-run allocation/GC, and all modifier phases remain.
