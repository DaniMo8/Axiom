# Workbench action catalogue specifications

Status: **APPROVED FOR IMPLEMENTATION**  
Date: 2026-08-14

## Decision

Human command search and automation must consume the same bounded action metadata.
Actions therefore expose a stable ID, visible label, domain category, search terms,
plain contextual help and optional shortcut. Search results disclose category,
shortcut and help instead of presenting an unexplained flat button list.

The catalogue owns metadata only. Execution callbacks remain in the application
composition root, and a failed callback remains contained by the existing status
surface. No action is inferred from labels and no search query executes an action.

## AX-APP-274 `compileWorkbenchActionCatalog`

- Input: frozen array of 1–128 frozen action records. IDs are lowercase dotted
  identifiers; label/category/help are visible strings of 1–96/32/240 characters;
  keywords are a frozen array of at most 16 visible strings of 1–48 characters;
  shortcut is absent or a visible string no longer than 32 characters; `run` is a
  function. IDs must be unique.
- Output: deeply frozen, independently owned metadata/callback record array in
  input order. Keyword arrays are copied; no caller array alias is retained.
- Errors: malformed record, duplicate ID or resource limit rejects atomically.

## AX-APP-275 `queryWorkbenchActionCatalog`

- Input: catalogue produced by AX-APP-274, visible query of at most 128 characters,
  and integer result limit in `[1,32]`.
- Output: frozen stable-order matching action array. Every whitespace-delimited,
  locale-lowercased query token must occur in the action ID, label, category,
  keywords, help or shortcut. Empty query returns an empty array.
- Errors: foreign catalogue, invalid query or limit rejects without execution.

## Acceptance evidence

- `tests/workbench-action-catalog.test.ts` covers ownership, stable multi-token
  search, help/shortcut discovery, empty queries, duplicate IDs and malformed
  limits.
- `src/app/workbench-qol-ui.ts` renders text-only action metadata and preserves
  Ctrl/Cmd+K, Enter, Escape and explicit click behavior.
