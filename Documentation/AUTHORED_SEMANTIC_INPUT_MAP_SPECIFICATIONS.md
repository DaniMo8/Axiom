# Authored semantic input map specifications

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## Purpose

The runtime semantic resolver uses durable 32-hex action identities, while project
authors and event/data bindings need stable readable action names. This adapter
compiles a saved, readable input-map document into the existing resolver without
genre branches or browser-device ownership.

## AX-INP-019 — `compileAuthoredSemanticInputMap`

Input: a deeply frozen dense array `[1,256]` of exact action records
`{id,durableId,kind,bindings}`. `id` is a unique canonical dotted identifier of
1–96 lowercase ASCII characters; `durableId` is a unique lowercase 32-hex identity;
`kind` is `boolean|scalar|vec2`; bindings are dense frozen arrays `[1,32]` of exact
`{component,physical,scale,contextRank}` records using AX-INP-005 ranges. Actions
sort by readable ID. Bindings sort by context, physical, component and scale.

Output: a frozen owner exposing the AX-INP-005 resolver and a frozen canonical
action layout `{id,durableId,kind,componentOffset,componentWidth}`. Layout records
and arrays are independently owned. The resolver owns all compiled runtime arrays.

Malformed, sparse, aliased, accessor-bearing, non-NFC, duplicate, non-canonical,
conflicting, oversized or unknown input rejects before owner publication. The
adapter delegates final component and physical/context conflict validation to
AX-INP-005. Mutation: none. Complexity and allocation: cold `O(A+B)` compilation
with bounded owned arrays. Compatibility: ES2022 only.

Tests cover FPS and RTS readable maps, all action kinds, component offsets,
physical capture and resolved outputs, malformed ownership, ordering, duplicate
identity, conflicts, range boundaries, determinism, frozen output and teardown of
the returned resolver.

## Verification evidence

`tests/authored-semantic-input-map.test.ts` verifies compilation into AX-INP-005,
resolved boolean/vector output, offsets, deterministic independent ownership,
frozen results, malformed ownership, ordering, duplicate identities, conflicts,
component/range rejection and resolver teardown.

AX-INP-020 `encodeAuthoredSemanticInputMap` validates through AX-INP-019 and returns canonical UTF-8 JSON bytes bounded to 1 MiB. AX-INP-021 `decodeAuthoredSemanticInputMap` accepts bytes bounded to 1 MiB, rejects malformed JSON/records through AX-INP-019, and returns a deeply frozen independently owned action document.

AX-INP-022 `composeAuthoredSemanticAccessibilityAlternative` accepts a canonical
authored map, readable action ID, and exact frozen binding. It returns a deeply
owned canonical candidate with the equivalent physical source added to that action.
Missing actions, duplicate component/source pairs, invalid ranges, cross-action
conflicts, or a 33rd binding reject before publication. The original map is unchanged.
