# HUD data binding specifications

Status: APPROVED FOR FOUNDATION INTEGRATION  
Updated: 2026-08-13

HUD presentation consumes typed data through declarative bindings. It never reads
game stores directly and contains no genre-specific widget behavior.

## AX-UI-001 `compileHudDataBindings`

- Input: frozen dense 1–4,096 exact bindings `{id,ownerId,definitionId,widgetId,
  presentation,minimum,maximum}`. IDs are canonical 32-hex. Presentation is
  `text|number|progress|visible`. Numeric bounds are finite and ordered; they are
  required only for progress.
- Output: immutable compiled binding catalog, canonically ID-ordered, with exact
  count and byte ledger. Duplicate binding/widget IDs reject.

## AX-UI-002 `evaluateHudDataBindings`

- Input: live catalog and frozen value lookup `{ownerId:{definitionId:value}}`
  containing boolean, finite number or bounded Unicode string values.
- Output: frozen updates `{widgetId,presentation,value}` in binding order. Progress
  maps to clamped `[0,1]`; visible coerces only booleans; absent/wrong-type values
  yield frozen Problems and no update. Input authority is never mutated or retained.

## AX-UI-003 `destroyHudDataBindings`

- Exact idempotent release; foreign and closed use reject.
