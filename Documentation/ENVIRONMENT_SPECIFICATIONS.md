# reactive environment specifications

Status: approved and production-integrated  
Date: 2026-08-08

Research and rejected/adopted hypotheses are canonical in
`../Research/REACTIVE_ENVIRONMENT_RESEARCH.md` and its experiment results.
The first authority is the shared transactional field that prevents mixed-time fire,
rain, water, sand, and vegetation observations.

## Shared sparse field atlas

- AX-ENV-001 `createEnvironmentAtlas(tileCapacity)` validates `[1,128]` and
  preallocates generation handles, signed tile coordinates, and five 16×16 Float32
  channels: wind X/Z metres/second, wetness `[0,1]`, heat `[0,2000]` kelvin residual,
  and disturbance `[0,1]`. Complete ownership must stay below 48 MiB.
- AX-ENV-002 `allocateEnvironmentTile(atlas, tileX, tileZ)` accepts signed integer
  coordinates `[-1048576,1048575]`, rejects duplicates/capacity, zeroes a reclaimed
  slot, and returns a generation handle.
- AX-ENV-003 `releaseEnvironmentTile(atlas, handle)` rejects stale/foreign handles,
  zeroes all five channels, and retires the generation.
- AX-ENV-004 `applyEnvironmentCommands(atlas, commands)` accepts a frozen dense batch
  `[1,4096]` of distinct live handle/local-cell pairs and finite channel deltas bounded
  to ±1000. It stages every clamped f32 result, then publishes all channels and one
  atlas generation atomically in input order. Failure changes nothing.
- AX-ENV-005 `writeEnvironmentSample(atlas, handle, x, z, output)` validates local
  integer `[0,15]` and caller Float32Array length ≥5, then writes all channels with no
  allocation. Invalid input preserves output.
- AX-ENV-006 `readEnvironmentAtlasSnapshot(atlas)` returns an independent frozen cold
  projection of generation, bytes, and durable-order tile coordinates/handles.
- AX-ENV-007 `destroyEnvironmentAtlas(atlas)` authentically/idempotently releases all
  typed ownership and invalidates handles; foreign owners reject.

The atlas stores residual truth only; analytic wind/weather remains separate. GPU
mirrors are derived one-way uploads and cannot feed gameplay. Required evidence:
transaction rollback at every command, reversed independent cells, clamp boundaries,
stale generations, maximum bytes, zero warm typed construction, 100 km coordinates,
Chromium P50/P95/P99, production cross-system adoption, and teardown.

## Conservative local water tile

- AX-WAT-001 `createShallowWaterTile(cellSize, maximumDepth)` owns 16×16 Float64
  depth/delta arrays; cell size `[0.125,64]` m and depth `(0,1000]` m.
- AX-WAT-002 `addShallowWater(tile,x,z,depth)` atomically adds finite depth `(0,100]`
  to one cell, rejecting the configured maximum unchanged, and records source depth.
- AX-WAT-003 `stepShallowWater(tile,deltaSeconds)` accepts `(0,1/30]`, uses bounded
  east/south pair fluxes with coefficient `min(0.2,delta/cellSize)`, and publishes
  every depth together. Closed boundaries and paired fluxes conserve total depth.
- AX-WAT-004 `writeShallowWaterDepths(tile,output)` copies all 256 depths into an
  exact caller Float64Array and returns 256 without allocating.
- AX-WAT-005 `readShallowWaterSnapshot(tile)` returns frozen generation, total depth,
  source depth, maximum cell depth, and explicit bytes.
- AX-WAT-006 `destroyShallowWaterTile(tile)` authentic/idempotently releases arrays.

This is a bounded gameplay/local-ripple control, not an ocean renderer. Acceptance
requires dam/spread, closed mass, dry cells, maximum rejection, hostile timestep,
zero warm typed construction, browser timing, production exchange, and teardown.

## Conservative sand heightfield

- AX-SND-001 `createSandHeightfield(cellSize,reposeDegrees,maximumHeight)` owns
  16×16 Float64 height/delta arrays; size `[0.125,64]` m, repose `[1,60]` degrees,
  and maximum `(0,1000]` m.
- AX-SND-002 `addSandHeight(field,x,z,height)` atomically adds `(0,100]` m below the
  configured maximum and records source height.
- AX-SND-003 `relaxSandHeightfield(field,iterations)` accepts integer `[1,256]` and
  applies paired east/south transfers of half the excess above
  `tan(repose)*cellSize`, publishing each iteration together without losing mass.
- AX-SND-004 `writeSandHeights(field,output)`, AX-SND-005
  `readSandHeightfieldSnapshot(field)`, and AX-SND-006 `destroySandHeightfield(field)`
  provide allocation-free complete copy, frozen mass/slope/byte diagnostics, and
  authentic idempotent teardown.

## Stateless grass population and coverage LOD

- AX-GRS-001 `createGrassPopulation(definition)` accepts one frozen definition
  containing unsigned seed, blade count `[1,500000]`, rectangular extent
  `(0,10000]` metres per axis, blade height `[0.01,10]` metres, and retention
  denominator `1|2|4|8`. It owns only a four-float scratch record; blade state is
  reconstructed from identity and never stored per blade.
- AX-GRS-002 `setGrassResponse(population,windX,windZ,disturbance)` atomically
  publishes finite wind `[-1000,1000]` metres/second and disturbance `[0,1]`.
  Exact repeated values do not advance the generation.
- AX-GRS-003 `writeGrassInstances(population,output)` writes every retained blade
  as `(x,y,z,signedSize)` to an exact caller Float32Array. Stable hash selection
  retains approximately `1/denominator`; signed size is scaled by the denominator
  so point-streak coverage is conserved. Wind bends position without changing
  stable membership. Invalid input leaves the output unchanged.
- AX-GRS-004 `hashGrassInstances(population)` computes a deterministic FNV-1a
  diagnostic over quantized published values without constructing typed storage.
- AX-GRS-005 `readGrassPopulationSnapshot(population)` returns a frozen cold
  projection of definition, retained count, generation, response, and owned bytes.
- AX-GRS-006 `destroyGrassPopulation(population)` authentic/idempotently releases
  scratch ownership and invalidates later operations.

Required evidence includes exact 500,000-blade bounds, deterministic retained
membership, coverage error below 1%, 30/60/144 Hz independence, invalid-definition
and output rollback, zero warm typed construction, lifecycle, Chromium timing,
production visibility, context reconstruction, and budget-tier downscaling.
