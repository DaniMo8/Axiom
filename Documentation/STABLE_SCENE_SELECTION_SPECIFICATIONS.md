# Stable scene-selection specifications

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## Purpose

Renderer picking returns transient numeric source-node identities. Gameplay and
editor commands require durable entity IDs. This adapter maps one picking result
into a bounded canonical selection without coupling the picking kernel to scene
documents, navigation or a game genre.

## AX-SEL-001 — `applyStableSceneSelectionHit`

Input: frozen bindings `[1,1,000,000]` of exact `{sourceNode,entityId,selectable}`
records sorted by ascending unique uint32 source node; a frozen ascending unique
current entity-ID selection `[0,4,096]`; integer hit source node `[-1,2^32-1]`;
and mode `replace|add|toggle`. Entity IDs are lowercase 32-hex strings and may be
shared by several source nodes (mesh primitives of one entity).

Output: frozen `{selection,changed,diagnostic}`. Selection is an independently
owned ascending unique durable-ID array. A miss (`-1`) clears only in replace mode.
Unknown hits and non-selectable hits preserve selection and return diagnostic
`unknown-source-node` or `not-selectable`. Adding beyond 4,096 preserves selection
and reports `selection-capacity`. Successful selection has null diagnostic.

Malformed ownership, records, ordering, identities, hit range or mode throws before
output. Mutation: none. Complexity: `O(log B + S log S)` cold interaction path.
Compatibility: ES2022 only. The adapter calls no DOM, renderer or scene authority.

Tests cover replace/add/toggle/miss, shared entity bindings, unknown/non-selectable,
capacity, malformed/canonical inputs, stable output ordering, frozen independent
ownership, deterministic output and input non-mutation.

## Verification evidence

`tests/stable-scene-selection.test.ts` verifies replace/add/toggle/miss behavior,
shared entity bindings, unknown and non-selectable hits, capacity preservation,
malformed and non-canonical rejection, deterministic independent ownership, frozen
output and input non-mutation.
