# Milestone 17 spatial, picking, and batching decision record

Status: COMPLETE AS A MEASURED ARCHITECTURE GATE  
Date: 2026-08-06

- Picking foundations AX-RAY-001/002 and AX-COL-002 are approved and tested for
  camera rays, sphere/AABB hits, misses, tangencies, inside origins, parallel
  slabs, and invalid inputs.
- Scene primitive GPU ownership is shared across all node instances; lifecycle
  and multi-node tests prove no per-instance mesh duplication.
- Stable frustum queues and fixed material pass queues are production-integrated;
  only visible BLEND instances are sorted.
- The 100,000-instance linear scan measured 14.93 ms P50 / 16.31 ms P95. A
  dynamic AABB tree is mandatory before editor scenes exceed 4,096 instances.
- Production now rejects 4,097 or more selected-scene instances before instance
  or GPU allocation; the exact boundary is integration-tested.
- Instancing and `WEBGL_multi_draw` are rejected for unconditional use because
  the default workload has no repeated draw and multi-draw is optional.

This milestone deliberately establishes thresholds and ownership rules. Actual
editor selection and the dynamic tree belong to Milestone 19, where mutable
entity IDs and undo-safe scene edits exist. Milestone 17 is complete without
shipping dormant per-scene memory.
