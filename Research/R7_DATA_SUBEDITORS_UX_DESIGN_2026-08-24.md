# R7 Data subeditors UX design

Status: recovery-safe product and interaction design only  
Date: 2026-08-24  
Scope: detailed creator workflows for Data authoring; no production, catalog,
approval, evidence, or lifecycle mutation

## Outcome

The Data workspace should let a nontechnical creator describe game information,
relationships, translations, calculations, and save compatibility without feeling
like they are operating a database or writing code. Each editor uses the same
predictable loop:

1. open a resource by creator name or stable typed Data ID;
2. make changes in a local draft;
3. see plain-language validation as the draft changes;
4. review exact records, references, saves, and runtime products affected;
5. explicitly apply one revision-fenced command;
6. receive one durable receipt, or retain the complete draft if publication fails.

Tables, forms, lists, graphs, matrices, previews, and agents are projections over
the same command contracts. A visual gesture never creates a privileged mutation.
Names are friendly presentation; stable IDs are identity and remain visible,
copyable, searchable, and unchanged by rename, reorder, migration, or reimport.

## Shared Data editor frame

Every Data document uses the shared Axiom shell and the same resource header:

`Name` · kind · validation state · full typed ID · **Copy ID** · **Find Usages** ·
**References** · **History** · overflow actions.

The editor frame has four durable regions:

- **Data browser:** schemas, tables, records, localization, narrative, derived
  values, Save Profiles, References, and Runtime Watch. Search accepts creator
  names or exact typed IDs. Saved views store only query/layout preferences.
- **Main editor:** the appropriate form, list, graph, matrix, or comparison.
- **Inspector:** fields and relationships for the current stable selection. It
  never becomes the only place to discover validation or the Apply action.
- **Bottom drawer:** Problems, References, Tasks, Imports, and Play-only Runtime
  Watch. A collapsed summary always exposes error and task counts.

All authoring editors have a sticky change bar showing the number of staged
changes, the revision being edited, **Discard**, **Review**, and **Apply**. Apply is
disabled with a written reason, never merely dimmed. Closing a dirty document asks
the creator to keep the recoverable draft, discard it, or return to editing.

The shared Review sheet contains:

- a creator-readable change summary and exact stable IDs;
- before/after values for every authored mutation;
- affected incoming and outgoing references;
- schema, localization, save, Play, Build, and standalone impact;
- current Problems, warnings, fallbacks, and unavailable checks;
- the exact Project/Data revision fence and command identity;
- **Apply changes** as the sole publication action.

If authority changes while Review is open, the sheet becomes **Out of date**.
Apply is unavailable; **Refresh preview** reconciles the draft field by field.
Approval, capability adoption, another user's receipt, or a background task never
automatically retries the creator's command.

## Record form editor

### Layout and comprehension

Record forms are the default for single settings objects and for focused editing
of one table row. The creator sees the record name, record type, stable record ID,
schema name/ID, validation, and previous/next record navigation. Fields are grouped
into collapsible creator-labelled sections; required fields appear before optional
ones. A short summary at the top says what the record is used for.

Desktop uses a two-column label/control layout with a bounded help column. Narrow
screens and 200–400% zoom reflow to one column without horizontal page scrolling.
Each field exposes:

- creator label and optional description;
- type-appropriate control rather than a raw JSON/text field;
- required, optional, defaulted, inherited, modified, invalid, and read-only state
  in text and icon as well as colour;
- **Copy field ID**, **Reset to default**, and **Find usages** where applicable;
- source of the effective value: authored, default, inherited, migration preview,
  or Play observation.

Reference fields use the typed picker. Names can help search but are never stored
as identity. A broken target retains its exact ID and offers **Locate Problem** and
**Repair reference**; it is not silently cleared or rebound by name.

### Editing journey

1. Entering a field creates a local draft and announces its type and constraints.
2. Input feedback is immediate, but the last valid authored value remains intact.
3. Leaving the field validates the whole record so cross-field conflicts appear.
4. **Review** groups changes by section and reports references/save compatibility.
5. **Apply** publishes the complete record transaction or nothing.

Duplicate first shows which values will be copied, which stable references will
continue to point at originals, and the new record name. The duplicate receives a
new record ID only after apply. Delete is labelled **Remove record**, previews all
usages and save impact, and never cascades invisibly.

Quality-of-life features include previous/next Problem, pin section, favourite
fields, collapse unchanged fields during review, copy value, paste through typed
validation, and compare against defaults or another record of the same schema.

## Schema designer and migration preview

### Schema designer

The schema editor presents a reorderable field list and a selected-field Inspector.
Each row shows label, stable field ID suffix, type, required/default state, usage
count, and validation. Add Field opens a small task-oriented menu: text, number,
yes/no, choice, reference, vector/colour, collection, or advanced type. Technical
storage details remain under **Advanced**.

The Inspector controls creator label, stable field ID, description, type, required,
default, bounds, choices, collection limits, reference constraint, save scope, and
editor presentation. Rename and reorder preserve the field ID. Changing an ID is
not an editable action; an intentional replace is a migration with a new identity.

Compatible additions can show a simple default preview. Narrowing or destructive
changes—removal, incompatible type change, reduced bounds, required without a
valid default, changed reference constraint, or changed save meaning—automatically
open Migration Preview before they can be applied.

### Migration Preview workspace

Migration Preview is a side-effect-free comparison with five tabs:

- **Summary:** exact affected records, references, Save Profiles, builds, and
  unresolved count, including what has not yet been checked.
- **Before / After:** synchronized record form or table views with changed fields
  highlighted by text/icon and the stable record/field IDs available.
- **Rules:** plain-language conversion steps such as “Use 0 for missing Health.”
  Advanced canonical rule details are inspectable but not the default presentation.
- **Unresolved:** bounded samples plus filters for every failure class; resolving a
  sample must represent a deterministic rule or explicit per-record outcome.
- **Problems:** blockers, warnings, unavailable evidence, Locate, and Copy ID.

The impact banner distinguishes exact totals from estimates. A preview never says
“safe” when record, reference, save, or standalone analysis is unavailable. The
creator may export a read-only impact report, cancel without mutation, or apply one
atomic schema + record + reference + migration transaction. Original save bytes
and source imports are preserved. Partial migration publication is prohibited.

For large migrations, analysis is progressive and cancellable. Review remains
disabled until the complete revision-fenced corpus is checked. Reopening a saved
draft revalidates it rather than trusting its previous counts.

## Narrative Data editor

Data owns reusable dialogue, text, choice records, narrative variables, and typed
relationships between those records. Game owns when narrative starts and how it
affects objectives/events; Scene owns placed speakers/triggers; Asset owns portraits,
voice, animation, and presentation resources. The Narrative editor links to those
resources but does not absorb their authority.

### Graph and list parity

The default visual graph provides nodes, typed ports, connections, minimap, search,
zoom-to-selection, validation overlays, and automatic tidy layout. Every graph
operation has an equivalent **Outline** view:

- nodes are a keyboard-reorderable list identified by stable narrative-node ID;
- each node expands to a normal form for text, choices, conditions, successors,
  referenced Data, localization keys, and presentation references;
- connections are explicit labelled relationship rows with **Go to target**,
  **Change target**, and **Remove relationship**;
- graph canvas position is a view preference, never narrative semantics.

Switching Graph/Outline never loses selection or draft state. Selection is by stable
ID. Dragging a connection stages the same command as selecting a target in Outline.
Invalid drops explain allowed relationship types. Copy/paste creates new node IDs,
shows which external references remain shared, and never duplicates hidden behavior.

### Narrative review and testing

The Inspector shows node purpose, localized text, speaker/portrait/voice references,
choices, conditions, outgoing routes, incoming routes, and stable IDs. A **Path
Preview** allows the creator to select representative condition values and walk a
read-only simulated route. It is labelled simulation, has no authored side effects,
and reports loops, unreachable nodes, dead ends, missing text/locales, and ambiguous
conditions. Play Runtime Watch may show the active node and causal receipt, but
cannot modify the graph.

Review lists added/removed nodes and relationships, affected localization and
assets, unreachable/newly reachable paths, Game usages, and save compatibility.
Deleting a referenced node requires explicit repair or a valid typed fallback.

## Derived Values editor

Derived Values describe deterministic, typed calculations over Data values. The
creator should not need to write arbitrary code, and arbitrary executable text is
never accepted as a formula.

### Three coordinated representations

- **Builder:** a guided sentence-like form—“Final Health = Base Health + Bonus
  Health”—using typed value/function pickers and visible units/types.
- **Graph:** stable input, operation, and output nodes with typed connections,
  dependency direction, cycle Problems, and an accessible auto-layout.
- **Definition list:** canonical keyboard/screen-reader alternative showing each
  derived value, stable ID, return type, ordered dependency rows, operation tree,
  and validation.

All three edit the same draft and keep the same stable selected operation/value ID.
The Builder is default for simple calculations; Graph helps explain relationships;
the list remains capable of every authoring action. A read-only formula line may
summarize the definition, but raw formula text is neither the authority nor an
execution surface.

The operation picker is searchable and grouped by creator meaning: arithmetic,
comparison, choice, clamp/range, collection aggregate, and approved domain-specific
operations. Each operation shows accepted types, output type, fallback behavior,
and cost classification. Unsupported intent offers **Request capability** with the
missing outcome and current Project requirement prefilled; candidate code never
appears as a usable operation before approval, publication, and exact adoption.

### Explain and evaluate

An **Explain value** panel displays a bounded topological trace: current test inputs,
each operation/result, chosen branches, fallback/default sources, and final output.
Creators can choose authored sample records or enter temporary test inputs. These
are preview-only and cannot write authored or Runtime Watch values.

Review reports changed dependencies, cycles, type/unit problems, affected HUD/AI/
Game usages, save/build impact, runtime cost estimate and unavailable performance
evidence. Unknown or uncalibrated cost is **Not measured**, never green. Runtime
Watch can show live derived outputs and causal inputs read-only.

## Localization matrix

Localization uses stable message IDs as rows and locales as columns. Frozen columns
show creator message name/key, source text, context, and Copy ID. Locale headers
show completion, review, fallback, plural-rule, and RTL state. Cells distinguish
missing, draft, translated, needs review, placeholder mismatch, branch mismatch,
fallback active, and expansion risk using labels/icons as well as colour.

### Translation workflow

1. Add a message with source text, description, usage context, optional screenshot
   reference, placeholders, plural/select branches, and generated stable ID.
2. Add locales through a reviewed operation that states fallback chain and affected
   messages/build products.
3. Filter to missing, invalid, needs-review, fallback, overflow-risk, or a saved
   translator view. Filters never change identity or publication scope silently.
4. Edit inline or open a focused translation form with source, context, placeholders,
   plural branches, character guidance, and usages visible together.
5. Review exact changed messages/locales and explicitly apply one bounded command.

Import/export packages carry locale, message IDs, source revision, placeholder
contract, and query fence. Import shows new/changed/stale/unknown rows and never
matches by display text alone.

### Preview modes

The preview toolbar offers normal, pseudo-localized, expansion stress, and RTL.
Pseudo-localization preserves placeholders and markup contracts while making
untranslated and truncating UI obvious. Expansion presets include representative
growth rather than one misleading percentage. RTL mirrors directional layout where
the consumer supports it but does not reverse IDs, numbers, paths, or arbitrary
content. A side-by-side preview exposes fallback source and actual locale chosen.

Problems cover placeholder/branch mismatch, missing required locale, invalid
fallback chain, bidi control hazards, unsupported glyph/product, overflow risk,
and stale context. Completion percentage is informational and never substitutes for
runtime, accessibility, or standalone validation.

## Save Profiles and restore/migration preview

The Save Data area separates **What the game saves** from **How existing saves are
upgraded**. The overview lists profiles by creator name and stable Save Profile ID,
scope (scene/session/campaign/slot/player profile), current version, estimated size,
migration coverage, last validation, and Problems.

### Profile editor

The main form groups saved fields by scope and presents source Data ID, friendly
label, type, default, version introduced, privacy/sensitivity classification where
applicable, and usage. Runtime-only handles and editor/session state are visibly
ineligible. Adding a field uses the typed Data picker. Removing or changing a field
immediately requires affected-save analysis.

Version history is a readable timeline with stable version/migration IDs, supported
source versions, deterministic steps, validation evidence, and retirement policy.
No migration is inferred by field name or current schema shape.

### Restore preview

**Test restore** always opens an isolated candidate; it never selects or overwrites
a real save implicitly. The creator chooses a bounded fixture/test profile and sees:

- original profile/version/hash identity and preserved-original status;
- chosen migration path and every deterministic step;
- before/after values in forms or tables, with unknown fields preserved/reported;
- missing references, defaults/fallbacks, lossy conversions, size change, and
  current standalone compatibility;
- final **Can restore**, **Blocked**, or **Not fully checked** result.

**Restore into Play test** affects only the isolated Play fork. **Replace selected
save** is a separate, explicitly reviewed operation naming the exact target and
backup/recovery outcome. Migration failure preserves original bytes and identifies
profile, version, record, and field with copyable stable IDs. There is no “continue
anyway” path that silently drops unknown or invalid values.

## Runtime Watch

Runtime Watch is an observation surface available only while an isolated Play
session exists. Its header states **Live Play data — read only**, the Play session
ID, source Project revision, current tick/time, pause state, and loss/truncation.
It never displays an Apply or Save-to-Data action.

The creator can search and pin values, group by system/resource, filter changes,
pause display, step through retained observations, and inspect a bounded causal
history. Each row shows friendly name, stable authored Data ID where one exists,
runtime value, authored/default comparison, last-change tick, cause/receipt, and
whether history was dropped. Copy copies a privacy-bounded diagnostic projection,
not hidden source or arbitrary runtime objects.

Selecting a live value offers **Open authored source** and **Find usages**. Any
future “apply runtime value” feature must start a separate authored draft and full
review against current revisions; Runtime Watch itself remains immutable. Debug
overrides are visibly temporary, confined to Play, cleared on Stop, and never
represented as authored Data.

Empty states distinguish Play not running, no matching observations, value not
instrumented, history expired, and watch unavailable. Unknown is never rendered as
zero, unchanged, or valid.

## References and impact explorer

References is both a document drawer and a Data-wide explorer. It answers two
separate questions:

- **Uses:** what this resource points to;
- **Used by:** what points to this resource.

The default is a bounded grouped list by Game, Scene, Asset, and Data. Each row shows
friendly name, typed stable ID, reference kind, source field/path described in
creator language, validation, Locate, Open, and Copy ID. A graph view is optional
for relationship discovery; the complete keyboard/screen-reader list supports the
same traversal and filtering.

Impact mode is revision-fenced and operation-specific. Rename normally reports no
identity change. Remove, schema migration, localization removal, save change, or
derived-definition change reports direct usages, transitive compiled products,
affected saves/locales, unreachable content, unknown analysis, and exact repair
actions. Counts distinguish complete, bounded sample, truncated, and unavailable.
References never silently repair or publish mutations; repair creates a separate
preview and explicit command.

## Problems and recovery

Problems use stable diagnostic IDs and creator language. Each includes severity,
state, resource name and typed ID, affected field/subresource ID, why it matters,
how to fix it, revision checked, and **Locate**, **Copy ID**, or **Review repair**.
States distinguish Invalid, Missing reference, Needs migration, Out of date,
Blocked, Fallback active, Not measured, and Not checked.

Applying a command either publishes the complete transaction and receipt or leaves
authority unchanged. The draft remains recoverable after validation, storage,
conflict, cancellation, or capability failure. Reconciliation presents:

- **Keep my draft and refresh** for compatible revision changes;
- **Compare changes** for field-level conflicts;
- **Discard my draft** only with explicit confirmation;
- **Save draft for later** when the document contract supports it.

Undo and Redo operate on receipts with current-revision previews. They never replay
stale commands or silently reverse later dependent changes.

## Accessibility, responsive behavior, and quality of life

Every graph and matrix has a complete list/form/table alternative. Canvas-only
keyboard access, hover-only information, drag-only relationships, and colour-only
state are prohibited. Move, connect, disconnect, reorder, resize, and pan actions
have focusable controls. Focus follows stable IDs after sort, filter, virtualization,
migration preview, or receipt reconciliation.

Tables/matrices use a fully implemented semantic grid pattern with row/column
position, edit state, type, validation, selection, and total/virtual position
announcements. The accessibility tree remains bounded. Live regions announce staged
change totals, validation completion, Copy ID, Play Watch status, and receipts
without repeating navigation.

At 320 CSS px and 400% zoom, forms reflow to one column, the Inspector and Review
become full-height sheets, graphs default to Outline, matrices open one locale/message
in a focused form, and no workflow requires two-dimensional page scrolling. Internal
grids may scroll with persistent row/column context. Touch targets are at least 44
CSS px and no precision gesture is required. High contrast, reduced motion, text
scaling, RTL chrome, localization expansion, keyboard-only, switch-style sequential
navigation, and screen-reader workflows require real acceptance evidence.

QOL features shared across editors include command search, recent resources, pinned
records/fields/watch values, saved filters, breadcrumb back/forward, tabs with dirty
state, previous/next Problem, Locate from references, Copy ID everywhere identity is
shown, compare with defaults, recoverable drafts, and consistent Review language.
Preferences never alter authored ordering or runtime semantics.

## UI and agent command parity

Every creator workflow maps to the same governed sequence available to agents:

1. bounded query returns immutable projections plus Project/Data/query revisions;
2. begin or resume a document session for stable resource IDs;
3. stage typed operations without mutating authority;
4. preview validation, references, migrations, saves, products, and Problems;
5. explicitly apply against exact revisions;
6. receive one immutable receipt or no publication;
7. reconcile/close the session and separately preview Undo where supported.

Pointer drag, keyboard action, form edit, paste/import, and agent request create the
same typed operation. UI-only selection, scroll, canvas position, collapsed groups,
and draft focus never enter the authored command. Agents receive the same disabled
reasons and cannot bypass Review, target enumeration, migration, or stable IDs.

When an approved function cannot provide the intended behavior, the UI and agent
surface **Request capability** rather than accepting unvalidated code. The request
records the Project requirement, desired outcome, performance/failure constraints,
fallback, and compatible-request search. Research, candidate implementation, tests,
benchmarks, independent approval, publication, exact Project adoption, and a fresh
reviewed retry remain separate. Adoption never executes the blocked Data command.

## Recommended implementation slices and acceptance

1. Shared frame, IDs, Problems, References, review sheet, receipt reconciliation,
   and record form over the existing bounded Data authority.
2. Schema designer and complete migration/impact preview with atomic apply.
3. Narrative Graph/Outline parity and side-effect-free Path Preview.
4. Derived Builder/Graph/List parity, explanation traces, and cost honesty.
5. Localization matrix plus focused form, pseudo, expansion, RTL, import/export,
   placeholder/plural validation, and standalone packaging checks.
6. Save Profile/version timeline and isolated restore/migration preview.
7. Play-only read-only Runtime Watch and causal/reference links.
8. Integrated large-corpus, conflict/recovery, Play isolation, save preservation,
   standalone, browser, keyboard, assistive-technology, touch, RTL, expansion, and
   constrained-device acceptance.

The design is not production evidence. Completion requires round-trip tests for
every authored document, shared UI/agent receipt equivalence, exact stable-ID
preservation, atomic failure/recovery, calibrated performance budgets, accessible
alternatives, Play isolation, save migration preservation, and reproducible
standalone runtime behavior.
