# Axiom agent authoring guide

Status: CURRENT AUTOMATION GUIDE  
Updated: 2026-08-14

## Purpose

This guide defines how a coding or authoring agent should inspect, modify, test, and
operate Axiom without bypassing its safety model. It applies equally to repository
automation and future in-engine agents.

## Before changing code

1. Read `ENGINE_CHARTER.md`, `PROJECT_SPECIFICATION.md`, `ARCHITECTURE.md`,
   `APPROVED_FUNCTIONS.md`, `INTERNAL_FUNCTION_CONTRACTS.md`, and the relevant
   subsystem specification.
2. Read `../TODO.md` and confirm the capability is unfinished or incomplete.
3. Search the approved registry and source for an existing capability before
   creating another function, owner, ID namespace, persistence entry, or UI control.
4. Identify authority, borrowed inputs, transferred resources, failure boundary,
   and teardown order.

## Adding a function

Document the function before production use. Assign a unique `AX-*` identifier and
specify exact input shape, type, range, units, ownership, aliases, mutation,
outputs, errors, limits, complexity, allocation, determinism, compatibility, and
test matrix. Register private helpers and callbacks in
`INTERNAL_FUNCTION_CONTRACTS.md`.

Implement and test the function as an isolated foundation. Only after its tests and
documentation pass may it be added to `APPROVED_FUNCTIONS.md`, classified in
`production-modules.json`, and imported by production code.

Never reuse an existing contract ID, export an alternate function with an existing
name, or add an exemption merely to silence a correct governance failure.

## Mutating authored state

- Address entities, scenes, assets, nodes, rows, definitions, and references by
  stable ID. Never persist a renderer index, array rank, DOM node identity, or dense
  runtime handle.
- Read the current revision/generation, build and validate the complete candidate,
  then commit against the expected revision.
- For multi-authority work, prepare every candidate before committing the first.
  Commit in documented order and roll back committed lanes in reverse.
- Return immutable snapshots or receipts. Do not leak mutable internal arrays.
- Preserve unknown versioned content unless a documented migration replaces it.
- Never have UI directly call low-level workspace journal mutation; use the owning
  project/domain adapter.

## Building agent-friendly features

Every new authoring capability should expose:

- a typed, bounded command or candidate compiler;
- stable identifiers and explicit reference kinds;
- an immutable query/snapshot with deterministic ordering;
- a machine-classifiable validation result or precise thrown error;
- an expected revision or generation for authoritative mutation;
- an inverse, rollback candidate, or explicit non-undoable declaration;
- a status/progress model that does not require parsing console prose;
- an exact idempotent destroy function;
- a visual UI that calls the same boundary rather than implementing parallel rules.

Prefer list/window queries over full snapshots for large hierarchies and tables.
Keep editor view state outside portable game state. Avoid implicit defaults that are
not visible in template manifests or component inspectors.

## Operating the UI

Use semantic labels, roles, stable references, and command search. Do not target
screen coordinates or depend on source-order-only selectors when a named control is
available. After any operation, read the adjacent status or authoritative receipt.
For project automation, call `requestProjectUiNew`, `requestProjectUiOpen` or
`requestProjectUiSave`; use `awaitProjectUiOperation` only to join an active call.
Correlate Play with `composeRuntimeDocumentPlayReceipt`. Drive the bound authored
debugger through `setEventDebugUiBreakpoint`, `seekEventDebugUi` and
`stepEventDebugUi`; never scrape status prose or substitute a synthetic graph.
On failure, do not retry blindly: inspect the problem, preserve the valid authority,
and change only the rejected candidate.

Treat Play as an isolated fork. Do not claim runtime changes persisted after Stop.
Treat projectless Asset Viewer as forbidden from ProjectWorkspace mutation.

## Verification

Run focused tests during development, then the canonical core gate:

```text
npm run check:core
```

Before release, also run the browser gate:

```text
npm run check
```

`check:core` verifies governance, assets, rig reproducibility, all TypeScript
targets, automated tests, and the root standalone artifact. `check` additionally
runs browser integration. If a real browser/GPU or operating-system chooser is not
available, report that evidence as externally pending; never fabricate it.

After production inputs change, rebuild the standalone through the governed build
tool and verify its HTML, hash, manifest, canonical input hash, and browser/direct-
file behavior.

## Documentation handoff

Update the relevant subsystem specification, approved/internal registries,
`PROJECT_SPECIFICATION.md` when product behavior changes, `HOW_TO_USE_AXIOM.md` when
workflow changes, and `../TODO.md` with precise remaining limitations. Do not mark a
feature complete because only its mathematical or runtime foundation exists.
## Accessibility acceptance

After opening the Project Session, call `globalThis.axiomAccessibilityAudit()`.
Treat its frozen fields as the receipt; do not scrape labels or status prose. Run
the viewport/zoom/input sequence in `ACCESSIBILITY_AUDIT_API.md`. Never translate
`gamepadApiAvailable` or `touchActionAvailable` into a physical-device pass.
