# AI and navigation research

Status: COMPLETE RESEARCH — ADOPTED FUNCTIONS RECORDED IN M26 SPECIFICATION  
Updated: 2026-08-07

## Primary-source findings

- Unreal StateTree combines hierarchical states with selector-like choice and
  performs selection on demand from transitions. Axiom adopts a compiled HSM as
  the default; behavior trees require measured evidence for workloads that truly
  need continuous hierarchical selection.
  <https://dev.epicgames.com/documentation/en-us/unreal-engine/overview-of-state-tree-in-unreal-engine>
- Unreal navigation tiles collision-derived polygons, assigns traversal costs,
  supports links and static/dynamic generation, and distinguishes RVO from Detour
  crowd avoidance.
  <https://dev.epicgames.com/documentation/unreal-engine/navigation-system-in-unreal-engine>
- Detour models a tiled convex-polygon mesh, dynamic path corridors, bounded node
  pools, and crowd steering. Axiom may reproduce the algorithms but imports no
  library code.
  <https://recastnav.com/classdtNavMesh.html>
  <https://recastnav.com/classdtCrowd.html>
- Godot explicitly separates pathfinding, path following, avoidance, and physical
  movement; it warns that constant replanning causes jitter and that avoidance is
  not collision. Axiom preserves these boundaries.
  <https://docs.godotengine.org/en/stable/tutorials/navigation/navigation_using_navigationagents.html>

## AI execution model

An agent owns a generation handle, immutable compiled HSM, typed M24 blackboard,
active root-to-leaf state path, staged task state, wake reason, next permitted tick,
and deterministic PRNG stream. Transitions are checked only for relevant M24/M25
events, task completion, timers, perception changes, or an explicitly declared
tick condition.

States enter root-to-leaf and exit leaf-to-root. A single canonical transition is
chosen by depth, priority, and durable transition ID. Tasks are closed typed
records (wait, patrol, move, face, set data, emit event); custom gameplay behavior
must cross a later quota-bound typed extension boundary.

Perception separates authoritative detection from cosmetic presentation. Vision
uses spatial candidates, range, cone, and budgeted physics occlusion. Hearing uses
bounded timestamped events. Memory expiry uses simulation ticks. Agents consume a
frozen snapshot and publish next-tick intentions.

## Navigation ownership

Static walkable geometry compiles into independently owned tiles of convex
polygons. A tile has generation/salt, vertices, polygons, adjacency, area/cost,
off-mesh links, detail height data, and border portals. References include tile
generation so rebuilds invalidate stale corridors.

A* uses preallocated node/heap pools, deterministic tie breaking `(f,h,polyRef)`,
nonnegative finite costs, and explicit partial/out-of-nodes results. Funnel
postprocessing is independent. Path requests snapshot tile generations and publish
only if every referenced tile remains current.

Dynamic blockers first use local avoidance and temporary polygon cost/disable
overlays. Tile rebuild is reserved for persistent topology change, staged off the
authoritative state, and atomically published. Physics, not avoidance, resolves
collisions. Navigation proposes velocity; the M27 controller owns movement.

## Budget scheduling

Agents are placed in deterministic wake buckets by next tick and durable ID.
Critical local agents receive guaranteed quotas; distant sleeping agents update on
events or longer intervals. Unused budget may be borrowed, but starvation is
bounded by a maximum sleep interval. Wall-clock time never changes authoritative
ordering; a configured work-unit ceiling does.

## Novel hypotheses and rejection gates

### H26-A — event-indexed HSM versus behavior tree

For 10,000 mostly sleeping agents, compiled HSM must perform at least 10x fewer
condition evaluations and 5x less CPU than a conventional per-tick behavior-tree
control, with identical scripted outcomes. Reject if complex parallel behavior
requires state explosion above twice the BT node count.

### H26-B — corridor validity signature

Store a compact XOR-plus-count tile-generation signature for a fast rejection,
then exact-verify on mismatch/acceptance-sensitive publication. Adopt only if it
cuts unchanged validation by 2x, adds at most 16 bytes/path, and never publishes a
stale path under exhaustive tile mutation. Otherwise exact-scan every corridor.

### H26-C — perception value scheduler

Rank optional sight rays by screen/gameplay distance, threat, staleness, and
bounded fairness. Adopt only if it reduces rays by at least 60% at 10,000 agents,
preserves all scripted critical detections, and bounds noncritical latency to the
declared maximum.

### H26-D — deterministic reciprocal samples

Evaluate a fixed canonical velocity sample lattice rather than iterative floating
optimization. Adopt only if reorder produces identical velocities, 1,000 agents
stay within budget, collision rate is no worse than 1.25x an ORCA-style control,
and deadlocks have an explicit priority/side fallback.

## Required experiments

1. HSM versus BT over patrol, chase, investigate, flee, interruption, and 10,000
   sleeping-agent workloads with identical outcome traces.
2. Grid A* oracle versus tiled polygon A*, funnel, links, costs, pool exhaustion,
   stale generation, partial path, and randomized admissible graphs.
3. Incremental tile rebuild and query concurrency with failure injection before
   publication and exact old-tile retention.
4. Deterministic crowd corridor/avoidance corpus: opposing flow, bottleneck,
   crossing, stopped blocker, reorder, 30/60/144 Hz presentation, and long run.
5. Perception range/cone/occlusion oracle, event floods, fairness, and trace proof.

## Preliminary Safe budgets

- 10,000 registered agents, 1,000 awake, 250 critical.
- 256 AI work units/tick default; explicit per-task costs.
- 256 path requests queued, 32 completed/tick, 8,192 A* nodes/request maximum.
- 2,048 navigation tiles resident, 16 staged rebuilds, 64 MiB CPU ceiling.
- 4,096 perception candidates/tick and 256 authoritative occlusion rays/tick.

No production API is approved. Experiments follow only after the research
programme through M33 is complete.
