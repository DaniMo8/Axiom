# Milestone 14 attribute-QEM iteration record

Date: 2026-08-06  
Status: MEASURED — AX-GEO-006 NOT APPROVED

All runs used `human-rigged.glb`, four animation poses, bidirectional AX-GEO-005
validation, target ratio 0.75, 0.01 pose-position limit, 0.02 UV limit, and 0.1
influence L1 limit.

| Variant | Reduction | Build | Maximum normal | Decision |
|---|---:|---:|---:|---|
| Initial attribute QEM | 27.38% | 4.47 s | ~89.99° | Reject: feature loss |
| 15° retained-face gate | 27.10% | 5.00 s | ~89.86° | Reject: feature erasure |
| Bind boundary/seam/crease locks | 25.57% | 8.61 s | ~89.94° animated | Reject: pose crease loss |
| All-pose commit checks | 25.48% | 16.73 s | ~89.40° | Reject: pre-existing pose creases |
| All-pose hard crease locks, 15° | 25.17% | 26.12 s | 33.48° | Reject: normal gate |
| All-pose hard crease locks, 7.5° | 12.39% | 37.71 s | 14.24° | Reject: reduction gate |
| Constrained crease chains, 7.5° | 17.14% | 55.09 s | 24.38° | Reject: both gates |

Local endpoint constraints cannot satisfy both the 25% reduction and 15°
whole-surface normal gates on this asset. The next design step is a feature-line
quadric penalty with source-relative face provenance, not another threshold
sweep. Current numeric output is in `MILESTONE14_ATTRIBUTE_QEM_RESULTS.json`.
