# AI and navigation experiment results

Status: PARTIAL EXPERIMENT EVIDENCE — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## H26-A event-indexed HSM

Corpus: 10,000 agents, 100 agents receiving relevant changes, 100 rounds, and the
same pure transition evaluator for both controls. Sleeping agents retain state; the
event-indexed path evaluates only changed agents.

- per-tick control: 1,000,000 evaluations, checksum `15000`, 7.2700 ms;
- event-indexed HSM: 10,000 evaluations, checksum `15000`, 0.6428 ms;
- evaluation reduction: 100x;
- measured speedup: 11.31x.

The predeclared >=10x evaluation and >=5x CPU gates pass in Node. When all agents
change, both paths perform identical evaluation counts and produce identical output.
This validates sleeping/event scheduling, not the full hierarchical enter/exit/task
model. Patrol/chase/interruption state traces, state-count comparison against a real
behavior tree, browser P95, and allocation profiling remain before adoption.

Chrome 151 confirms exact outcomes and `22.0000x` P50 CPU speedup; some sparse HSM
spans are below timer resolution, so a numeric browser P95 is not claimed. Full HSM
state traces, state-count comparison, and allocation evidence remain.

## H26-B corridor XOR-plus-count signature

The proposed signature is **REJECTED before implementation** by a minimal exact
counterexample. Two two-tile generation vectors have the same XOR and count:

- `[1,2]`: `1 XOR 2 = 3`, count 2;
- `[0,3]`: `0 XOR 3 = 3`, count 2.

Therefore XOR-plus-count cannot accept a corridor without an exact generation scan.
If exact verification runs when the signature matches, unchanged corridors still pay
the full scan and cannot establish the stated 2x unchanged-validation benefit. A
probabilistic digest would still require collision policy and is unnecessary for the
initial bounded corridor sizes. Exact ordered tile-generation scanning remains the
control; a dirty-tile reverse index may be researched separately.

## Verification

Three isolated tests pass sparse outcome equality/evaluation ratio, exact full-work
fallback, and malformed/excessive limits. Experiment/test TypeScript and governance
pass.

## H26-C perception value/fairness scheduler

Across 10,000 agents for 20 ticks, a 4,000-ray budget issued 80,000 rays versus the
200,000 all-agent control: exactly 60% fewer. All 250 critical agents were serviced
every tick with zero misses. Stable threat/staleness/durable-ID ordering bounded the
maximum noncritical service gap to three ticks. Repeated runs produced the same
selection checksum `3343929913`; full budget reduces to zero savings and exact one-
tick service.

The predeclared ray-reduction, critical-detection, and bounded-latency gates pass
provisionally. The prototype sorts object records and allocates a selected array per
tick, so it is deliberately not production-suitable. A typed bucket/heap control,
actual range/cone/occlusion outcomes, browser timing, and zero-allocation evidence
remain before adoption. H26-D deterministic avoidance remains.

A reusable typed-order follow-up has zero declared per-tick typed-buffer creation,
zero critical misses, 5,000 critical range/cone/circle-occlusion evaluations,
maximum gap three, and identical reverse-initial-order checksum. Chrome measures
approximately `1.57 ms` per scheduler tick. Real physics rays/event floods remain.

Three additional isolated tests cover critical/fairness gates, deterministic/full-
budget fallback, and malformed/excessive limits.

## H26-D deterministic velocity lattice

For 1,000 paired opposing agents, a 16-direction fixed lattice and a 128-direction
dense angular control both produced zero predicted collisions. Forward and reversed
agent iteration produced the identical quantized velocity hash `718609349`. The
fixed lattice took 5.0894 ms versus 17.7623 ms for the dense control.

Reorder determinism and the stated no-worse-than-1.25x collision-rate gate pass for
this corpus (both are zero). The 5.09 ms Node cost is too large to assume it fits the
combined AI budget, and paired-neighbor evaluation is not representative of crowd
bottlenecks. H26-D is therefore **NOT ADOPTED** yet. A spatial-neighbor structure,
fixed speed levels, crossing/bottleneck/deadlock/stopped-obstacle corpora, browser
P95, and integration with M27 controllers remain.

Three additional tests cover reorder/collision equality, repeated determinism, and
odd/malformed/excessive limits. All four H26 hypotheses now have an isolated result
or mathematical rejection; none authorizes production alone.

## Navigation ownership follow-up

A weighted 32×32 grid control matches a zero-heuristic tiled-path oracle; 100
randomized 16×16 weighted maps match status and optimal cost. Canonically ordered
off-mesh links select a cost-2 shortcut independent of input order. Node-pool
exhaustion returns an explicit partial corridor. Exact ordered generation scans
reject a rebuilt tile, and failure at stage/build/validate/prepublish preserves
the old tile snapshot. Funnel geometry, polygon construction, 8,192-node boundary,
concurrent queries, context reload, browser timing, and memory ledgers remain.

## Spatial crowd follow-up

A canonical uniform-grid neighbor control matches brute-neighbor velocity hashes
and collision counts across opposing, crossing, bottleneck, and stopped-blocker
scenes. Forward/reverse iteration hashes match. At 1,000 agents across four scenes,
checks fall from 63,936,000 to 726,656 (`98.8635%`) and collision ratio is `1.0`.
Spatial time is `14.4058 ms` versus `550.6918 ms` brute force. This is a major
reduction but still does not establish the per-tick budget; H26-D remains unadopted.
Four isolated tests cover navigation/crowd exactness, stale/rollback/pool outcomes,
randomized maps, malformed buffers/costs/links, and limits.
