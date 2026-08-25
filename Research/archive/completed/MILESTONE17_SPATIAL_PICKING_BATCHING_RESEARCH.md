# Milestone 17 spatial, picking, and batching research

Date: 2026-08-06  
Status: REVIEWED; MEASURED ADOPTION DECISIONS RECORDED

The current production asset has one visible instance. Mesh GPU resources are
already shared by every node instance, visibility is stored in fixed queues,
and Milestone 15 sorts only the blended subset. Existing approved camera-ray,
ray-sphere, and ray-AABB functions form the picking narrow/broad phase.

A 100,000-sphere worst-case visibility scan measured 14.93 ms P50 and 16.31 ms
P95 in Node. This proves a hierarchy will be necessary for large editor scenes,
but also that building/refitting one for today's one-instance scene would add
memory and invalidation complexity with no measurable frame benefit.

Khronos describes `WEBGL_multi_draw` as an optional extension intended to lower
submission overhead for many parts. It is not a maximum-compatibility baseline.
Core instancing is useful only when geometry and material state are shared; the
present default scene has no repeated draw. Both therefore remain capability-
gated future optimizations, not unconditional architecture.

Source: https://registry.khronos.org/webgl/extensions/WEBGL_multi_draw/

Decision: retain linear stable queues up to 4,096 instances. Milestone 19 scene
authoring must introduce a deterministic dynamic AABB tree before allowing a
scene above that threshold. Picking uses the approved ray primitives against
the same measured broad-phase contract. Do not add a dormant tree or batching
buffers to every small scene.
