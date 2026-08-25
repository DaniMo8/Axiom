# outdoor terrain and procedural-texture research

Status: RESEARCH — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## Evidence and selected control

Geometry clipmaps use nested regular grids, incremental toroidal updates, constant
mesh buffers, mipmapped height data, transition morphing, and coarse-prediction
residuals. Their steady draw structure and graceful degradation suit WebGL2 and
budget hardware better than per-frame irregular triangulation, so a CPU-owned
height pyramid plus GPU clipmap rings is the primary candidate.
<https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-2-terrain-rendering-using-gpu-based-geometry>

Hash-based procedural noise can trade texture bandwidth for computation. Axiom
requires a self-written integer-hash implementation and exact CPU/GPU corpus; no
external noise code or opaque platform PRNG is accepted.
<https://arxiv.org/abs/1903.12270>

## Authoritative terrain ownership

World positions use signed integer chunk coordinates plus scene-local binary64
metres. A chunk owns an immutable generator recipe/version/seed, base signed 32-bit
millimetre heights, sparse edit pages, material/biome weights, min/max/error
pyramids, collision generation, and derived-product generations. Neighbor samples
on shared borders have one canonical owner; consumers never independently generate
both copies.

The render height is `base + sparseResidual`. Collision samples the same published
height owner; visual-only displacement cannot affect gameplay. Editing stages a
copy-on-write page transaction, updates exact dirty pyramid regions, collision,
navigation, vegetation, water drainage, and GPU residency, then publishes all
generations together. Undo stores compressed before/after pages under M20 caps.

Origin rebasing changes only the local transform origin. Chunk IDs, procedural
coordinates, seeds, physics state, navigation references, and save records remain
stable. Rebase occurs at a fixed-tick boundary through one transaction.

## Generation and textures

Generation is a provenance DAG: continental/tectonic low frequency, ridged uplifts,
domain-warped detail, hydrology/erosion, climate, biome, surface material, object
placement, and derived maps. Each node is versioned, bounded, cacheable, and domain-
seeded. Untouched outputs regenerate; edited residual pages survive compatible
changes and report conflicts otherwise.

Hydraulic/thermal erosion uses integer or explicitly rounded conservative ledgers
for water, sediment, and height. It is an offline/editor derived process initially,
not a per-frame runtime simulation. Every iteration has an operation ceiling.

Procedural surface output includes linear base color, tangent-space normal,
roughness, occlusion, and material weights. Textures are tileable by construction,
generate complete mip chains, and use the immutable sRGB/linear ownership rules.
GPU generation is cosmetic/derived; canonical CPU bytes remain reconstructible.

## Rendering/streaming

Fixed clipmap block geometry is instanced into nested rings. Height and weight
windows update incrementally under upload budgets. Morph bands converge fine
heights to the coarser level; explicit fix-up strips/skirt fallback prevent cracks.
M23 frustum and min/max bounds cull blocks. A unified governor chooses active ring
count, resolution, material layers, and update rate without changing collision.

## Novel hypotheses

### H29-A — analytic base plus sparse residual

Against storing fully edited chunks, reconstruct base from provenance and store only
edited 32x32 pages. Adopt if a 1%-edited 100 km world saves at least 80% persisted
bytes, edit/read P95 stays within 1.25x, and regeneration preserves every edit.

### H29-B — shared-border single ownership

Canonical west/south ownership plus dependent ghost samples must yield zero exact
height/normal/collision seam differences across randomized generation/edit order,
with <=2% memory overhead. Reject any design requiring repair after publication.

### H29-C — error-driven clipmap activation

Use min/max geometric error and projected pixels rather than distance alone. Adopt
if triangles fall by at least 30% at equal image error, P95 CPU remains <=0.5 ms,
and hysteresis prevents temporal toggling in the traversal corpus.

### H29-D — compiled material micrograph

Compile bounded surface graphs to shared GLSL variants and CPU thumbnail bytecode.
Adopt if 95% of the golden corpus uses <=8 texture reads and <=64 scalar ops,
variants stay <=32/tier, and CPU/GPU outputs meet tolerance. Otherwise retain fixed
layer blending.

## Required experiments and budgets

Exact CPU/GPU noise corpus; 100 km traversal and origin shifts; every LOD seam and
corner; morph flicker; randomized edits across borders; generator-version conflict;
erosion conservation; collision/render agreement; cancellation/context recovery;
Safe GPU <=128 MiB terrain, CPU <=256 MiB, <=2 MiB/frame uploads, <=0.75 ms CPU
submission, <=3 ms GPU terrain, and explicit residency overflow.

## Authoritative terrain foundation result — 2026-08-08

AX-TER-001–008 implement the selected analytic-base plus sparse-residual world with
canonical global border coordinates, generation handles, resident typed grids,
allocation-free reconstruction, persistent edits, exact 256 MiB rejection, and
complete teardown. Shared east/west, north/south, and three-way corner samples remain
bit-identical before and after edits; reversed 1,000-edit publication is identical.

Chromium owns 64 resident 65×65 chunks plus 65,536-edit capacity in 4,490,624
explicit bytes. Ten thousand reconstructed samples plus 64 complete caller-grid
publications measure P50/P95/P99 0.8/2.1/3.0 ms. The benchmark is
`experiments/browser-terrain-world.html`. These functions are approved foundations;
production editor/render/collision adoption remains the milestone closure gate.

AX-TER-009/010 convert one current resident chunk into an independent immutable
image-free renderer product. Adjacent products have bit-identical shared positions
and central-difference normals, edits do not mutate prior products, and 257×257
selects Uint32 indices below the 32 MiB product cap. Real Chromium rendered the
33×33 product through the production PBR Tier 2 path as one visible primitive and
2,048 triangles with no startup failure. The page is
`experiments/browser-terrain-render.html`.

AX-APP-118–122 pass real Chromium Preview → Raise → Reset control flow. Two
independent 2,048-triangle products publish, the edit persists authoritatively before
render handoff, reset reaches generation 4, and status remains atomic. The isolated
adapter page is `experiments/browser-outdoor-terrain-integration.html`. The functions
are approved for production SceneEngine handoff.

AX-TER-011 compiles the same published millimetre grid into the approved alternating-
diagonal static collision BVH. The 33×33 product owns exactly 2,048 triangles; a
center edit changes the independent geometry hash while leaving the prior collision
owner valid. Render/collision height provenance is now singular.

## Surface and streaming result — 2026-08-08

The white-noise-per-vertex control was rejected during live visual QA: although
bounded and seam-exact, ±200 metre independent samples made the surface camera-
hostile and physically implausible. The adopted base is three deterministic
smoothstep value-noise octaves (64/16/4 samples, 20/5/1 metre amplitudes) with
explicit millimetre rounding. All border, edit-order, collision, and negative-
coordinate gates remain exact while the terrain becomes continuous.

AX-TER-017–020 own a private deterministic 64×64 procedural surface used by the
production terrain scene. Adjacent chunk border RGBA bytes match, edited regeneration
changes the content hash without mutating earlier owners, and hostile sizes/outputs
are failure-atomic. SceneEngine uploads the copied bytes through AX-GPU-007 immutable
`SRGB8_ALPHA8` storage; context recovery regenerates the GPU owner from CPU bytes.

AX-TER-012–016 adopt H29-C as a bounded typed selector. A 4,096-block Chromium run
owns 167,936 bytes, selects 632 blocks, and measures P50/P95/P99 of 0/0.4/0.9 ms.
P95 satisfies the predeclared 0.5 ms gate; the P99 spike is recorded for governor
headroom rather than hidden. Production preview exercises the same hysteretic gate
before publishing its terrain product and reports `LOD 1/1`.
