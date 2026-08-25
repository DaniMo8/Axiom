# Physics, environments, terrain, and procedural-content scope review

Status: RESEARCHED SCOPE — NO FUNCTIONS APPROVED  
Date: 2026-08-06

Cross-system evidence, experiments, and rejection gates are authoritative in
`RESEARCH_EVIDENCE_MATRIX.md`; this file owns detailed simulation/environment scope.

## Governing conclusion

Independent mathematical, physical-effects, and engine-programming reviews
converged on a two-resolution world:

1. coarse deterministic CPU truth for gameplay, collision, terrain height,
   damage, wetness, heat, deposits, and replay;
2. high-count GPU or analytic presentation for fire, smoke, rain, splashes,
   fog detail, water detail, sand grains, and vegetation.

GPU effects never decide gameplay and require no synchronous readback. Both
domains consume the same bounded tick-stamped events and environment fields.

## Required update order

`input snapshot -> fixed simulation ticks -> animation/root desired motion ->
physics -> terrain/environment truth -> bounded events -> interpolated render
snapshot -> visibility/LOD/sort -> cosmetic effects -> render passes`

Coupling is one-way within a tick. Feedback is deferred to a defined later tick,
preventing order-dependent fire/wind/water/grass/gameplay loops.

## Physics and numerical policy

- Metre-kilogram-second units, dimension-scaled tolerances, capacity-bounded SoA
  bodies, generation handles, fixed 60 Hz stepping and stable ordering.
- Initial contacts: sphere, capsule, box, plane, and heightfield. Static BVHs and
  a deterministic dynamic broad phase precede general convex collision.
- Persistent manifolds, warm-started fixed-iteration sequential impulses,
  Coulomb friction, restitution thresholds, position correction, sleeping and
  explicit fast sphere/capsule sweeps.
- Root motion becomes desired kinematic/controller movement before collision;
  it is never a post-solve teleport.
- XPBD is a separate bounded constraint kernel for ropes, cloth, and local soft
  bodies. Bulk sand, water, smoke, and grass do not enter the rigid solver.
- Authoritative replay fixes tick, creation and pair order, seeds, iterations,
  and state-write rounding. Platform trigonometry is not treated as bit-exact.

## Shared sparse environment fields

Chunked fields carry wind, disturbance, wetness, heat, fog/smoke density,
shallow-water residual, and sand/soil state at independent dyadic frequencies.
The main scaling technique is **analytic base plus local residual**:

- wind: band-limited/divergence-free gust field plus nearby disturbances;
- water: Gerstner/spectral base plus bounded shallow-water tiles;
- fog: analytic height/distance extinction plus optional local density;
- terrain: deterministic base plus sparse ordered edits and erosion artifacts.

A camera-local disturbance atlas lets bodies write bounded bend, impulse,
wetness, and heat commands. Grass, water, particles, terrain materials, and fog
consume only the channels they require.

## Particles, fire, rain, and fog

- A preallocated CPU pool covers authoritative projectiles and safe-tier visual
  fallback. WebGL 2 transform-feedback ping-pong storage covers high-count
  cosmetic effects and reconstructs from seeds/events after context loss.
- Stateless populations derive rain/snow and ambient particles from
  `(seed, chunk, instance, absoluteTime)` with negligible persistent state.
- Fire combines buoyant emissive particles, coherent seeded turbulence,
  depth-aware smoke, and a small authoritative heat/damage volume.
- Rain is camera-centred, motion-streaked, approximately height/roof-collided,
  and emits bounded splash/wetness events.
- Baseline fog uses closed-form exponential transmittance. Higher tiers may add
  half-resolution local volumes after measurement.
- Cosmetic transparency is bucketed/batched; per-particle CPU sorting and GPU
  gameplay readback are prohibited.

## Water, sand, grass, terrain, and textures

- Large water uses 4–12 tiered analytic wave components, multiscale normals,
  Fresnel, depth absorption, shore attenuation, and foam. Local wave/shallow-
  water tiles enforce a documented CFL/Courant stability limit.
- Bulk sand is a conservative heightfield with angle-of-repose relaxation,
  compaction and wetness/cohesion. Discrete grains appear at avalanches,
  impacts, footsteps and wind pickup; mass sources/sinks remain explicit.
- Terrain owns deterministic height tiles, chunk-local coordinates, sparse edit
  layers, min/max pyramids, collision queries, seam-safe clipmap/patch geometry,
  provenance and geometric-error LOD.
- Generation combines uint32-hashed gradient/domain-warped noise, ridges,
  drainage/erosion bake, slope/curvature/moisture/sediment masks, biome
  placement, and manual edits. Texture recipes produce tileable colour, normal,
  roughness, and packed material masks through immutable colour-space owners.
- Grass placement/attributes derive from chunk seed and instance ID. Near blades
  use instancing, middle distance clumps/cards, far distance terrain response.
  Shared wind and bounded interaction volumes replace per-blade CPU bodies.

## Quality strategy

One unified governor controls render/effect resolution, particle rate, grass
density, water waves/tiles, fog volumes, and optional lighting. Degradation
protects silhouettes, nearby interaction, temporal stability, lighting and
material readability before raw density.

Provisional experiment tiers—not approved guarantees:

| Resource | Safe | Balanced | Showcase |
|---|---:|---:|---:|
| Active rigid bodies | 128 | 512 | 2,048 |
| Cosmetic particles | 2,000–16,000 | 16,000–64,000 | 64,000–200,000 |
| Apparent grass | 20,000–30,000 | 100,000–150,000 | 300,000–500,000 |
| Local field | none/32²–256² | 64²–512² | 128²–1024² local |
| Added environment GPU memory | <=48 MiB | <=96 MiB | <=192 MiB |

Actual limits require browser/GPU measurements. Authoritative physics targets
roughly 1.5–2.5 ms P95 by tier and never changes results to save render time.

## Validation and current blockers

Reference scenes cover stacks/friction/CCD/replay, terrain seams/regeneration,
fire crosswind/rain, water basin/shore, sand pile/hopper, grass gust/trail,
rain shelter/fog lighting, and an integrated windy rainstorm with fire
suppression. Every scene records P50/P95/P99 CPU/GPU time, bytes, overflow,
zero-hot-allocation, authoritative hashes, conservation/residuals, image error,
and temporal flicker/popping.

Prerequisites are M15 transparency/material ownership, M16 fixed simulation and
input, M17 spatial/instances/sorting, M18 capabilities, and M9 module cleanup.
M14 also needs a bidirectional whole-surface pose validator: AX-GEO-004 is only
a retained-vertex proxy and cannot approve silhouette or removed geometry.

## Primary references

- [WebGL 2](https://registry.khronos.org/webgl/specs/latest/2.0/)
- [Box2D simulation principles](https://box2d.org/documentation/md_simulation.html)
- [XPBD](https://doi.org/10.1145/2994258.2994272)
- [Small Steps](https://matthias-research.github.io/pages/publications/smallsteps.pdf)
- [Stable Fluids](https://www.josstam.com/publications)
- [Gerstner water model](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models)
- [Animating Sand as a Fluid](https://www.cs.ubc.ca/~rbridson/docs/zhu-siggraph05-sandfluid.pdf)
- [GPU grass](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-7-rendering-countless-blades-waving-grass)
- [Geometry Clipmaps](https://hhoppe.com/geomclipmap.pdf)
- [Improved Noise](https://dl.acm.org/doi/10.1145/566654.566636)
