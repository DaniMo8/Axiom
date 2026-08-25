# authoritative terrain-world specifications

Status: APPROVED AND PRODUCTION-INTEGRATED  
Date: 2026-08-08

Research reconfirmed geometry clipmaps' nested regular grids, constant footprint
buffers, incremental windows, coarse prediction plus residual detail, and morph
bands. WebGL2 immutable texture storage is broadly available; Axiom will retain CPU
canonical millimetre heights and treat GPU windows as reconstructible derived data.
Primary evidence is recorded in `Research/TERRAIN_TEXTURE_RESEARCH.md`.

## Coordinate and ownership model

One world owns signed chunk coordinates `[-1048576,1048575]`, square resolution
`2^n+1` in `[17,257]`, spacing `[0.125,1024]` metres, seed uint32, maximum live chunks
`[1,4096]`, and maximum sparse edits `[1,1048576]`. Heights are signed Int32
millimetres in `[-10000000,10000000]`. Generator lattice values use uint32 integer
hashes. Three bounded value-noise octaves at 64/16/4-sample periods use smoothstep
interpolation and one explicit final integer-millimetre rounding; output is bounded
to approximately ±26 metres. Negative coordinates use mathematical floor division.
Complete preallocated typed ownership must not
exceed 256 MiB; excessive resolution/capacity/edit combinations reject before allocation.

Shared samples use canonical global sample coordinates:
`globalX=chunkX*(resolution-1)+localX` and likewise Z. Thus east/west and north/south
queries address one exact key and cannot diverge by generation or edit order.
Chunks own generated base arrays only while resident. Sparse edits are world-global,
survive chunk release/reallocation, and overlay the deterministic base.

## Closed API

- AX-TER-001 `createTerrainWorld(definition)` validates a deeply frozen exact data
  definition and preallocates bounded chunk/edit indexes and staging. Output is a
  unique frozen world with count/generation/byteLength/closed views.
- AX-TER-002 `allocateTerrainChunk(world, chunkX, chunkZ)` generates one absent chunk
  candidate, applies existing residuals, then publishes a safe generation handle.
  Duplicate coordinates or capacity exhaustion reject unchanged.
- AX-TER-003 `releaseTerrainChunk(world, handle)` releases one current resident chunk;
  stale/foreign handles reject. Persistent residual edits remain.
- AX-TER-004 `applyTerrainEdits(world, edits)` accepts a dense frozen array `[1,65536]`
  of distinct global integer sample coordinates and signed millimetre deltas
  `[-1000000,1000000]`. It validates capacity/range and stages every resulting height
  before atomically publishing residuals and updating all resident aliases. Output is
  a frozen receipt with edit count, affected chunk count, and generation.
- AX-TER-005 `sampleTerrainHeight(world, chunkX, chunkZ, localX, localZ)` accepts
  integer local samples `[0,resolution-1]`; output is exact finite metres. Resident
  and reconstructible absent queries are identical and allocation-free.
- AX-TER-006 `writeTerrainChunkHeights(world, handle, output)` validates a caller
  `Int32Array` of at least `resolution^2`, then publishes the exact complete
  millimetre grid. Returns sample count; stale/output failure is atomic.
- AX-TER-007 `readTerrainWorldSnapshot(world)` returns deeply frozen durable-order
  chunks, edit records, seed/spacing/resolution, generations, and explicit bytes.
- AX-TER-008 `destroyTerrainWorld(world)` authentically and idempotently releases all
  arrays/maps/strings; foreign worlds reject.

## Renderer product

- AX-TER-009 `createTerrainChunkScene(world, handle)` accepts a live terrain and
  current resident handle. It snapshots the complete grid once and produces one
  self-owned `DecodedGltfScene`: interleaved Float32 position/normal/UV,
  Uint16 or Uint32 grid indices, conservative sphere, one opaque rough terrain
  material, identity root node, no skins/animations, and one private 64×64 AX-TER-017
  procedural base-colour image. Normals use exact
  shared height samples with one-sided outer differences. Output is a frozen owner
  with nullable scene, chunk coordinates, sample/triangle/byte counts, and closed.
- AX-TER-010 `destroyTerrainChunkScene(owner)` authentically and idempotently releases
  the scene graph and all reachable typed arrays; foreign owners reject.

The decoded procedural image carries exact RGBA8 storage for AX-GPU-007 immutable
sRGB upload; it is not decoded through a browser codec and contains no executable
or external content. Creation is cold editor/streaming work, capped at 32 MiB per product, and never
aliases the mutable terrain. Existing products remain valid after later edits;
callers explicitly rebuild and atomically hand off a replacement.

- AX-TER-011 `createTerrainChunkCollision(world, handle)` accepts a live world and
  current resident chunk, snapshots exact millimetre heights to binary64 metres, and
  returns an independently owned AX-PHY-032 alternating-diagonal BVH. Render and
  collision vertices are identical before Float32 render rounding. Stale handles and
  excessive physics compilation budgets reject before caller publication. The caller
  destroys the returned owner with AX-PHY-031.

## Outdoor editor integration

- AX-APP-118 `initializeOutdoorTerrainIntegration(root, publishPreview)` requires
  labelled Preview, Raise, Lower, Reset controls and polite status output, creates a
  bounded default 33×33 terrain/chunk plus an AX-TER-012 error selector, and installs
  listeners publication-last. The preview block is measured before each publication;
  inactive derived products do not publish.
  The async publisher receives an independent AX-TER-009 product and must either
  synchronously take its scene into a candidate engine or reject. Output is a frozen
  owner exposing generation/closed.
- AX-APP-119 `previewOutdoorTerrain(integration)` builds and publishes the current
  chunk candidate. Concurrent requests reject; publisher failure destroys the
  candidate and preserves world/edit authority.
- AX-APP-120 `editOutdoorTerrain(integration, deltaMillimetres)` accepts integer
  `[-10000,-1] | [1,10000]`, edits the exact center global sample, then publishes a
  rebuilt candidate. Edit publication remains authoritative even if renderer handoff
  fails; status explicitly reports that the view is stale and Preview retries it.
- AX-APP-121 `resetOutdoorTerrain(integration)` candidate-creates the default world,
  swaps only after complete allocation, and releases prior terrain. Pending preview
  completion is invalidated.
- AX-APP-122 `destroyOutdoorTerrainIntegration(integration)` invalidates pending work,
  removes listeners, destroys terrain ownership, releases DOM/publisher references,
  and is authentic/idempotent; foreign owners reject.

Browser acceptance requires real PBR preview replacement, visible 2,048-triangle
terrain, Raise geometry change, Reset, context recovery, contained publisher failure,
keyboard controls, 320 px layout, no console errors, and standalone regeneration.

## Error-driven streaming selection

- AX-TER-012 `createTerrainLodSelector(definition)` validates a frozen definition
  with block capacity `[1,65536]`, viewport scale `[1,16384]` pixels, activation
  threshold `[0.125,16]` pixels, and hysteresis ratio `[0,0.5]`. It preallocates
  typed error, distance, active, and sorted-output ownership below 2 MiB. Output is
  an authentic frozen owner exposing capacity, active count, byte length, and closed.
- AX-TER-013 `updateTerrainLodBlocks(selector, updates)` atomically validates and
  publishes a frozen dense batch of distinct block indices, finite geometric error
  `[0,1000000]` metres, and distance `(0,1000000000]` metres. Existing values remain
  on failure. Projected error is `error*viewportScale/distance`; inactive blocks
  activate strictly above the threshold plus hysteresis band and active blocks
  deactivate strictly below the threshold minus the band.
- AX-TER-014 `writeActiveTerrainLodBlocks(selector, output)` reevaluates every block
  in ascending durable index order and writes active indices to a caller-owned
  `Uint32Array` of at least `capacity`. Output and selector publication are atomic;
  the warm path constructs no typed storage and returns the active count.
- AX-TER-015 `readTerrainLodSnapshot(selector)` returns an independent frozen cold
  projection of scalar configuration and active indices.
- AX-TER-016 `destroyTerrainLodSelector(selector)` authentically and idempotently
  releases all typed ownership; foreign selectors reject.

The selector is a CPU submission authority, not terrain height authority. A block
that has not received a measurement uses zero error and remains inactive. Camera
jitter inside the hysteresis band cannot toggle residency. Streaming callers may
load or retire derived mesh/texture products only after a complete ordered result.

## Immutable procedural surface ownership

- AX-TER-017 `createTerrainSurfaceMap(world, handle, size)` snapshots a current
  chunk into a power-of-two RGBA8 surface map of size `[16,512]`. RGB is a
  deterministic tileable sRGB base colour derived from canonical height, slope,
  and coordinate hash; alpha is linear roughness. It retains no world reference,
  exposes no pixel array, owns at most 1 MiB, and publishes only after every byte
  is generated.
- AX-TER-018 `writeTerrainSurfacePixels(owner, output)` copies the complete RGBA8
  map into a caller `Uint8Array` of exact byte length and returns the byte count.
  Invalid output does not mutate it; repeated writes are byte-identical.
- AX-TER-019 `readTerrainSurfaceSnapshot(owner)` returns frozen size, byte length,
  deterministic uint32 content hash, source chunk coordinate, and closed state;
  it never exposes pixels.
- AX-TER-020 `destroyTerrainSurfaceMap(owner)` authentically and idempotently
  releases pixel ownership; foreign owners reject.

Sampling maps boundary texels to canonical global terrain samples, so independently
generated adjacent maps share exact border bytes. The map is derived and may be
regenerated after context loss; gameplay never reads colour or roughness bytes.

## Acceptance

Flat/shared edges and all four corners; negative/maximum coordinates; reversed chunk
and edit order; resident/absent equality; edit persistence across release; duplicate,
overflow, stale, malformed, and Int32 height failure atomicity; independent generator
oracle; 10,000 randomized border edits with zero height/collision seams; maximum
ownership; zero typed-array construction in warm samples/writes; Chromium P50/P95/P99;
and production terrain editor/render/collision use before milestone closure.
