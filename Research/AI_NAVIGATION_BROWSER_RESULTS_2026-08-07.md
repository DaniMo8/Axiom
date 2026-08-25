# browser experiment evidence — 2026-08-07

Environment: in-app Chromium, `http://127.0.0.1:4173/`, production TypeScript
compiler output, 10,000 live agents.

## Event-indexed HSM candidate AX-AI-001–009

Thirty measured sparse rounds after five warmups, 100 changed agents per round:

- publication P95: `0.1000 ms`
- service P50: below the `0.1000 ms` timer quantum
- service P95: `0.1000 ms`

Five full-wake rounds, 10,000 changed agents per round:

- publication P95: `1.4000 ms`
- service P50: `0.3000 ms`
- service P95: `1.7000 ms`

Owned typed bytes with allocation-free stable radix scratch and collision-safe
event coalescing index: `1,100,848` bytes at 10,000 agent/event capacity. The first
comparison-sort candidate measured `9.7000 ms` full-wake P95 and was replaced.

The candidate preserves the research result's 100x evaluation reduction for the
1% changed workload. Full-wake publication and service are explicitly measured
rather than inferred. Two hundred randomized flat programs, nested initial paths,
depth/priority selection, reverse event order, and 10,000 zero-typed-construction
services now pass in Node. Cross-system integration and the full control comparison
remain, so AX-AI-001–009 remain isolated IMPLEMENTED candidates.

Reproduction: `../experiments/browser-ai-runtime.html`.

## Perception scheduler candidate AX-PER-001–008

Ten thousand candidates allocated in reverse durable order, including 250 critical
candidates, with a 4,000-ray budget and maximum gap of three ticks. Thirty measured
rounds after five warmups:

- P50: `2.5000 ms`
- P95: `2.8000 ms`
- P99: `2.9000 ms`
- owned bytes: `1,080,000`
- critical misses: zero by construction and assertion
- fairness violations: zero

The result is slower than the experiment's callback-sorted ~1.57 ms trace but owns
its allocation-free ordering scratch and stays below the 3 ms candidate ceiling.
Physics occlusion integration remains before approval.

Reproduction: `../experiments/browser-perception-runtime.html`.

## Navigation graph/query candidates AX-NAV-001–008

One immutable 128×64 graph: 8,192 nodes, 32,384 directed edges, 32 tiles,
8,192-node query pool. Thirty measured corner-to-corner paths after five warmups:

- compile plus independent query snapshot: `37.8000 ms`
- query P50/P95/P99: `1.9000/2.9000/2.9000 ms`
- exact complete cost/corridor: `190/191`
- expanded nodes: `8,003` with the admissible Euclidean heuristic
- mesh/query bytes: `1,191,172/1,658,500`

Fifty randomized 16×16 graphs match the independent Dijkstra lab's status and
cost exactly. Ten thousand warm small queries and funnels construct no typed arrays.
Immutable tile replacement/concurrent-reader publication remains before approval.

Reproduction: `../experiments/browser-navigation-runtime.html`.
