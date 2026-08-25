# Navigation grid authoring specification

Status: APPROVED — deterministic grid compiler verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-NAV-014 — `createAuthoredNavigationGrid`

Inputs are finite origin XYZ each `[-1e9,1e9]`, integer columns/rows `[1,2048]`
with at most 1,048,576 cells, cell size `[0.01,10000]` metres, exact `Uint8Array`
occupancy (`0` walkable, `1` blocked), and uint32 deterministic seed. Output is one
AX-NAV-001 mesh with stable 32-hex cell identities, one generation-one tile and
bidirectional four-neighbour edges whose cost equals cell size. A wholly blocked,
non-binary, mismatched or out-of-range grid rejects before mesh ownership exists.

The compiler is genre-neutral: terrain painting, indoor blockouts and procedural
generators can all publish the same occupancy contract. It intentionally excludes
diagonal corner cutting; authored off-mesh links remain a separate explicit layer.

`tests/navigation-grid-authoring.test.ts` verifies stable positions, hole topology,
bidirectional edge count/cost, close ownership and invalid-grid edge cases.

## AX-APP-230 — `initializeNavigationGridUi`

Input is a document with connected labelled native columns, rows, cell-size and
comma-separated blocked-rank controls plus Build button and live status. Output owns
at most one AX-NAV-014 preview. Build parses unique in-range integer ranks, creates a
candidate first, then atomically replaces and destroys the prior mesh. Failure keeps
the prior preview and publishes contained plain text. It installs one click listener.

## AX-APP-231 — `destroyNavigationGridUi`

Authentic/idempotent teardown removes the exact listener and destroys the current
preview. `tests/navigation-grid-ui.test.ts` verifies build, replacement, retained
preview on invalid input, status projection and exact teardown.
