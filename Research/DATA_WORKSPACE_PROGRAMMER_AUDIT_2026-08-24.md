# Data workspace programmer audit

Status: RECOVERY-SAFE RESEARCH ONLY  
Date: 2026-08-24

This audit addresses `TODO.md` R7 without changing production, the approved catalog,
approval evidence, or lifecycle state. Catalog verification is already stopped by
the known stale AX-AST-135 evidence, so this document does not create a capability
request, candidate, approval, or adoption claim.

## Outcome

The smallest coherent Data workspace is one resource browser plus one document
session. The browser finds typed Data resources. Opening a resource creates a
revision-fenced document tab whose main view is appropriate to its kind (table,
record form, schema, localization, save profile, graph, or Runtime Watch), with the
same stable Data ID, validation, Copy ID, Find Usages, and command receipts exposed
to creators and agents. The Inspector explains the selected field/record; the bottom
drawer carries Problems, References, Imports and read-only Runtime Watch.

The first deliverable should be the table/record slice, because most of its authority
already exists. It should not begin by replacing the Data model or implementing a
second spreadsheet store.

## Creator workflow

1. Choose **Data**, then browse Schemas, Tables, Items, Equipment, Stats, Flags,
   Saves, Localization, Narrative, Derived Values, Runtime Watch, or References.
2. Search/filter by name or exact copyable `data-schema:<id>` / `data-record:<id>`.
   Names remain presentation; IDs remain identity across rename and migration.
3. Open a table. The editor shows typed column headers and a virtualized row window.
   Sorting and filtering create an immutable view projection; they do not reorder or
   mutate canonical authority. Frozen-column choice is an editor layout preference.
4. Edit a cell or record form, duplicate selected records, or stage a bounded
   multi-edit. Preview shows changed record IDs, validation failures, references and
   save impact. Apply uses one revision-fenced command and one atomic receipt.
5. Import uses a mapping/validation preview. Canonical JSON is the lossless portable
   format. CSV is an interoperability format only: require explicit column mapping
   and type conversion, treat every cell as data, never evaluate formula syntax, and
   report lossy or rejected rows before apply.
6. Destructive schema edits remain disabled until an affected-record, incoming-
   reference, migration, and save-compatibility report is current for the exact
   Project/Data revisions. The creator reviews one plan, then explicitly applies it.
7. Play opens an isolated projection. Runtime Watch is visibly live and read-only by
   default. A temporary debug override, if explicitly enabled, affects only the Play
   fork and never becomes authored Data without a separate reviewed apply command.

## Domain ownership

- **Data owns:** schema and record identity, typed values, tables, items/equipment,
  stats, flags, localization, narrative records, derived definitions, save profiles,
  migrations, explicit Data reference edges, and portable authored bytes.
- **Project owns:** the transaction across Data authority, reference closure, blob
  publication/checkpoint, undo/redo journal, `.axiom2` save, and capability locks.
- **Game owns:** rules that consume Data, save policy, objectives/events/AI bindings,
  and whether a runtime value is authoritative gameplay state.
- **Scene owns:** placed entities/components that refer to Data IDs. It does not own
  Data records.
- **Asset owns:** source/derived media referred to by typed Asset IDs. A Data record
  may reference an Asset but must not embed mutable Asset state.
- **Editor shell owns only presentation:** tabs, split sizes, frozen columns, recent
  resources, selection and sort/filter preferences. None are game authority.
- **Runtime Watch owns observation:** it is derived, bounded, disposable runtime
  evidence, never a durable Data document.

This follows `Documentation/DOMAIN_OWNERSHIP_MATRIX.md` and the Project dependency
direction: Data is a root; Scene and Game may reference it through typed IDs.

## Approved capabilities to compose

The following are reusable and should be discovered through the catalog after
recovery rather than rewritten:

| Need | Approved boundary |
| --- | --- |
| Table authority, stable rows, bounded window, canonical JSON, atomic bulk edit and diff | AX-TBL-001–010 |
| Existing bounded table UI and callable row/diff actions | AX-TBE-001–006 |
| Project table Save/Open | AX-PRJ-071/072 |
| Shared revisioned Data query and row-upsert receipt | AX-PRJ-181/184 |
| Generic schema compile, validation, migration and canonical bytes | AX-GSC-001–007 |
| Existing schema editor and Project persistence | AX-GSE-001–004, AX-PRJ-073/074 |
| Explicit incoming/outgoing/unresolved references | AX-REF-001–005 |
| Destructive cross-domain repair planning/assertion | AX-PRJ-186/187 |
| Localization authority and reference edges | AX-LCT-001–008 |
| Item authority | AX-ITM-001–006 |
| Flags and reference discovery | AX-FLG-001–009 |
| Save slots/autosave | AX-SAV-001–011 |
| Runtime observation, breakpoint and Play-only override primitives | AX-WCH-001–008, AX-DUI-001–003 |
| Data safety/export diagnostics | AX-DSF-001–005, AX-DPS-001–003 |
| Typed gameplay Data authority and isolated Play coordinator | AX-DAT-001–023, AX-APP-074–080 |
| Typed binding editor/runtime projection | AX-BND-001–005, AX-TBU-001–004 |

Current implementation evidence supports this inventory:

- `src/game-data/data-table.ts` owns up to 100,000 rows, stable sorted windows of at
  most 512, generation-fenced row and batch publication, canonical import/export,
  and non-mutating byte diff.
- `src/app/data-table-editor-ui.ts` is only a basic 100-row pager with JSON text cells
  and direct DOM listeners. It is useful as an honest fallback, but it has no typed
  grid, sort/filter projection, frozen columns, multi-edit, duplicate, CSV mapping,
  revision-bound preview token, accessible grid semantics, or Project transaction.
- `src/project/project-domain-query-adapters.ts` and
  `src/project/project-domain-mutation-adapters.ts` prove UI/agent parity for one
  query and one row upsert, but not the complete document workflow.
- `src/project/project-workspace.ts` persists one `axiom.data-table` entry. A complete
  workspace must explicitly decide whether v2 supports multiple typed table
  resources; it must not silently overload that singleton.

## Precise capability gap

Do not request separate functions for each button. After lawful catalog recovery,
repeat discovery and composition for one narrow missing boundary:

**Data table document session** — a private, revision-fenced owner that borrows the
canonical table/schema/reference authorities and exposes identical UI/agent query,
preview and apply operations.

Its minimum contract is:

- `openDataTableDocumentSession(context)` validates Project/Data/schema revisions,
  stable schema/table IDs, capabilities and limits; it retains no DOM.
- `queryDataTableDocumentWindow(session, query)` returns an owned immutable window,
  exact total, stable row IDs, typed cell presentations, Problems, selection state,
  and deterministic sort/filter order. Query bounds: at most 512 returned rows, 256
  columns, 8 sort keys, 32 filters, and 256-code-unit search text.
- `previewDataTableDocumentCommand(session, command)` validates cell/record/bounded
  multi-edit/duplicate/import/schema-migration intent without mutation and returns
  exact changed/unchanged IDs, field Problems, reference/save impact, and a digest
  bound to current Project/Data/schema/reference revisions.
- `applyDataTableDocumentCommand(session, previewToken)` revalidates the digest and
  commits through the Project transaction once. It returns the same immutable
  command receipt to UI and agent callers. Stale, partial, cancelled, or failed work
  publishes nothing. Adoption never retries an originating command automatically.
- `closeDataTableDocumentSession(session)` releases indexes, selections and borrowed
  authority exactly.

The session may internally compose AX-TBL-004/009/010, AX-PRJ-181/184/186/187 and
schema/reference functions. It must not expose `DataTable`, maps, callbacks, DOM,
runtime handles, mutable rows, or generated bytes as authority.

Secondary gaps, each requiring separate discovery before any request, are:

- an indexed sort/filter owner if representative 100k-row scans cannot meet the
  document query budget;
- deterministic duplicate-ID allocation (the creator may propose a name, but the
  resulting stable Data ID must be explicit and collision-checked);
- safe CSV decode/encode plus mapping preview (never canonical Project authority);
- a Project-v2 multi-Data-resource manifest if the current singleton table cannot
  represent the R7 resource browser truthfully;
- unified destructive schema migration planning that joins generic-schema migration,
  exact Data record impact, cross-domain references, save-version compatibility and
  Project commit in one reviewed token.

## Performance and resource budgets to validate

Budgets are proposed regression gates, not approval evidence or universal hardware
claims. Calibrate with representative corpora and 30 fresh processes after recovery.

| Operation | Maximum corpus | Proposed P95 |
| --- | ---: | ---: |
| Open existing document/index | 100,000 rows × 256 sparse columns | 750 ms cold, cancellable before publication |
| Unfiltered cached window | 512 rows | 12 ms |
| Sort/filter/search window | 100,000 rows, 8 sorts, 32 filters | 25 ms after index; 100 ms uncached preview |
| Single-cell/record preview | one record, full schema | 8 ms |
| Single-cell/record apply excluding durable checkpoint I/O | one record | 16 ms |
| Multi-edit preview/apply | 10,000 records | 250/500 ms, progress and cancellation before publication |
| Canonical JSON import preview | 32 MiB / 100,000 rows | 1,500 ms worker budget |
| CSV mapping preview | 32 MiB / 100,000 rows | 2,000 ms worker budget |
| Reference/save impact report | 1,000,000 explicit edges | 750 ms with progress |

Also gate peak retained bytes, zero accessor execution on hostile input, deterministic
reordered-input results, keyboard operation, screen-reader row/column announcements,
focus retention under virtualization, reduced motion, 200% zoom, and plain-language
disabled/error reasons. Existing `tests/data-table.test.ts` only proves broad
100,000-row bounds (`<2000 ms` first read and `<50 ms` cached); it is not percentile
evidence for this proposed session.

## Play and standalone rules

- Play compiles/restores authored Data into an independent fork. Editing is disabled
  or clearly targets authoring while Play is active; runtime values never overwrite
  authoring implicitly.
- Runtime Watch records provenance and revision/tick context. Default controls are
  filter, pause display, copy ID/value, and locate source. Overrides require an
  explicit Play-debug mode and are discarded on Stop.
- Standalone builds consume canonical Data bytes and compiled indexes in the game
  package; they import no editor UI/session code and read no editor-only state.
- A standalone save carries schema/version/integrity evidence and uses contiguous
  approved migrations. Missing required Data/Asset references fail Build before
  publication. Localization fallback and Data safety/export policy must match Play.
- Required gates: `.axiom2` Save/Open round-trip, isolated Play/Stop hash equality,
  authored-versus-runtime comparison, direct-file or target-host standalone boot,
  save/load/migration, localization fallback, reference closure, deterministic build
  hashes, and build cancellation leaving no partial artifact.

## Agent contribution lifecycle

Agents developing games use this sequence:

1. Describe the game outcome and discover approved Data functions/catalog entries.
2. Compose approved queries/commands first. If the complete outcome is possible,
   stop; do not request a convenience duplicate.
3. If a real gap remains, create the durable capability request required by
   `Documentation/CAPABILITY_REQUEST_SPECIFICATION.md`, including game need,
   ownership, contract, fallback, limits, failure policy and performance budget.
4. Research and build candidate code only in `experiments/`; the game uses the
   documented honest fallback while the candidate is unavailable.
5. Test hostile input, atomic failure, ownership/teardown, determinism, performance,
   Project round-trip, Play isolation, standalone behavior and accessibility.
6. Obtain independent verification and approval. Publication updates governed
   evidence/catalog/facades atomically; the candidate is not production before that.
7. Adopt through an exact Project capability lock. Re-preview the creator's original
   command against current revisions and require explicit reviewed resume—approval
   never authorizes an automatic retry.

This loop lets game development improve Axiom without letting a game import candidate
code or bypass approval.

## Recommended implementation order after recovery

1. Finish lawful catalog recovery; repeat exact discovery/composition.
2. Decide and specify v2 multi-table/resource authority before building browser tabs.
3. Request only the Data table document-session gap if still absent.
4. Validate indexed query behavior and budgets before selecting an index design.
5. Build typed grid/form projection and shared agent facade over the same session.
6. Add duplicate and bounded multi-edit, then JSON and safe CSV preview/import.
7. Join schema migration to exact record/reference/save impact planning.
8. Integrate Project transaction, undo/redo, Problems and resource header.
9. Prove Play isolation, Runtime Watch defaults and standalone packaging.
10. Obtain independent approval/publication, adopt with a capability lock, then
    retire the current JSON-text/pager UI only after parity and migration evidence.

## Sources inspected

- `TODO.md`, R7 lines 151–158.
- `Documentation/DATA_TABLE_SPECIFICATIONS.md`.
- `Documentation/GAME_DATA_SPECIFICATIONS.md`.
- `Documentation/DOMAIN_OWNERSHIP_MATRIX.md`.
- `Documentation/VALIDATED_FUNCTION_WORKFLOW.md`.
- `Documentation/APPROVED_FUNCTIONS.md`.
- `Documentation/DATA_RESOURCE_BROWSER_CANDIDATE_SPECIFICATION.md` (v0.4 remains
  verify-eligible experiment only).
- `src/game-data/data-table.ts`.
- `src/app/data-table-editor-ui.ts`.
- `src/app/data-authoring-ui.ts`.
- `src/project/project-domain-query-adapters.ts`.
- `src/project/project-domain-mutation-adapters.ts`.
- `src/project/project-workspace.ts`.
- `tests/data-table.test.ts` and `tests/data-authoring-ui.test.ts`.
