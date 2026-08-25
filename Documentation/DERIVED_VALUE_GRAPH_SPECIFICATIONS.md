# Derived-value graph specifications

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-DER-001 compiles 1–1,024 frozen derived definitions into deterministic dependency
order. Expressions contain constants, source/derived references, add/subtract/
multiply/divide, min/max and clamp nodes. Compilation rejects duplicate IDs, cycles,
missing derived references, invalid arity, non-finite constants and excessive depth.
AX-DER-002 evaluates all values from a frozen finite numeric source snapshot and
returns immutable results. Division by zero and any non-finite intermediate reject
without publishing partial results. AX-DER-003 returns owned definitions for editor
persistence. AX-DER-004 releases graph ownership exactly.

AX-DER-005 canonically encodes validated definitions. AX-DER-006 decodes canonical
bytes, deeply freezes, and compiles before returning. AX-DEX-001 owns a JSON editor
and valid candidate. AX-DEX-002 replaces definitions. AX-DEX-003 reads an owned
snapshot. AX-DEX-004 tears down listener, callback, and graph. Failed edits retain
the last valid graph.

The Data workbench mounts AX-DEX-001. Project Save commits through AX-PRJ-069;
New/Open hydrate through AX-PRJ-070 or the documented default candidate. Runtime
teardown destroys the editor. This establishes one project/workbench authority path.

AX-DER-007 profiles evaluation without a second semantic path. The first call for
one frozen source identity returns the same finite values as AX-DER-002 plus stable
topological order and exact visited-expression count. The graph caches that owned
result by source identity; repeated calls expose `cacheHit:true` without re-running
expressions. A distinct source object always evaluates independently.

AX-DER-008 returns one stable-topological explanation per derived value containing
its exact result, sorted `source:`/`derived:` dependencies and expression-node cost.
AX-DER-009 owns the most recent source/value snapshot and compares source values
with `Object.is`; it recomputes the exact transitive derived frontier and returns
separate stable recomputed/reused ID lists. Any failure preserves the prior cached
snapshot, so a corrected source can retry deterministically.
