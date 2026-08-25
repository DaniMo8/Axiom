# indoor generation and transactional scene-flow research

Status: RESEARCH — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## Evidence

Gameplay-oriented graph grammars can express required player actions before
mapping them into spatial layouts. Axiom adopts a mission/connectivity graph as
the semantic truth and treats geometry as a verified realization, not the source
of solvability. <https://doi.org/10.1609/aiide.v9i3.12592>

Godot documents asynchronous resource requests but notes that retrieving before
completion can still block. Axiom therefore separates request, poll, validate, and
publish; authoritative ticks never call a potentially blocking retrieval.
<https://docs.godotengine.org/en/stable/tutorials/io/background_loading.html>

Unreal streams levels asynchronously and World Partition bounds concurrent cell
loads. Axiom similarly gives every preload explicit byte/work/concurrency budgets,
but uses transactional whole-scene handoff before later outdoor cell streaming.
<https://dev.epicgames.com/documentation/en-us/unreal-engine/level-streaming-in-unreal-engine>

## Indoor generator

Input is an immutable recipe: seed, bounds, floors, room archetypes, connection
rules, mission constraints, budgets, and asset references. The PRNG is counter-
based and domain-separated by generator stage and durable element ID so unrelated
edits do not perturb all later choices.

Stages are:

1. Compile and validate the mission graph (start, goal, optional branches, ordered
   gates/keys/objectives, connectivity and reachability constraints).
2. Select room/socket archetypes whose declared capabilities satisfy graph nodes.
3. Embed rooms with integer millimetre coordinates and discrete rotations using a
   bounded backtracking solver; no floating overlap decisions.
4. Route doors, corridors, stairs, lifts, and off-mesh navigation links.
5. Instantiate immutable prefab references and generator-provenance records.
6. Build collision, portal/room visibility, and M26 navigation derived products.
7. Verify overlap, clearance, structural bounds, full reachability, gate ordering,
   egress, spawn safety, and resource ceilings before publication.

A failed seed returns diagnostics and no partial scene. Optional deterministic
retry uses `attempt` as another PRNG domain with an explicit maximum.

Authored edits are sparse overrides addressed to provenance IDs. Regeneration
preserves overrides whose target/signature remains compatible, reports conflicts,
and never silently discards edits.

## Scene handoff protocol

M25 publishes an immutable scene/ending intent. The flow owner chooses one by
priority and durable ID, then progresses through requested, loading, validating,
ready, committing, published, or failed/cancelled.

Loading builds an isolated target owner with assets, entities, physics, navigation,
game data, and initial triggers under cumulative budgets. Validation checks all
references and a deterministic initial-state hash. Only at a tick boundary does a
commit transaction:

- snapshot permitted campaign/profile M24 data;
- apply target-declared import/migration rules in a fork;
- stage source exit and target enter events;
- atomically swap current scene and committed global fork;
- retain the old scene until the first target tick and render preparation pass.

If first-tick preparation fails, rollback restores the exact old scene/global
state. Successful publication destroys the old owner later under a bounded cleanup
queue. End screens are small scenes following the same protocol. Continue/new-
game/save-slot behavior is data, not special control flow.

## Novel hypotheses

### H28-A — semantic-first embedding

Versus geometry-first BSP plus repair, mission-first bounded embedding must achieve
100% verified solvability for every published result, at least 90% success within
eight attempts on the reference corpus, and P95 under 100 ms for 128 rooms. Reject
if authored constraints routinely exhaust attempts; expose manual graph placement.

### H28-B — counter-domain randomness

Changing one optional branch must leave all unaffected provenance outputs byte-
identical. Adopt only if it adds <=16 bytes/generated element and performance stays
within 1.25x a sequential PRNG.

### H28-C — first-tick rollback window

Retain the old owner through first target preparation. Adopt only if injected
failure at every handoff stage restores byte-identical global/source state and peak
memory remains below old+new+10%. Low-memory mode may use a validated reload token
instead, but cannot claim seamless rollback.

### H28-D — portal-conditioned submission

For indoor scenes, room/portal traversal before M23 spatial frustum queries must
reduce submitted instances by at least 40% in the reference building, never cull a
brute-force visible sample, and cost under 0.5 ms P95. Otherwise use spatial only.

## Required experiments

100,000 seed determinism/connectivity corpus; locks/keys and multi-floor
solvability; impossible recipes; bounded-backtracking exhaustion; override
preservation/conflicts; portal visibility oracle; cancellation and failure at each
load/validate/commit/first-tick/cleanup boundary; global flag/stat/inventory scope;
ending/continue/new-scene conflicts; memory and latency under Safe budgets.

## Safe budgets

128 rooms, 512 portals, 1,024 graph edges, eight attempts, 100,000 solver nodes,
256 MiB target preload, two concurrent asset jobs, 8 ms main-thread publication,
and old+new+10% maximum seamless-handoff memory.

Scene-flow APIs AX-FLW-001–006 and AX-APP-062–063 are now approved; indoor
generation remains experimental.

## H28-A second-pass design review

The initial integer snake proves only deterministic connectivity. It has no branches,
archetype sockets, clearance decisions, meaningful locks, backtracking, or override
application and therefore cannot be promoted.

Additional evidence reinforces mission-first separation. Linden, Lopes, and Bidarra
generate action graphs from designer gameplay constraints before spatial content:
https://ojs.aaai.org/index.php/AIIDE/article/view/12592. Constraint-based PCG research
models local and global requirements explicitly, while recent YORO work suggests
randomizing a decision order once rather than injecting randomness throughout solving:
https://arxiv.org/abs/2409.00837. This aligns with H28-B's measured rejection of a
per-element counter hash and preserves reproducible, explainable solver order.

### Selected solver

1. Validate the immutable mission DAG, unique start/goal, ordered key/gate dominance,
   reachability, edge limits, and authoring IDs.
2. Compile each mission node to an archetype domain using required capability bits and
   socket degree. Empty domains reject before search.
3. Pre-roll one deterministic permutation from the seed/attempt. Search then remains
   deterministic and uses minimum-remaining-values, highest constrained degree, and
   durable ID as tie breakers.
4. Place archetypes on an integer 3D lattice with discrete quarter turns. Socket pairs,
   occupied clearance volumes, floor limits, and vertical-connector types are exact
   integer predicates.
5. Propagate occupied cells and neighbor domains after every decision. Undo uses typed
   journals rather than cloning complete solver state.
6. Stop at 100,000 nodes or eight attempts. Failure publishes diagnostics and no layout.
7. Independently verify every edge/socket, overlap, start→goal path, key-before-gate
   ordering, egress, override signature, and capacity before returning an owner.

Wave-function-collapse-style adjacency alone is not selected: local consistency does
not prove mission solvability, and restarts obscure why authored constraints conflict.
The bounded CSP retains explicit explanations and a geometry-free mission oracle.

### Proof-carrying scene idea

Every published layout carries a compact witness: parent edge, selected archetype,
orientation, socket pair, and acquired-key bitset per mission step. A separate linear
verifier reconstructs occupancy and progression without trusting the solver. This
turns procedural generation from “plausible output” into a checkable build artifact,
allows workers to be treated as untrusted producers, and makes deterministic export
or crash recovery revalidation inexpensive.

### Overrides and regeneration

Generated elements receive provenance IDs from recipe ID, stage, attempt, and mission
node—not array position. An override records that provenance plus the archetype/socket
signature it was authored against. Regeneration applies an override only when both
match; missing targets and changed signatures become explicit conflict records. There
is no nearest-room heuristic and no silent edit loss.

### Revised gates

- Branch-heavy reference corpus: at least 90% solved within eight attempts and 100%
  of published layouts pass the independent verifier.
- Locks: every gate is dominated by acquisition of its required key on every valid
  start→goal route; optional branches cannot accidentally bypass mandatory gates.
- Geometry: zero clearance-volume overlap, exact reciprocal sockets, and exact floor
  bounds across moving/rotated archetypes.
- Ownership: failure at every solver node publishes no partial arrays; results and
  conflict reports are independently owned and frozen.
- Limits: 128 rooms, 1,024 edges, 256 archetypes, 16 sockets/archetype, eight attempts,
  and 100,000 total search nodes.
- Performance: 128-room representative Node and Chromium P95 below 100 ms; compare
  against a geometry-first place-and-repair control rather than the former snake.
