# Unit command and formation specifications

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## Purpose

Selection and move orders are shared gameplay concepts. RTS armies, FPS squads and
NPC groups must use one bounded deterministic planner rather than genre-specific
movement code. The planner validates an authored command against the current unit
roster and emits destinations; navigation and locomotion remain separate owners.

## Shared records and limits

Unit and command IDs are lowercase 32-hex strings. `CommandableUnit` is an exact
frozen `{id,enabled,commandable}` record. Rosters contain `[1,65,535]` units sorted
by ID. A `UnitMoveCommand` is an exact frozen record containing a stable command
ID, selected unit IDs `[1,4,096]` sorted ascending, target `[x,y,z]`, normalized
ground-plane forward `[x,z]`, formation `line|grid|wedge`, and spacing `[0.1,100]`
world metres. Coordinates are finite in `[-1,000,000,1,000,000]`.

Reports own frozen canonical diagnostics. Diagnostic codes are `unknown-unit`,
`disabled-unit`, `not-commandable`, or `destination-out-of-bounds`. Invalid record
shape, ownership, ordering, identity, numeric range and capacity throw before work.
Roster-state or generated-destination failures return `accepted:false` without any
assignment, allowing UI and AI to display every rejection at once.

## AX-CMD-001 — `planUnitMoveCommand`

Input: frozen canonical roster and one frozen command.  
Output: deeply frozen `{accepted,commandId,assignments,diagnostics}`. Successful
assignments contain `{entityId,destination}` in selected-ID order.

Formation positions are centered on the target. `line` distributes units along
the right axis. `grid` uses `ceil(sqrt(count))` columns and centered rows/columns.
`wedge` places rank zero at the target then alternates left/right positions on
successive depth ranks. Forward establishes depth and its perpendicular right axis.
All arithmetic is canonicalized through `Math.fround`; negative zero becomes zero.

Mutation: none. Ownership: no input arrays or records escape. Complexity:
`O(U + S log U)` using a cold roster index; output allocation is bounded to the
selection. Compatibility: ES2022 only. The function calls no navigation, physics,
DOM or renderer APIs.

Tests cover all formations, odd/even centering, stable reorder determinism, maximum
selection, all diagnostic types, atomic rejection, malformed ownership, duplicates,
zero/non-normalized forward, coordinate overflow, frozen outputs, finite results and
input non-mutation.

## AX-CMD-002 — `createUnitNavigationDispatch`

Input: an accepted frozen AX-CMD-001 plan; a frozen canonical position roster
`[1,65,535]` of exact `{entityId,position}` records sorted by entity ID; and finite
arrival radius `[0.01,100]` metres. Rejected plans are not dispatchable.

Output: deeply frozen `{commandId,arrivedCount,pendingCount,entries}`. Entries retain
selected-ID order and contain independently owned source position, destination,
distance and `arrived|pending` state. Arrival is inclusive. Missing unit positions,
malformed plans/positions, non-finite coordinates and bounds reject atomically.

Mutation: none. Complexity: `O(P + A log P)`. Allocation is bounded and cold at
command dispatch or observation cadence. Navigation path owners consume pending
destinations; this function does not claim path reachability or locomotion.

## Verification evidence

`tests/unit-command-formation.test.ts` verifies exact line/grid/wedge placement,
odd/even centering behavior, all roster diagnostics, atomic destination-overflow
rejection, deterministic independent ownership, canonical ordering, malformed and
numeric rejection, frozen output, input non-mutation, 4,096-unit capacity, inclusive
arrival, pending dispatch, missing-position rejection and rejected-plan containment.
