# reactive water, sand, grass, and shared-field research

Status: RESEARCH — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## Evidence and scope

Shallow-water solvers track depth and horizontal momentum and explicit methods are
constrained by a CFL stability condition. Axiom uses a bounded local shallow-water
tile only where water gameplay needs propagation; oceans/lakes use analytic base
surfaces plus sparse interaction residuals.
<https://doi.org/10.1016/j.compfluid.2017.11.003>
<https://epubs.siam.org/doi/10.1137/19M128363X>

Position Based Fluids offers stable particle incompressibility for splash-scale
detail but is not selected as the large-water authority; it remains a cosmetic
candidate under M30 ownership. <https://doi.org/10.1145/2461912.2461984>

Per-blade grass can react to gravity, wind, and collisions when culling/LOD retains
only visually important blades. Axiom derives blades statelessly and stores local
disturbance fields instead of persistent state per distant blade.
<https://www.cg.tuwien.ac.at/research/publications/2017/JAHRMANN-2017-RRTG/>

## Shared environmental field atlas

Terrain-aligned sparse tiles own wind residual `(x,z)`, disturbance `(x,z)`,
wetness, heat, fuel, water depth/momentum, and sand height/flux as separately
versioned channels. Analytic global wind/weather remains the base; tiles store only
local residuals. Each channel declares authoritative or cosmetic status, spatial
resolution, fixed update interval, boundary rule, decay, range, precision, and
producer/consumer permissions.

CPU authoritative tiles use deterministic typed arrays and conservative ledgers.
GPU cosmetic mirrors are one-way uploads; readback is forbidden. Producers stage
source terms into bounded canonical-order queues. A complete substep publishes all
affected channel generations together so fire, rain, water, sand, and vegetation do
not observe mixed-time fields.

## Water

Large bodies use analytic level/waves plus sparse residual ripple/foam tiles.
Gameplay flood tiles store bed elevation, nonnegative depth, and horizontal
momentum. A conservative finite-volume control computes fluxes, wet/dry fronts,
friction, sources, drains, and obstacles. The timestep is `min(fixedRemaining,
CFL*cellSize/max(|u|+sqrt(g*h)))`; bounded substeps fail or degrade explicitly.
Mass ledger records source, sink, boundary, clamp, and residual error.

Water rendering consumes analytic waves, simulated height/momentum, terrain depth,
foam, wetness, reflection tier, refraction, and shore masks. Gameplay queries CPU
state only. Splash particles are reconstructible cosmetics.

## Sand

Far/static sand is terrain material. Editable piles use a conservative heightfield
with angle-of-repose relaxation and bounded directional flux. A small pool of M27
grains represents hero interactions only, depositing mass back transactionally.
Heightfield and grain mass share one ledger. No million-rigidbody design is allowed.

## Grass and vegetation

Placement is stateless from terrain provenance, biome, cell, slot, and seed. Near
blades are instanced geometry; mid range uses fewer widened clusters; far range
becomes material coverage. Stable stochastic LOD selection avoids popping and
preserves approximate coverage. Vertex deformation samples analytic wind plus local
disturbance; persistent bend/damage is a sparse authoritative vegetation record,
not per-frame blade state.

## Cross-system rules

Rain deposits water/wetness and cools heat. Heat consumes fuel and emits M30 fire/
smoke events. Water moves sand only through bounded erosion/deposition exchange.
Bodies deposit disturbance impulses. Every exchange is unit-declared, clamped,
ledgered, and applied in canonical phase order: weather sources, heat/fuel, water,
sand, wetness, disturbance/wind decay, then cosmetic event extraction.

## Novel hypotheses

### H31-A — analytic base plus sparse residual atlas

Against full dense fields, must save >=80% memory in a 100 km traversal with 5%
active interaction, keep sampling within 1.25x, and reproduce seam/context recovery
within tolerance. Otherwise allocate explicit active-zone grids.

### H31-B — adaptive CFL tile cadence

Schedule inactive/still water less often while using exact accumulated time. Adopt
if CPU drops >=60%, mass error and dam-break arrival remain within tolerance, and
maximum visible latency is bounded. Active neighbor transitions must be seamless.

### H31-C — coverage-preserving stochastic grass LOD

Deterministically retain fewer blades while widening/darkening within calibrated
bounds. Adopt if geometry falls >=70%, spatial coverage error <=5%, temporal metric
passes camera motion, and selection is stable across presentation rates.

### H31-D — hybrid sand mass exchange

Use <=4,096 explicit grains near interaction and heightfield elsewhere. Adopt if
mass error <=0.1%, pile profile passes the angle corpus, CPU is >=10x faster than a
100k-grain control, and conversions do not visibly pop.

## Required experiments and Safe budgets

Dam break, basin conservation, dry/wet shore, obstacle, rainfall/drain, tile seam,
CFL attack, terrain edit, context loss; sand hopper, repose, grain conversion and
mass; 500k grass gust/trail/camera/LOD; crosswind fire in rain, roof shelter,
wetness/heat conservation, reordered producers, long decay, origin shift. Safe:
128 active 64x64 field tiles, <=48 MiB CPU, <=64 MiB GPU, <=2 ms CPU environmental
work, <=4 ms combined GPU water/grass, and explicit overflow/fairness diagnostics.

No production API is approved.
