# Project template composer specifications

Template creation is one observable operation. While pending, selection, Create and
Play are disabled. AX-APP-307 awaits the current operation and returns an immutable
operation/template/status/message receipt; repeated activation cannot overlap work.
AX-APP-392 `requestProjectTemplateCreate` starts that same transaction without a
synthetic click, applies the same busy publisher, and directly awaits its numbered
frozen created/failed receipt. The visible Create button delegates to this boundary.

## Catalogue and Play-entry integration

The single `acceptanceProjectTemplates` authority contains all four ordinary
descriptors consumed by UI, tests and agents. The template UI does not reconstruct
or hard-code a second catalogue. Its Play callback receives the selected immutable
descriptor; the composition root verifies `play.startFlowNodeId` exists in the
active authored Event authority before invoking generic Play. Missing materialized
entry rejects rather than silently starting an unrelated runtime.

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-TPL-001 — `composeProjectTemplateCandidate`

Input: live engine capability registry and one deeply frozen exact template
`{id,title,summary,manifest,requirements,play}`. Template ID is a canonical dotted
name; title/summary are NFC plain text bounded to 128/512 code points. Manifest and
requirements use AX-RDY-001. Play is exact `{startFlowNodeId}` referencing the
manifest's unique entry node.

The function executes structural readiness and registered authority/capability
resolution before publishing. Output is a deeply frozen UI-facing candidate:
`{ready,id,title,summary,preview,readiness,capabilities,play}`. Preview contains
entity/component/input/provider/flow counts. Play contains the manifest identity and
entry identity only; runtime owners remain composition-root responsibilities.

Malformed ownership/text/entry references throw. A structurally incomplete or
capability-incompatible template returns `ready:false` with both complete reports;
it never disguises missing engine support. Mutation: none. Complexity linear in
manifest size plus finding sort. Compatibility: ES2022 only.

`src/project/acceptance-project-templates.ts` supplies ordinary frozen FPS, RTS, RPG and bowling
template descriptors wrapping the existing authored fixtures. They contain no
functions, genre branches or alternate runtime path.

Tests verify all four templates against a catalog of their real declared authorities,
preview counts, play entry, incomplete and unknown-authority reports, malformed
ownership, deterministic independent output and registry teardown.

## AX-TPL-002 — `materializeProjectTemplateWorld`

Input: live World scene session, one template descriptor, and frozen identity and
transform SceneComponentRecord templates. The foundation records must have kinds
`world.identity` and `world.transform`. The descriptor is structurally revalidated.

Output: one candidate-replaced World scene document. Every manifest entity becomes
one root World entity in canonical manifest order. Its 32-hex stable identity maps
deterministically to a UUIDv4-shaped World ID. Foundation components are independently
owned; a lossless unknown `template.metadata` component stores the source entity ID
and original sorted component-type list. The existing scene ID is retained and
revision increments once. Existing entities are replaced, never mixed implicitly.

Duplicate mapped IDs, revision exhaustion, malformed foundation templates or final
component/schema validation rejects before AX-WLD-027 publication. The single
replacement is atomic and clears obsolete undo/redo through existing session policy.
This is ordinary project content; no manifest or genre branch changes runtime code.

## Verification evidence

`tests/project-template-composer.test.ts` verifies ready FPS/RTS candidates against
their complete declared authority catalog, exact preview/play data, honest missing-
authority reporting, malformed ownership and play-entry rejection, deterministic
independent output and registry teardown.
## Public template discovery snapshots

AX-APP-348 `copyProjectTemplateCatalogue` returns a deeply frozen, independently
owned list of every ordinary template ID, display name, summary, and exact
entity/component/input/provider/flow preview counts. The visible template panel
renders the same counts and explicitly identifies them as ordinary editable
content. It has no inputs beyond a live template UI, performs no DOM parsing, and
throws `TypeError` for closed or foreign owners.

The visible catalogue is a labelled listbox. Arrow keys wrap through candidates,
Home and End select the bounds, focus follows the selected stable template ID, and
all keyboard ownership is released with the template UI.

AX-APP-349 `copyProjectTemplateReadiness` returns a deeply frozen selected-template snapshot containing the stable template ID, readiness boolean, and independently owned ordered capability finding IDs. It accepts only a live template UI and throws `TypeError` for closed or foreign owners.

## Agent edit-command parity

AX-APP-351 `applyEventAuthoringEdit` applies the same validated typed-node edit used
by the visible Event editor without clicking or scraping DOM state. It accepts a live
Event UI, an existing stable node ID, an approved type, an optional canonical entity
UUID and a bounded payload string. Effect payloads pass through the ordinary typed
staging validator before candidate compilation and publication. Invalid edits do not
publish. Success returns a frozen numbered receipt containing the exact node, type,
target and resulting node count. Complexity is linear in authored node count.
