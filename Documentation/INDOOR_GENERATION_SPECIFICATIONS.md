# bounded indoor-generation specifications

Status: APPROVED ISOLATED FOUNDATION — GEOMETRY INTEGRATION PENDING  
Version: 1.0.0  
Updated: 2026-08-07

Research: `../Research/SCENE_GENERATION_FLOW_RESEARCH.md`.

## Shared schema

All arrays are dense, unadorned, frozen, and contain frozen data-only records.
Durable IDs match `^[a-z][a-z0-9._-]{0,127}$` and are unique in their domain.

- `IndoorMissionNode`: `{ id, requiredCapabilities, acquiredKey, requiredKey }`.
  Capability mask is uint32. Key fields are `-1..15`; a node may acquire or require
  one key. The start cannot require a key. Every required key has exactly one
  acquisition node in this schema version.
- `IndoorMissionEdge`: `{ from, to }`, directed from node index `0..127` to a later
  topological node. No duplicate pair. The graph has 1..1,024 edges.
- `IndoorArchetype`: `{ id, capabilities, socketMask }`; socket bits are
  `+X,-X,+Y,-Y,+Z,-Z` (`1..32`), mask `1..63`, maximum 256 archetypes.
- `IndoorGenerationOverride`: `{ nodeId, archetypeId, expectedSignature, x, y, z,
  orientation }`; coordinates are integer cells `-32,768..32,767`, orientation `0..3`,
  and signature is `<archetypeId>:<unrotated socketMask>`.

Positions publish signed millimetres at exactly 8,000 mm horizontal and 4,000 mm
vertical cell spacing. Archetypes occupy one clearance cell. Rotations are quarter
turns around +Y; vertical sockets do not rotate.

## AX-GEN-001 — `createIndoorGenerationRecipe`

Signature: `(nodes, edges, archetypes, overrides, startNode, goalNode,
maximumAttempts = 8, maximumSearchNodes = 100000) => IndoorGenerationRecipe`.

Validates and independently owns 2..128 mission nodes, edges, 1..256 archetypes,
0..128 overrides, distinct start/goal indices, attempt range `1..8`, and search-node
range `1..100000`. The mission graph must be a DAG in index order, every node must be
reachable from start and able to reach goal or be an explicitly reachable optional
branch, and every required key must dominate its gate: removing all acquisition nodes
for that key must make the gate unreachable from start. Node degree must be `<=6` and
at least one archetype domain must satisfy capability and socket-count requirements.

Output is a deeply frozen, independently owned recipe. Errors are failure-atomic and
reject prototypes, accessors, symbols, sparse arrays, aliases across input arrays,
IDs, ranges, duplicates, self edges, unreachable nodes, cycles/back-edges, bypassable
gates, impossible domains, and duplicate overrides. Cold complexity `O(V*(V+E) + VA)`
for dominance and domains; maximum bounded by the declared ceilings.

## AX-GEN-002 — `generateIndoorLayout`

Signature: `(recipe: IndoorGenerationRecipe, seed: number) => IndoorGenerationResult`.

Seed is uint32. The bounded deterministic solver pre-rolls candidate order once per
attempt, then uses most-placed-neighbors, degree, and durable ID ordering. A candidate
must occupy a free integer cell, be adjacent in one of six directions to every already
placed graph neighbor, and expose reciprocal rotated sockets. Compatible overrides
pin node position/orientation/archetype. Signature/missing-target conflicts are frozen
records and leave that node unpinned; they are never silently applied.

The solver performs at most `maximumAttempts` and a cumulative
`maximumSearchNodes`. Success returns status `"solved"`, attempt `0..7`, search count,
independently owned typed columns for cell coordinates, archetype index and orientation,
edge socket directions, parent witness, acquired-key mask, and conflicts. Exhaustion
returns status `"exhausted"`, empty typed columns, exact bounded counts, and conflicts.
No partial layout escapes. Deterministic replay must be byte-identical.

Complexity is `O(attempts * searchNodes * (degree + archetypeDomain))`; search is cold.
Recursive depth is at most 128. No DOM, WebGL, clock, or host randomness dependency.

## AX-GEN-003 — `verifyIndoorLayout`

Signature: `(recipe: IndoorGenerationRecipe, result: IndoorGenerationResult) => boolean`.

Independently verifies solved results without calling AX-GEN-002: exact column lengths,
ranges, unique occupancy, override application/conflicts, archetype capability, rotated
reciprocal socket adjacency for every edge, parent witness, full directed reachability,
key dominance/acquisition witness, and published millimetre conversion safety.
Returns true only for a complete proof. Exhausted results return false after validating
their empty publication contract. Rejects foreign recipes/results and caller-mutated
facades. Complexity `O(V*(V+E))`, no mutation.

## Acceptance corpus

- 100,000 deterministic seeds over chain, star, balanced branch, multi-floor, cyclic
  spatial-adjacency/DAG mission, 16-key, and maximum 128-room fixtures;
- at least 90% solve within eight attempts and every solved output verifies;
- impossible socket, clearance, gate-bypass, and search-exhaustion fixtures;
- compatible override preservation plus missing/signature/occupancy conflicts;
- mutation, accessor, alias, numeric, maximum-limit, and failure-atomic tests;
- geometry-first place-and-repair control comparison;
- Node and Chromium P95 below 100 ms for representative 128-room recipes.
