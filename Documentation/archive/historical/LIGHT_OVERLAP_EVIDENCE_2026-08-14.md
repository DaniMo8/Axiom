# Light Overlap Path Decision — 2026-08-14

The AX-LGT-011 640×360 browser corpus was launched against the production local
server with 3-light baseline and 32-light overlap shaders. The managed in-app
browser connection was unavailable, and local Chrome's hardware GPU process exited
before producing a disjoint-query result. Therefore this run produced no admissible
GPU timing. In accordance with AX-LGT-011, the architecture decision remains
**retain bounded forward**: unavailable GPU evidence and CPU/software fallback data
cannot authorize Forward+ research or adoption.

The corpus and classifier tests remain production-governed. A future run may change
the decision only when `EXT_disjoint_timer_query_webgl2` produces valid, non-disjoint
P95 measurements exceeding either the 2 ms absolute gate or the 4× overlap gate.
