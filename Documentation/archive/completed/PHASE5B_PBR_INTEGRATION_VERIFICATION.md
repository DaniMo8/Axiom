# Phase 5B PBR integration verification

Status: PASSED  
Date: 2026-08-02

| Measurement | Result |
|---|---:|
| Asset | `test.glb` |
| Visible primitives | 1 / 1 |
| Triangles | 253,544 |
| Drawing-buffer scale | 200% |
| Texture-inclusive GPU estimate | 72.0 MiB |
| Fresh-load P95 with startup history | 13.90 ms |
| Warm/restarted frame P95 | 7.00 ms |
| Warm Tier 2 GPU elapsed | 0.15–0.16 ms |

Visual review confirmed correct material and normal detail. Stopped screenshots
were byte-identical; restart and context restoration recreated every resource
class. Stored tangents remain rejected because Tier 2 added only about 0.022 ms
median GPU time over Tier 1, insufficient to justify 2,649,216 bytes.

The AX-GPU-015 tier amendment and AX-APP-013/016/017/018 PBR composition are
APPROVED. Registry remains 5.0.0 because no new export was introduced.
