# Game Flow workspace recovery audit

Status: design evidence and unregistered experiment only; not approved or adopted.

## Current-state finding

The production route editor is a JSON textarea over the approved route catalog. It validates route identity, target Scene IDs, endings, and publication, but it does not provide the R6 graph/list workspace, condition editing, loading/rollback presentation, shared Problems navigation, or a side-effect-free simulation surface. The approved route model is also narrower than the desired workspace: its stable identity is an intent ID and it has flag deltas, but no independent Route ID, source Scene ID, condition expression, or authored loading/rollback policy.

Because the validated catalog is under governed recovery, this audit does not create a capability request, change production, or claim approval. `experiments/game-flow-workspace-projection-lab.ts` is an unregistered, read-only experiment derived from the existing 4,096-route bound and Axiom's stable typed-ID rules.

## Post-recovery shared boundary

One immutable Game Flow document must feed both the creator UI and agent commands. It contains stable Scene IDs, stable Route IDs, ordered conditions referencing stable Data IDs, explicit loading policy, and explicit rollback policy. Names remain presentation only.

The graph and list are two projections of that same snapshot and selection. Every node and connection exposes its stable ID in visible, copyable text. Graph-only authoring is forbidden: every operation must be available from the structured list and invoke the same preview/commit command boundary and receipt. A graph selection must focus the corresponding list record and vice versa.

Validation produces typed Problems keyed by exact Scene ID or Route ID. Missing starts, missing endpoints, invalid conditions, unreachable scenes, ambiguous routes, loading incompatibility, and rollback gaps are errors or warnings with a plain-language remedy. Activating a Problem selects the same resource in both projections.

Simulation is a pure preview over an immutable document snapshot and explicit Data values. It returns a bounded, screen-reader-readable trace of evaluated conditions and would-transition/would-block/would-rollback outcomes. It must not load scenes, run events, write Data, apply flag deltas, emit audio, invoke gameplay effects, or mutate Play or authoring state. Real transition execution remains owned by the approved scene handoff and rollback boundaries.

## Accessibility and scale contract

- The list is the complete keyboard and screen-reader alternative to the visual graph.
- Nodes and routes have concise accessible names containing display name, type, stable ID, endpoints, condition summary, loading policy, rollback policy, and validation state.
- Arrow keys move within graph neighbors; Tab reaches graph controls rather than every node; Enter selects; a documented shortcut moves focus between the selected graph item, list item, inspector, Problems, and simulation trace.
- Zoom and pan never hide the selected record from the list. Reduced motion disables animated graph movement without changing selection or simulation.
- Projection supports at most 4,096 nodes and 4,096 routes. The lab uses a provisional 50 ms cold desktop ceiling; governed research must establish a representative P95 budget before a request. Filtering/selection should target 8 ms P95. Virtualization is presentation-only and may not alter order, identity, Problems, or accessibility counts.

## Required governed work after recovery

1. Discover whether approved composition can supply independent Route IDs, condition compilation, loading policies, graph/list selection, Problems publication, and no-effect simulation.
2. If it cannot, create one durable capability request through the restored request authority; do not reuse this audit as approval evidence.
3. Research and contract ambiguous-route priority, cycle handling, unreachable-node analysis, transition cancellation, loading failure, rollback ownership, and Data-value typing.
4. Add hostile tests, actual browser keyboard/screen-reader semantics, large-graph P95 benchmarks, and integration tests proving UI/agent receipt parity.
5. Independently verify, validate, publish, and explicitly adopt before production imports.
