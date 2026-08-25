# Shared resource header research

Status: candidate research only  
Date: 2026-08-24

## Need and discovery

R3 requires every Game, Scene, Asset, and Data document to expose the same stable
identity and actions. Discovery searched the checked-in approved registry for
`resource header`, `Copy ID`, `Find Usages`, `Locate`, layout, and Problems.
AX-APP-276..283 and AX-APP-390 already own the unified Problems authority and
actions; AX-APP-342/343 already own layout preferences. Asset Library and the
isolated Data browser each expose domain-local identity, but no approved shared
resource-header projection exists. The validated-catalog verifier currently stops
honestly at stale AX-AST-135 evidence, so no request or catalog derivative was
regenerated.

## Workflow decision

The header is a presentation projection, not resource authority. It receives an
already validated stable typed identity and explicit capability facts. It must not
infer usages, locate targets, validation, permissions, or a primary command. A UI
adapter can render the projection with native buttons in the returned order and
dispatch through the existing command boundary.

This keeps names presentational and IDs authoritative, makes unavailable actions
understandable, and prevents a shared shell component from acquiring domain state.
The projection includes copy text but does not write the clipboard; clipboard and
command effects remain adapter responsibilities.

## Accessibility and performance

Actions have unique accessible names, explicit enabled state and disabled reasons,
and deterministic source/keyboard order: Copy ID, Find Usages, Locate, primary.
The full ID remains visible even when actions are unavailable. Existing Project
identity formats are retained per domain rather than weakened to a generic string;
the typed separator cannot be embedded in the value. Frozen accessors and foreign
prototype records are rejected before reading their fields. Projection is O(1)
per header with a 0.10 ms amortized p95 target across 15 independent 100,000-header
runs after two warm-ups, zero retained mutable input, and no DOM allocation.

## Rejected alternatives

- Reusing Problems: diagnostics targets are not resource identity or usage
  authority.
- Reusing layout persistence: it deliberately excludes selection/resource state.
- Generalizing the Data browser: it is isolated, Data-specific, and not approved.
- Letting the header discover usages: that would duplicate domain reference graphs
  and could invent incomplete impact results.
