# portal visibility function specifications

Status: APPROVED TESTED FOUNDATION — NOT PRODUCTION-INTEGRATED  
Updated: 2026-08-07

## Scope and evidence basis

These contracts promote only the bounded 3D convex-portal visibility candidate.
They do not approve scene generation, scene handoff, room assignment, occluder
generation, or draw submission. The research basis is recorded in
`../Research/SCENE_FLOW_EXPERIMENT_RESULTS.md`: independent ray-slope,
rotated-frame, constructive non-parallel, randomized cyclic, camera-plane crossing,
Node, and Chromium corpora all pass. AX-CUL-006 through AX-CUL-008 now have direct
tests and governance approval as an isolated foundation. Application imports remain
forbidden until scene integration evidence passes.

## Shared numeric and ownership policy

- World coordinates and portal coefficients are finite IEEE-754 `number` values.
- Portal validation uses a zero-area epsilon of `1e-10`, planarity tolerance of
  `1e-8`, and consistent convex winding. NaN and infinities are rejected.
- Visibility clipping is conservative at `1e-10`. Camera-to-portal plane distance
  within `1e-8` is coplanar: an inside camera passes without a degenerate cone; an
  outside camera does not cross the portal.
- Portal polygons contain 3–16 ordered convex vertices. Collinear edge vertices are
  permitted only when the polygon retains non-zero area and consistent winding.
- Graph and workspace typed arrays are exclusive owners. Source authoring arrays are
  copied. Callers must not mutate published graph storage.
- Hot traversal performs no intentional allocation and never grows storage.
- Room ordering is ascending and independent of portal authoring order.
- No function calls a browser, DOM, GPU, filesystem, network, or external library API.

## AX-CUL-006 — `createPortalVisibilityGraph`

Purpose: validate and copy authoring portals into an immutable, room-grouped,
cache-friendly graph owner.

Inputs:

- `roomCount: number`: safe integer `[1, 1024]`.
- `portals: readonly PortalVisibilitySource[]`: length `[0, 65535]`.
- Each source has `from` and `to` safe integers `[0, roomCount - 1]`, `open: boolean`,
  and `vertices: readonly PortalVertex3[]` of length `[3, 16]`.
- Each vertex has exactly three finite coordinates in the inclusive engine world
  range `[-1e9, 1e9]`.

Output:

- `PortalVisibilityGraph`: frozen structural owner containing `roomCount`,
  `portalCount`, `Uint32Array offsets`, `Uint16Array targets`, `Uint8Array open`,
  `Uint32Array vertexOffsets`, `Float64Array vertices`, and `Float64Array portalPlanes`.
- Portals are stably grouped by `from`; vertices and planes are owned copies.

Failure and mutation:

- Throws `RangeError` for count, reference, coordinate, area, planarity, convexity,
  or polygon-cap violations.
- Validation completes before publication. Inputs are never mutated and no partial
  owner escapes.

## AX-CUL-007 — `createPortalVisibilityWorkspace`

Purpose: allocate every mutable buffer required by AX-CUL-008 once, outside the frame
loop.

Inputs:

- `roomCapacity: number`: safe integer `[1, 1024]`.
- `stateCapacity: number`: safe integer `[1, 65536]`.
- `planeCapacityPerState: number`: safe integer `[1, 256]`.
- `vertexCapacity: number`: safe integer `[3, 256]`; defaults to `32`.

Output:

- `PortalVisibilityWorkspace`: frozen structural owner containing typed state-room,
  multiword path, plane-count, plane, visible-room, polygon scratch, and two-counter
  buffers. `pathWordsPerState` is `ceil(roomCapacity / 32)`.
- Counter index `0` is the last successful state count; index `1` is the last
  successful output count. Both begin at zero.

Failure and mutation:

- Throws `RangeError` before allocation for a non-integer or out-of-range capacity.
- Allocation failure propagates without publishing a partial owner.

## AX-CUL-008 — `buildPortalRoomVisibility`

Purpose: traverse a validated 3D convex-portal graph from the current room, clip each
aperture by all path frusta, and publish an ascending conservative room list.

Inputs:

- `graph: PortalVisibilityGraph`: AX-CUL-006 owner with `roomCount <= workspace.roomCapacity`.
- `startRoom: number`: safe integer `[0, graph.roomCount - 1]`.
- `camera: Float64Array`: length at least 3; first three values finite and each in
  `[-1e9, 1e9]`.
- `workspace: PortalVisibilityWorkspace`: AX-CUL-007 owner. It must not share an
  `ArrayBuffer` with graph, camera, or output storage.
- `output: Uint16Array`: length at least `graph.roomCount`; must not alias graph,
  camera, or workspace storage.

Output:

- Returns the visible room count as a safe integer `[1, graph.roomCount]`.
- Writes exactly that many ascending room IDs to `output[0..count)`.
- Writes successful state and output counts to workspace counters `[0]` and `[1]`.
- Values in `output[count..]` are unspecified and are not cleared.

Failure and mutation:

- Throws `RangeError` for foreign/malformed owners, invalid camera/start room,
  prohibited aliasing, or insufficient room/state/plane/vertex/output capacity.
- Static input validation completes before workspace or output mutation.
- On traversal-capacity failure, counters become zero and `output` remains unchanged;
  scratch/state workspace bytes are unspecified and reusable on the next call.
- The successful hot path intentionally allocates no arrays, objects, closures,
  strings, promises, or host resources.

## Required approval evidence

1. Direct contract, minimum/maximum, invalid-owner, hostile geometry, and alias tests.
2. Failure-atomic output and counter tests for every capacity overflow.
3. Exact agreement with the allocation-heavy reference and independent oracles.
4. Reordered portal identity, deterministic hashes, camera-plane temporal sweep, and
   a scene larger than 64 rooms.
5. Warm allocation tripwire and Node/Chromium P95 measurement.
6. Integration test that intersects portal rooms with existing spatial/frustum
   candidates without changing entity order or admitting a false cull.
7. Governance approval before any application or main-loop import.

## AX-CUL-009 — `filterPortalVisibilityCandidates`

Status: APPROVED TESTED FOUNDATION — NOT PRODUCTION-INTEGRATED.

Purpose: stably intersect spatial-tree entity candidates with AX-CUL-008's visible
room mask before sphere/frustum refinement.

Inputs:

- `candidates: Float64Array`: one-based safe-integer instance IDs; length `[1, 1048575]`.
- `candidateCount: number`: safe integer `[0, candidates.length]`.
- `instanceRooms: Uint16Array`: room ID for every instance; length `[1, 1048575]`.
- `roomVisibility: Uint8Array`: length `[1, 1024]`; every element exactly `0` or `1`.
- Every candidate is in `[1, instanceRooms.length]`; every instance room is in
  `[0, roomVisibility.length - 1]`.

Output:

- Returns retained count `[0, candidateCount]` and stably compacts retained one-based
  IDs into `candidates[0..count)`. The suffix is unspecified.
- Exact input order and duplicate candidates are preserved.

Failure and mutation:

- Candidate, room, mask, range, and non-alias validation completes before mutation.
- Throws `RangeError` without changing candidates on any invalid input.
- Successful operation allocates nothing and is exact full-work fallback when every
  room is visible.

## AX-CUL-010 — `createPortalInstanceRooms`

Status: APPROVED TESTED FOUNDATION — NOT PRODUCTION-INTEGRATED.

Purpose: compile durable authored entity-to-room assignments into the dense per-
render-instance room column consumed by AX-CUL-009.

Inputs:

- `instanceEntityIds: readonly string[]`: frozen array, length `[1, 1048575]`, of
  canonical lowercase UUIDs. Duplicate UUIDs are allowed for multiple primitives of
  the same entity.
- `assignments: readonly PortalEntityRoomAssignment[]`: frozen array, length
  `[1, min(1048575, distinct instance UUID count)]`; each frozen exact record contains
  `entityId: string` and `room: number`.
- `roomCount: number`: safe integer `[1, 1024]`; every room is `[0, roomCount - 1]`.

Output:

- A new owned `Uint16Array(instanceEntityIds.length)` in exact instance order.
- Every duplicate instance UUID receives the same authored room.

Failure and mutation:

- Assignments must contain every distinct instance UUID exactly once and no unknown
  UUID. Missing, duplicate, unknown, malformed, uppercase, or out-of-range data throws
  `RangeError` before output publication.
- Inputs are not mutated or retained. The function is cold and may allocate a map.

## AX-APP-059 — `configureScenePortalVisibility`

Status: APPROVED AND PRODUCTION-INTEGRATED.

Purpose: atomically install or replace a complete authored portal layout on a live
scene engine.

Inputs:

- `engine: SceneEngine`: live owned engine.
- `roomCount: number`, `portals`, and `assignments`: exact AX-CUL-006 and AX-CUL-010
  inputs. Assignments address the engine's durable entity UUIDs.
- `initialRoom: number`: safe integer `[0, roomCount - 1]`.
- `stateCapacity: number`: safe integer `[1, 65536]`.
- `planeCapacityPerState: number`: safe integer `[1, 256]`.
- `vertexCapacity: number`: safe integer `[3, 256]`; defaults to `32`.

Output and mutation:

- Returns `void` after installing a new graph, workspace, dense instance rooms,
  visible-room output, Float64 camera scratch, and current room as one transaction.
- A failed create/validation/allocation leaves the prior portal configuration byte-
  and reference-identical. Inputs are not retained except through owned copies.
- Advances the camera/visibility dirty generation exactly once after success.

## AX-APP-060 — `setScenePortalRoom`

Status: APPROVED AND PRODUCTION-INTEGRATED.

Purpose: publish an authoritative room transition from collision/trigger logic.

- Inputs: live configured `SceneEngine` and safe integer room
  `[0, graph.roomCount - 1]`.
- Returns `false` without mutation when unchanged; otherwise stores the room,
  advances camera/visibility generation exactly once, and returns `true`.
- Foreign, closed, unconfigured, or out-of-range input throws before mutation.

## AX-APP-061 — `clearScenePortalVisibility`

Status: APPROVED AND PRODUCTION-INTEGRATED.

Purpose: remove portal filtering and restore the exact legacy spatial/frustum path.

- Input: live `SceneEngine`.
- Returns `false` when already clear. Otherwise clears every portal owner/reference,
  resets the current room to `-1`, advances camera/visibility generation exactly once,
  and returns `true`.
- Scene-engine teardown calls the same clearing semantics before final release.

## Application preparation order

For configured scenes only: update camera → AX-CUL-008 room traversal → spatial-tree
frustum query → AX-CUL-009 stable room intersection → existing exact sphere/frustum
refinement → material/canonical draw queues. Unconfigured scenes skip both portal
functions and preserve the prior candidate bytes and ordering.
