# Data workspace UX design

Status: recovery-safe product and interaction research only  
Date: 2026-08-24  
Scope: R7 Data workspace; no production, catalog, evidence, approval, or lifecycle change

## Outcome

The Data workspace should feel like a small, safe database made for game creators,
not a programming tool. A creator chooses what they are editing, sees familiar rows
or a form, fixes plain-language Problems, and applies one reviewed change. Stable
Data IDs remain visible and copyable without becoming the primary label.

The recommended information architecture is:

1. **Browse** — all Data resources and saved views.
2. **Tables** — structured collections such as items, enemies, dialogue, and tuning.
3. **Schemas** — reusable field definitions and migration history.
4. **Localization** — message keys and translations in a locale matrix.
5. **Save Data** — profiles, scopes, versions, migrations, and restore previews.
6. **Runtime Watch** — a read-only Play view of live values and causal changes.

These are views inside the one Data domain, not new authoring domains. Assets and
Data remain independent roots. Scenes and Game refer to Data through stable typed
IDs. Data never embeds mutable Scene, Game, or Asset state.

## Shell and layout

Use the common Axiom top bar and four-domain rail. Selecting **Data** opens a
three-region workspace:

- **Left browser (240–320 px):** search, `+ New`, saved views, resource categories,
  validation filters, and a bounded resource list. Each row shows icon, creator
  name, kind, validation dot, and a shortened ID suffix only when useful.
- **Main editor:** table, record form, schema designer, localization matrix, Save
  Profile editor, or Runtime Watch. Tabs retain unsaved context and expose dirty
  state without hiding it in colour alone.
- **Right Inspector/Problems (280–400 px):** contextual help, field details,
  references, validation, and pending-change summary. It collapses below the main
  editor on narrow screens.

Every resource opens with the shared header:

`Name` · type · validation · full typed Data ID · **Copy ID** · **Find Usages** ·
**Locate** · context primary action.

The full identity uses `data-schema:<id>` or `data-record:<id>` where applicable.
Names are presentation and renaming never changes identity. Copy ID must copy the
canonical typed identity, announce success non-modally, and remain available from
the row context menu and keyboard command palette.

## First-use and creation workflow

The empty Data workspace says **“Add the information your game uses”** and offers
four task cards:

- **Create a table** — “Items, enemies, dialogue, levels, or tuning values.”
- **Create a single record** — “One settings object or named configuration.”
- **Add translations** — “Player-facing text in one or more languages.”
- **Set up save data** — “Choose what survives scenes, sessions, and profiles.”

Templates may prefill a draft but cannot create genre-specific hidden behavior.
The creation sequence is a short guided sheet:

1. choose a plain-language purpose;
2. name it;
3. use an existing compatible schema or create fields;
4. preview the resulting resource and generated stable ID;
5. create through the same validated command used by agents.

Advanced limits and canonical formats stay under **Details**. No step asks the
creator to understand runtime handles, canonical bytes, schema owners, or adapters.

## Table editor

The default table experience resembles a modern spreadsheet but does not inherit
spreadsheet ambiguity.

### Main controls

- Sticky toolbar: view name, search, filter chips, sort, columns, frozen-column
  count, row height, **Add record**, **Bulk edit**, **Import**, **Export**.
- First column is selection; second is the frozen creator name; **Data ID** is
  visible by default and can be copied per row. IDs cannot be edited.
- Typed cells use the correct control: checkbox, bounded number, text, enum menu,
  colour, vector group, localization key, or typed reference picker.
- A cell edit is staged locally and visibly marked. Enter commits the cell draft;
  the table-level **Apply** publishes one reviewed transaction. Escape restores the
  prior value. Undo/Redo operates on command receipts, not DOM history.
- Sorting and filtering never change the selected identities. “Select all” must say
  whether it selects the visible window or all matching records and carry a query
  generation fence.

### Bulk editing

Bulk edit opens a review drawer rather than silently applying spreadsheet fill:

1. show exact target count and selection source;
2. choose fields and operation (`Set`, `Clear to default`, numeric add/multiply,
   text replace where explicitly supported);
3. preview representative before/after values and validation failures;
4. report affected references and save compatibility;
5. apply atomically or publish nothing.

Duplicate creates new stable record IDs, shows reference fields that will still
point to the originals, and requires a name/collision review. CSV import is a
convenience adapter only: it must preview inferred mappings and ambiguities and
never execute formulas. Canonical JSON remains the exact portable round-trip.

### Virtualization and performance

The visual table renders only the viewport plus a small overscan; the accessibility
tree must also remain bounded. Use the existing stable-ID bounded-window contract
rather than loading 100,000 rows into the DOM. Maintain a row-height index and
stable scroll anchor by Data ID so sorting, validation refresh, or remote command
receipts do not make the viewport jump.

Search/filter/sort should run against an immutable indexed snapshot in a worker
when the corpus is large. Results carry query and Data revisions. Late or cancelled
results are discarded, never applied to newer authority. Editing pins the active
row so virtualization cannot destroy its focus or draft. Clipboard operations use
bounded chunks and show progress/cancellation for large selections.

Target interaction budgets should be specified and independently measured after
catalog recovery: visible scrolling at the display refresh budget; ordinary cell
feedback within 100 ms; bounded picker/search response within 200 ms at the declared
maximum corpus; long imports, migrations, and validations progressive and
cancellable. These are proposed UX goals, not current evidence.

## Record forms

A record form groups fields into creator-defined sections and uses a two-column
label/control layout that collapses to one column. The header always shows the
record name and stable ID. Required, defaulted, inherited, modified, invalid, and
read-only states are distinct in text/icon as well as colour.

Inline validation explains the remedy: “Choose an Item record from the Items
schema” rather than “type mismatch.” A sticky footer shows `3 unsaved changes`,
**Discard**, **Review**, and **Apply**. Review includes references, scope/save impact,
and the exact fields changed. If authority changed since editing began, retain the
draft and offer a field-by-field re-preview; never retry automatically.

## Schema designer and migrations

The schema designer uses a field list plus field Inspector. A field shows creator
label, stable field ID, type, required/default, bounds, description, and reference
constraint. Reordering and renaming do not change field identity.

Adding a compatible optional field can preview defaults. Destructive or narrowing
changes—delete, type change, reduced bounds, required-without-default, reference
constraint change—must first generate:

- affected record count and sample;
- affected cross-domain references;
- affected save versions/profiles;
- proposed deterministic migration;
- unresolved values and fallback policy;
- standalone/build impact.

The creator can inspect **Before**, **After**, and **Problems** views. Publishing is
blocked until every record has a valid deterministic outcome. Migration preview is
side-effect free; applying publishes the schema, records, reference repair, and
migration receipt atomically. Deleting a schema never silently cascades.

## Typed reference picker

Reference fields never default to arbitrary text entry. Opening the picker shows:

- a clear requirement such as “Choose one Item record”;
- search over name, canonical typed ID, type, and compatible schema;
- filter chips and recent/favourite compatible resources;
- result rows with name, type, ID, validation, source schema, and Locate;
- a preview panel with key fields and usage count;
- an explicit **Select** action, plus **Clear** only when nullable.

Incompatible results are normally omitted; an optional “Show incompatible” view
explains why each is unavailable. Pasting a typed ID resolves through the same
picker boundary and never accepts a display name as identity. Missing targets remain
visible as broken references with the original ID, repair options, and Problems;
they must not be silently cleared or rebound by name.

The picker is reusable from Game conditions/HUD bindings, Scene component fields,
and Asset metadata while ownership remains Data. The caller supplies exact allowed
identity kinds, resource type, and optional schema fence. The result is the same
stable identity an agent receives.

## Localization

Localization is a Data-owned matrix with message keys as stable identities and
locales as columns. The frozen left columns are message name/key and source locale.
Cells show missing, translated, needs-review, placeholder mismatch, overflow risk,
and RTL status using text/icons.

Key workflows:

- add a message with source text and optional description/context screenshot link;
- add/remove a locale through a reviewed impact operation;
- filter missing or invalid translations;
- preview placeholders, plural/select branches, expansion, pseudo-locales, and RTL;
- Find Usages from Game/HUD/Scene/Asset references;
- export/import bounded translation packages with locale and revision fences.

Placeholder or message-format validation blocks only invalid publication, retaining
the draft. Translation completion percentage is informative, not proof of runtime
correctness. A preview clearly states the active fallback chain. Runtime Watch may
show resolved text but never becomes localization authority.

## Save Data

Save Data separates two creator concepts:

- **What is saved:** fields grouped by lifetime—Scene, session, campaign, save slot,
  or profile—with plain descriptions and warnings for transient values.
- **How old saves change:** version history, migration path, compatibility status,
  and representative restore preview.

The Save Profile editor shows schema version, stable Data IDs, default/current test
values, estimated size, last validation, and references. Creators can create a
temporary test profile, preview save bytes in a human-readable summary, restore into
an isolated candidate, and compare before/after. Tests never overwrite real profiles
without explicit selection and review.

Changing a saved field requires an affected-save report. Migration failures identify
profile/version/field by name and copyable stable ID, preserve original bytes, and
offer repair or rollback. Runtime-only dense handles never appear in saves.

## Validation and Problems

Validation is layered and non-destructive:

1. field feedback while typing;
2. record status after local draft validation;
3. table/schema reference and migration validation;
4. Project readiness and standalone closure.

The persistent Problems surface groups by severity and resource, supports next/
previous, Locate, Copy ID, and plain-language remediation. It distinguishes
**Invalid**, **Missing reference**, **Needs migration**, **Out of date**, **Blocked**,
and **Not checked**. Absence of a completed check is never shown as valid.

Apply failures keep drafts, focus the first actionable error, announce a summary,
and preserve the last valid authority. Background validation results include the
revision checked; stale results are labelled and discarded.

## Empty, loading, offline, and error states

- Empty table: explain its purpose and offer **Add first record** and **Import**.
- No filter results: show active filters, **Clear filters**, and never imply the
  table is empty.
- Loading: preserve headers/scroll position and show row skeletons only when useful;
  do not replace the workspace with a spinner.
- Offline/storage unavailable: editing may continue only where the Project contract
  safely supports it; state “Changes are not saved on this device” persistently.
- Permission/read-only: retain Copy ID, Find Usages, Locate, export, and inspection;
  explain why Apply is unavailable.
- Corrupt/import failure: identify file, row/field, and remedy; publish nothing.
- Reference target deleted or unavailable: retain exact typed ID and offer repair.
- Very large operation: show phase, exact/estimated count, cancel, and a final receipt.

## Keyboard, screen reader, touch, and responsive behavior

### Keyboard

- `Ctrl/Cmd+K` global search; `/` focuses local search when safe.
- Arrow keys move within a grid; Tab moves through interactive controls; Enter edits
  or activates; Escape cancels the draft; Home/End and Page Up/Down are supported.
- Shift extends selection; Space toggles the selected row when focus is on its
  selector. Shortcuts never conflict with text editing.
- Every pointer action has an explicit focusable action. Dragging columns or fields
  has Move up/down/left/right alternatives.
- Focus returns to a logical surviving row after delete, filter, or virtualization.

### Screen readers

Use semantic grid/table patterns only when their interaction model is completely
implemented. Announce row/column position, field type, required state, edit state,
validation, and selection count. Virtual row counts and position metadata must
reflect the complete result set without adding all rows to the accessibility tree.
Live regions announce Copy ID, validation completion, staged changes, and command
receipts without repeating routine navigation.

### Touch and reflow

Targets are at least 44 by 44 CSS pixels. Touch selection uses an explicit selector,
not hover or precision gestures. Long-press may open the same menu as keyboard but is
never the only path. Below tablet width, table rows open a record sheet; frozen
columns reduce to Name plus validation, and the Inspector becomes a bottom sheet.
At 200% zoom the creator can complete every workflow without two-dimensional page
scrolling; the data grid may scroll internally with persistent row/column context.

Support high contrast, reduced motion, RTL layout, localization expansion, and text
scaling. Colour never carries validation, selection, save state, or type alone.

## UI and agent parity

The UI is a projection over the same governed boundaries agents use:

- browse/search/pick return bounded immutable projections;
- create/edit/bulk/schema/migration/import actions first produce a preview tied to
  exact Project and Data revisions;
- explicit Apply produces one durable command receipt or no publication;
- receipts expose affected stable IDs, validation/Problems, undo capability, and
  standalone/save impact;
- stale previews require a new preview and creator review; approval or capability
  adoption never authorizes an automatic retry.

An agent creating a game should request a missing capability when approved
composition cannot achieve the intended Data workflow. Candidate code remains
isolated while it is researched, contracted, tested, independently validated,
approved, published, and adopted. Until then, the editor and agent both expose the
same honest fallback or blocker.

## Recommended delivery slices after recovery

1. Adopt the verified Data browser boundary, then implement Browse, shared resource
   header, Copy ID, Find Usages, Locate, and typed picker accessibility.
2. Compose the existing bounded table authority into the virtualized table editor;
   add revision-fenced editing, selection, bulk preview, canonical JSON, and CSV
   mapping preview.
3. Add record forms and schema designer with affected-record/reference/save reports
   and atomic migration receipts.
4. Add localization matrix with placeholder, pseudo-locale, RTL, fallback, and
   expansion validation.
5. Add Save Data/Profile editor with isolated restore and migration preview.
6. Integrate Runtime Watch as a read-only Play projection and complete Project
   round-trip, Play isolation, standalone closure, browser/assistive-technology,
   large-table, migration, localization, and save/load evidence.

No slice is production-ready until its authoring document round-trips, UI and agent
commands agree, failures preserve the last valid authority, relevant performance and
accessibility budgets pass independently, and standalone output remains reproducible.

