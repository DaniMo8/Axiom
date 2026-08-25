# AI and navigation function specifications

Status: COMPLETE — AX-AI-001–009, AX-PER-001–008, AX-NAV-001–013, AX-APP-099–106 APPROVED  
Version: 2.0.0  
Research authority: `../Research/AI_NAVIGATION_RESEARCH.md`

These contracts adopt event-indexed deterministic HSM scheduling and exact corridor
generation scans. The XOR corridor signature and current avoidance implementation
remain rejected. No function below may enter production before its isolated hostile,
oracle, allocation, lifecycle, browser, and compatibility gates pass.

## AX-AI-001 — `createAiStateProgram`

Input: a frozen dense state array `[1,65,535]`, frozen dense transition array
`[0,1,048,576]`, and event-kind count `[1,256]`. State records are exact
`{id,parent,initialChild}` using durable 128-bit lowercase IDs and indices `-1` or
within range. Transitions are exact `{id,source,target,eventKind,priority}` with
priority signed 16-bit. Output: unique frozen program owning canonical durable-rank
states, parent/depth data, initial-leaf closures, and event-indexed transition spans.
Parent cycles, invalid initial children, duplicate IDs, unreachable states, or
ambiguous initial ancestry reject before publication. No input aliases survive.

## AX-AI-002 — `createAiScheduler`

Input: live program, agent capacity `[1,100,000]`, event capacity `[1,1,048,576]`,
and maximum transitions per agent per service `[1,256]`. Output: unique frozen
scheduler with generation-safe agent slots, typed active-state/event/wake storage,
canonical durable-ID ordering scratch, and exact byte ledger. Allocation is bounded
and failure-complete.

## AX-AI-003 — `allocateAiAgent`

Input: live scheduler and unique durable 128-bit agent ID. Output: nonzero safe
integer generation handle. Starts at the program's canonical initial leaf, owns no
pending events, and publishes exactly once. Exhaustion, duplicate IDs, or invalid
identity preserve all authority.

## AX-AI-004 — `releaseAiAgent`

Input: live scheduler and current handle. Output: void. Clears the slot and pending
event ownership, advances the slot generation, and makes every stale handle reject.
Generation exhaustion retires the slot rather than aliasing it.

## AX-AI-005 — `publishAiEvent`

Input: live scheduler, current agent handle, event kind `[0,eventKindCount-1]`, and
authoritative tick `[0,2^53-1]`. Output: void. Appends to the bounded per-scheduler
typed event queue; duplicate `(agent,eventKind,tick)` events coalesce. Queue overflow,
stale handles, and tick regression preserve the queue byte-for-byte.

## AX-AI-006 — `serviceAiScheduler`

Input: live scheduler, authoritative tick `[0,2^53-1]`, and work-unit limit
`[1,1,000,000]`. Output: frozen receipt with events consumed, agents serviced,
transitions taken, deferred events, and generation. Events are ordered by tick then
durable agent ID then event kind. For each event, eligible transitions are chosen
from active leaf to root by greatest source depth, then greatest priority, then
durable transition ID. Exit/entry paths are compiled iteratively and the target's
initial descendants are entered. Each transition costs one work unit. Candidate
state and event cursors publish only after all selected work validates. Events that
cannot fit remain queued without starvation or reordering.

## AX-AI-007 — `readAiSchedulerSnapshot`

Input: live scheduler. Output: deeply frozen independent durable-ID ordered agent
states, pending event metadata, generations, counters, and exact owned bytes. This
is a cold editor/debug path.

## AX-AI-008 — `destroyAiScheduler`

Input: authentic scheduler. Output: void. Idempotently releases every typed buffer,
ID table, and program snapshot without closing the source program. Foreign owners
reject.

## AX-AI-009 — `destroyAiStateProgram`

Input: authentic program. Output: void. Idempotently releases compiled immutable
state/transition/event-index ownership. Foreign owners reject.

## AX-PER-001 — `createPerceptionScheduler`

Input: candidate capacity `[1,100,000]`, critical capacity `[0,capacity]`, and
maximum noncritical service gap `[1,65,535]` ticks. Output: unique frozen owner with
generation handles, fixed-width durable IDs, threat/staleness/critical columns,
allocation-free ordering scratch, exact byte ledger, and no callback authority.

## AX-PER-002 — `allocatePerceptionCandidate`

Input: live scheduler, unique durable 128-bit ID, critical boolean, threat
`[0,65,535]`, and initial authoritative tick `[0,2^53-1]`. Output: nonzero safe
generation handle. Critical-capacity and total-capacity exhaustion are distinct.
Failure preserves all columns and generations.

## AX-PER-003 — `updatePerceptionCandidate`

Input: live scheduler, current handle, critical boolean, threat `[0,65,535]`, and
tick not older than that candidate's last update. Output: void. Candidate-first
updates critical accounting and priority fields exactly once; stale handles/ticks
and capacity changes reject atomically.

## AX-PER-004 — `collectPerceptionRequests`

Input: live scheduler, authoritative tick `[0,2^53-1]`, ray budget
`[1,capacity]`, and caller `Float64Array` output with at least budget elements.
Output: request count. Writes exact safe generation handles in priority order:
critical first, then greatest service age, greatest threat, durable ID. Every live
critical candidate must fit the budget; otherwise the call rejects without output
or scheduler mutation. Selected candidates publish their last-service tick only
after the complete output validates. Maximum-gap violations are counted and placed
ahead of ordinary noncritical candidates, preserving bounded fairness.

## AX-PER-005 — `readPerceptionSchedulerSnapshot`

Input: live scheduler. Output: deeply frozen independent durable-order candidate
metadata, critical count, fairness violations, generation, and exact owned bytes.
Cold editor/debug path.

## AX-PER-006 — `releasePerceptionCandidate`

Input: live scheduler and current handle. Output: void. Releases the slot, updates
critical accounting, and advances or retires its generation without aliasing.

## AX-PER-007 — `destroyPerceptionScheduler`

Input: authentic scheduler. Output: void. Idempotently releases every typed and ID
owner. Foreign facades reject.

## AX-PER-008 — `testPerceptionRangeCone`

Input: finite observer/target positions in metres `[-1e9,1e9]`, normalized-or-
normalizable facing, maximum range `[0,1e9]`, and minimum cosine `[-1,1]`. Output:
boolean range/cone eligibility. Zero facing rejects; exact boundary range/cone
passes. Occlusion is intentionally excluded and must be supplied by M27 queries.

## AX-NAV-001 — `createNavigationMesh`

Input: frozen exact node definitions `[1,1,048,576]`, frozen exact directed edges
`[0,4,194,304]`, and tile count `[1,2,048]`. Nodes contain durable 128-bit ID,
finite position metres `[-1e9,1e9]`, tile `[0,tileCount-1]`, and nonzero Uint32 tile
generation. Edges contain source/target definition indices, finite cost `[0,1e12]`,
and off-mesh boolean; cost must be at least Euclidean endpoint distance so the
geometric heuristic remains admissible. Output: frozen independently owned mesh
with durable canonical node ranks, CSR adjacency, tile generations, and exact byte
ledger. Duplicate IDs/edges, noncanonical records, isolated invalid indices, or
generation disagreement within a tile reject before publication.

## AX-NAV-002 — `createNavigationQuery`

Input: live mesh and node-pool capacity `[1,min(mesh nodes,8,192)]`. Output: unique
frozen query owner with preallocated scores, parents, generation marks, binary heap,
heap positions, corridor, tile-generation, and funnel scratch. It snapshots mesh
authority and owns no mesh aliases exposed to callers.

## AX-NAV-003 — `findNavigationPath`

Input: live idle query, durable start/end node IDs, expansion limit
`[1,pool capacity]`, and caller Uint32 corridor output at least pool capacity long.
Output: frozen receipt `{status, corridorCount,cost,expanded}` where status is
`complete | partial | out-of-nodes | unreachable`. Uses deterministic A* with
ordering `(f,h,durable node ID)`, decrease-key typed heap, and exact nonnegative
costs. Pool exhaustion returns the best admissible partial corridor. Output and
query publication occur only after successful reconstruction; failure preserves
both. No recursion or hot typed-array construction.

## AX-NAV-004 — `validateNavigationCorridor`

Input: live mesh, caller node-rank corridor prefix, matching tile-generation prefix,
and count `[0,min(lengths,8,192)]`. Output: boolean. Exact-scans every node's current
tile generation; malformed ranks/counts reject. The rejected XOR signature is never
used as authority.

## AX-NAV-005 — `stringPullNavigationPortals`

Input: finite dense Float64 portal buffer containing left/right XZ pairs, including
degenerate start/end portals, `[2,8,193]` portals; caller Float64 output for at least
`portalCount+1` XZ points. Output: point count. Iterative funnel/string-pull uses
exact orientation predicates, deterministic boundary handling, validates all input
before output mutation, and constructs no typed arrays on the hot path.

## AX-NAV-006 — `readNavigationMeshSnapshot`

Input: live mesh. Output: deeply frozen independent durable-order node/edge/tile
metadata and exact byte ledger. Cold editor/debug path.

## AX-NAV-007 — `destroyNavigationQuery`

Input: authentic query owner. Output: void. Idempotently releases all pool/heap/path
scratch without closing the mesh. Foreign owners reject.

## AX-NAV-008 — `destroyNavigationMesh`

Input: authentic mesh. Output: void. Idempotently releases every compiled graph and
identity owner. Queries retain their independent snapshot; foreign owners reject.

Tile rebuild publication is deliberately deferred to AX-NAV-009+ until the
concurrent candidate/reader failure matrix passes. The isolated grid lab remains an
oracle rather than production code.

## AX-NAV-009 — `createNavigationWorld`

Input: live navigation mesh. Output: unique frozen world owning a complete
independent canonical mesh clone, generation zero, and no caller aliases. Failure
destroys partial ownership and preserves the source mesh.

## AX-NAV-010 — `publishNavigationWorldMesh`

Input: live world, exact expected generation `[0,2^53-1]`, and live staged mesh.
Output: new world generation. Independently clones and validates the candidate
before one pointer/generation publication, then destroys only the displaced
world-owned mesh. Stale generation or clone failure preserves the current world
byte-for-byte. Existing queries own snapshots and remain valid across publication.

## AX-NAV-011 — `createNavigationWorldQuery`

Input: live world and pool capacity `[1,min(current nodes,8,192)]`. Output: AX-NAV-002
query snapshot plus frozen captured world generation. Candidate creation completes
before returning and does not expose the world-owned mesh.

## AX-NAV-012 — `readNavigationWorldSnapshot`

Input: live world. Output: frozen `{generation,nodeCount,edgeCount,tileCount,
byteLength}` copied from current authority. It exposes no mesh facade.

## AX-NAV-013 — `destroyNavigationWorld`

Input: authentic world. Output: void. Idempotently destroys the current world-owned
mesh. Previously returned queries remain valid; foreign owners reject.

## Required isolated evidence

- Exact scripted patrol/chase/investigate/flee/interruption traces against a simple
  per-tick control, including reversed definition and event order.
- Random hierarchical programs, depth/priority/ID tie breaking, initial closures,
  multiple events at one tick, budget deferral, queue saturation, and stale handles.
- 10,000 sleeping agents with at least 10x fewer evaluations and 5x lower browser
  CPU than the control; full-wake fallback must be exact and no worse than 1.5x.
- No typed-array construction during 10,000 warmed service calls.
- Failure injection at every candidate-publication boundary and complete teardown.

## Production application tranche

### AX-APP-099 — `createGameAiCoordinator`

Input: none. Output: frozen owner containing one approved Guard HSM, AI scheduler,
perception scheduler, immutable four-waypoint navigation world/query, caller-owned
request/corridor buffers, and tick zero. Guard states are Patrol, Chase, and Dead;
alert/calm/defeated are closed typed events. Construction is failure-complete and
does not access DOM or renderer authority.

### AX-APP-100 — `advanceGameAiCoordinator`

Input: live coordinator, event `none | alert | calm | defeated`, and strictly
increasing authoritative tick `[0,2^53-1]`. Output: frozen snapshot. Publishes the
typed HSM event when present, services bounded AI/perception work, and advances the
Patrol route by an exact navigation query. Chase retains the last valid corridor;
Dead clears it. Candidate output validates before coordinator scalar publication.

### AX-APP-101 — `readGameAiCoordinatorSnapshot`

Input: live coordinator. Output: deeply frozen independent mode/state, perception,
patrol/corridor, tick, generation, and owned-byte summary. No subsystem facade or
generation handle escapes.

### AX-APP-102 — `destroyGameAiCoordinator`

Input: authentic owner. Output: void. Idempotently releases query, world, source
mesh, perception scheduler, AI scheduler, and AI program in dependency order.

### AX-APP-103 — `initializeGameAiUi`

Input: document and live coordinator. Output: frozen accessible UI owner bound to
the documented AI panel. Alert, Calm, Defeated, and Advance buttons delegate only
to AX-APP-100; errors are contained in the panel status.

### AX-APP-104 — `refreshGameAiUi`

Input: live UI. Output: void. Projects one AX-APP-101 snapshot into state, patrol,
perception, tick, and memory fields without exposing authority.

### AX-APP-105 — `destroyGameAiUi`

Input: authentic UI owner. Output: void. Idempotently removes every listener and
releases all DOM/coordinator references; foreign owners reject.

### AX-APP-106 — `resetGameAiCoordinatorProject`

Input: live coordinator. Output: void. Constructs a complete default coordinator
candidate before atomically transferring its subsystem ownership into the existing
facade, then destroys displaced project authority. Used by New/Open; failure leaves
the prior coordinator byte-for-byte valid.
## AX-APP-380 live scheduling budget

Accepts an authentic live Game AI coordinator and integer budget `[1,64]`. It
publishes the budget, increments coordinator generation, and returns the complete
immutable diagnostic snapshot. Subsequent advances pass the exact budget to the
real AI scheduler. Invalid or closed-owner input leaves state unchanged. The AI UI
exposes a bounded numeric control, renders the active value, reports contained
errors, and removes the Apply listener during ordinary UI teardown.
## AX-APP-355 live task and blackboard diagnostics

The authored-program replacement accepts one generic task from
`patrol|navigate|perceive|interact|combat` and a dotted blackboard key. Candidate
validation precedes scheduler replacement. Runtime snapshots expose the active task
and a deeply frozen blackboard containing the authored state value and perception
request count. The visible graph editor provides the task catalogue and renders the
compiled transition as text-safe source/target ports with stable `data-port` roles.
