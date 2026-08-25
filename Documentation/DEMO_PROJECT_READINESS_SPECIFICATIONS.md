# Demo project readiness specifications

Status: APPROVED — validator and FPS/RTS fixtures verified  
Version: 1.0.0  
Updated: 2026-08-13

## Purpose

Axiom's acceptance demos must be ordinary authored content. They may declare
entities, components, input actions, data keys and event-flow nodes, but the
engine must not branch on a genre or demo identity. This contract supplies a
bounded, deterministic validator which can be shared by Project Readiness UI,
CI fixtures and future templates.

The validator proves structural completeness, not visual quality or runtime
correctness. A requirement is satisfied only by an explicit authored provider;
labels and demo names have no semantic effect.

## Shared records and limits

`DemoProjectManifest` is a deeply frozen, exact, data-only record containing:

- `id`: lowercase 32-hex durable ID;
- `title`: NFC string of 1–128 Unicode code points;
- `providers`: 1–4,096 exact records `{id, capability, authority, entityId}`;
- `entities`: 1–65,535 exact records `{id, componentTypes}`;
- `inputActions`: 0–1,024 exact records `{id, bindings}`;
- `flowNodes`: 1–16,384 exact records `{id, kind, next}`.

Provider, entity, action and flow IDs are lowercase 32-hex strings. Capability,
authority, component-type and binding names are NFC dotted identifiers containing
1–96 ASCII lowercase letters, digits, dots or hyphens. Lists are dense, frozen,
unique and canonically ascending. A provider's `entityId` is nullable; non-null
references must resolve. Flow `kind` is `entry`, `action`, `success` or `failure`.
Exactly one entry is required. Every edge must resolve.

`DemoReadinessRequirements` is a deeply frozen exact record containing canonical
unique lists of required capabilities, component types and input actions, plus
`requireSuccessPath` and `requireFailurePath` booleans. Each collection is limited
to 4,096 entries.

Reports contain frozen canonical findings with a stable code, source kind,
nullable source ID, message and an exact navigable source descriptor. The descriptor
contains `domain`, nullable stable `objectId`, `property`, `focusActionId` and
`fixActionId`; it routes capability, component, input and flow failures without
parsing the message or rendered UI. Codes are `missing-capability`,
`missing-component`, `missing-input`, `missing-success-path`,
`missing-failure-path`, or `trigger-cycle`. A report is ready only when findings
are empty. Reachable authored-flow cycles are findings with the exact repeated node
as their navigable source; unreachable content does not create a runtime-cycle claim.

## AX-RDY-001 — `assessDemoProjectReadiness`

Input: one `DemoProjectManifest` and one `DemoReadinessRequirements`.  
Output: deeply frozen `{ready, findings, reachableFlowNodeCount}`.

The function validates both records completely before producing a report.
Malformed, aliased, non-frozen, oversized, non-canonical, dangling, duplicate or
invalid input throws `TypeError` or `RangeError`. A breadth-first graph walk from
the entry node computes reachability. Required success/failure paths are satisfied
only by reachable nodes. Missing findings sort by code, then source ID and message,
so output is deterministic and independent of host collection ordering.

Mutation: none. Ownership: the report owns all output arrays and records. Input
references never escape. Complexity: `O(P + E + A + V + L + R log R)`, where
`L` is edge count and `R` is finding count. Allocation is allowed; this is a cold
editor/CI operation. Compatibility: ES2022 only, no browser or platform APIs.

Tests must cover complete FPS and RTS manifests, each missing requirement class,
unreachable outcomes, dangling edges, duplicates, canonical ordering, malformed
Unicode/records, capacity boundaries, deterministic repeat output, frozen output
and input non-mutation.

## Acceptance fixtures

`src/conformance/fps-project-fixture.ts` and `src/conformance/rts-project-fixture.ts` are authored
data fixtures, not engine modules. They may export frozen constants but no callable
functions. Their providers point to generic authorities such as semantic input,
character control, navigation, triggers, game data, scene flow, selection,
production and HUD binding. Readiness tests must prove both fixtures satisfy their
own explicit requirement sets.

Runtime playability, authoring UI, save/reopen, renderer evidence and budget-device
evidence remain separate release gates; this validator must never mark those gates
complete by itself.

## Verification evidence

`tests/project-readiness.test.ts` proves both fixtures ready and covers all five

## Engine capability authority resolution

### AX-RDY-002 `createEngineCapabilityRegistry`

Input: a frozen array `[1,256]` of exact, frozen authority descriptors. Each has
canonical `authority`, integer `apiVersion [1,65535]`, and 1–4,096 canonical,
strictly sorted capability descriptors `{id, minimumApiVersion,
maximumApiVersion}`. Authority names are strictly sorted and unique.

Output: a frozen opaque registry owning copied lookup state. The registry is
generic: it contains no demo, genre, project-title, or entity branches.

Errors: malformed ownership, names, ranges, duplicates, or overlapping authority
claims throw before publication. Capability ranges may describe a known contract
that is unavailable at the authority's active API version. Complexity is
O(authorities + capabilities) cold.

### AX-RDY-003 `resolveDemoCapabilityProviders`

Input: a live registry and a validated `DemoProjectManifest`.

Output: frozen deterministic report with `resolvedProviderCount`, `ready`, and
sorted findings. Every provider must reference an authority registered by the
running engine and a capability advertised compatibly at that authority's active
API version. Finding codes are `unknown-authority`, `unsupported-capability`, and
`incompatible-authority-version`.

The resolver does not infer support from a provider's own declarations and does
not execute providers. Complexity is O(providers) expected; no per-frame work.

### AX-RDY-004 `destroyEngineCapabilityRegistry`

Input: an owned registry. Output: `void`. Idempotently clears private lookup state;
subsequent resolution rejects the closed registry.

## Generic Event authoring and live readiness surface

### AX-APP-158 `initializeEventAuthoringUi`

Input: a connected `Document` and live AX-EVT-005 effect catalog. Output: frozen `EventAuthoringUi` owning an active,
data-only typed event draft and compiled AX-EVT-001 authority. The initial document
contains one `input.activate` entry. Users may append nodes, select nodes, edit a
node's canonical type and optional stable target entity UUID, or delete only a
terminal non-entry node. Each change compiles a complete candidate before replacing
the active program; failed candidates leave the prior authority and UI intact.

The editor exposes the types currently representable by AX-EVT-001/002:
`input.activate`, `condition.flag`, `data.number`, `entity.state`, `event.chain`,
and `scene.route`. Effect payloads are validated by AX-EVT-006 before candidate
publication. These are typed causal envelopes and commands, not claims that
runtime persistence, dispatch, condition evaluation, or effect execution exists.

The adjacent Project Readiness surface is derived from the active compiled draft.
It reports node/edge validity and explicitly lists unbound capability-provider,
project-persistence and runtime-dispatch blockers. It never reads demo fixtures and
never marks a project complete from structure alone.

### AX-APP-159 `readEventAuthoringNodes`

Input: live owned UI. Output: deeply frozen owned node records in canonical order.
No DOM or private compiled-program reference escapes. Complexity O(nodes + edges).

### AX-APP-160 `destroyEventAuthoringUi`

Input: owned UI. Output: `void`. Idempotently removes listeners, destroys the active
compiled program, releases draft/DOM references, and leaves existing editor and
runtime owners untouched.

## Generic Data schema and value authoring

### AX-APP-161 `initializeDataAuthoringUi`

Input: connected `Document`. Output: frozen UI owning a live AX-DAT-001 schema,
AX-DAT-005 store, and two generic entity owners labelled Player and NPC. Users may
append numeric or boolean stat definitions, select an owner/stat, and edit values.
Each schema change constructs and populates a complete candidate schema/store before
replacing the active authority; each value change uses an AX-DAT transaction.

Numeric definitions support finite min/max/default and entity, scene, campaign,
profile, or transient scope. Boolean definitions use the existing blackboard
authority. Free-form strings remain visibly blocked because the approved schema has
no string blackboard kind.

### AX-APP-162 `readDataAuthoringSnapshot`

Input: live owned UI. Output: deeply frozen independent definitions, owners, and
current typed values. No schema, store, handle, DOM, or mutable alias escapes.

### AX-APP-163 `setDataAuthoringEffectPublisher`

Input: live UI and nullable callback receiving frozen `{definitionId, ownerId,
value}` from the active selection. Output: `void`. The UI exposes the selected
typed value to Event authoring, while explicitly reporting that runtime data-write
addressing is blocked until the effect catalog accepts definition and owner IDs.

Template creation and Play readiness are deliberately separate. A structurally
valid ordinary-content template may always be created so authors can resolve its
missing capabilities incrementally. Start Play remains disabled until every
provider resolves against the active engine registry. Status text states both facts;
capability findings remain keyboard-operable deep links.

AX-RDY-005 validates a complete replacement registry candidate before atomically
publishing its authorities into the existing owner. AX-APP-294 then re-resolves the
selected template. Composition roots must publish only capabilities backed by live
owners and remove them before owner destruction.

The production Event type selector is rebuilt from AX-EVT-042 at initialization.
Only non-effect entry/condition node types remain intrinsic UI choices. This keeps
human controls and agent discovery on the same live catalog authority.

### AX-APP-164 `destroyDataAuthoringUi`

Input: owned UI. Output: `void`. Idempotently removes listeners and destroys the
active store then schema. Custom schema project persistence remains an explicit
readiness blocker; no save claim is made.

Restored Event documents may contain registered project-defined node type IDs that
were not in the initial editor catalogue. AX-APP-159 adds those exact validated
types to the selector before publication so template/Open content remains visible
and editable. This is generic restoration behavior, not a genre branch.

## Canonical authored-section persistence codecs

- AX-PRJ-054 `encodeAuthoredDataSection(snapshot)` validates the complete active
  schema, owners and values through AX-DAT schema/store transactions, then returns
  canonical `AXAUTHDATA1` UTF-8 bytes bounded to 8 MiB.
- AX-PRJ-055 `decodeAuthoredDataSection(bytes)` canonical-decodes, owns, freezes and
  independently revalidates the complete authority before returning a snapshot.
- AX-PRJ-056/057 `encodeAuthoredEventSection(nodes)` /
  `decodeAuthoredEventSection(bytes)` perform the equivalent bounded
  `AXAUTHEVENT1` round trip and validate every graph through AX-EVT-001.

Malformed shapes, aliases, IDs, labels, ranges, values, owners, dangling/cyclic
graphs and capacity violations throw before output publication. These codecs are
the candidate-first persistence boundary; workspace section commit/open wiring is
the remaining step before the UI may remove its persistence blocker.

- AX-APP-165 `replaceEventAuthoringNodes(ui,nodes)` compiles the complete candidate
  before replacing the live Event draft and destroying its previous program.
- AX-APP-166 `replaceDataAuthoringSnapshot(ui,snapshot)` constructs and restores a
  complete candidate schema/store before replacing the live Data authority.
- AX-PRJ-058 `commitWorkspaceAuthoredAuthorities(...)` validates both canonical
  authorities before one project revision atomically adds/replaces paired
  `axiom.authored-data` and `axiom.authored-events` entries.
- AX-PRJ-059 `copyWorkspaceAuthoredAuthorities(workspace)` requires a complete pair
  and returns independently decoded/validated authorities for Open/New rehydration.

## Narrative dialogue and quest graph foundation

### AX-NAR-001 `compileNarrativeGraph`

Input: frozen canonical nodes `[1,16384]` with stable 32-hex IDs, kind
`dialogue|choice|objective|outcome`, bounded NFC text, sorted successor IDs,
optional Event node reference, and optional Data definition/owner references.
Exactly one root is required; all nodes must be reachable and acyclic. Reference
sets are provided separately as frozen sorted IDs and every declared reference must
resolve. Output: frozen opaque adjacency authority. No genre branching exists.

### AX-NAR-002 `readNarrativeNode`

Input: live graph and node ID. Output: independently frozen node record including
owned successor/reference values. Missing IDs reject.

### AX-NAR-003 `destroyNarrativeGraph`

Input: owned graph. Output: `void`; idempotently releases nodes and adjacency.
This foundation validates dialogue/quest content but does not claim localization,
runtime condition evaluation, persistence, cinematic playback, or presentation UI.

AX-APP-167–170 provide list-first Narrative authoring with live Event/Data
reference pickers and candidate compilation. AX-PRJ-060/061 persist the exact graph
and reference catalogs as canonical `AXAUTHNARRATIVE1`; AX-PRJ-062/063 atomically
commit and restore the `axiom.authored-narrative` gameplay entry during Save/Open.

## Professional project templates

AX-APP-173 `initializeProjectTemplateUi(document,registry,compose,play)` owns the
template selection/readiness surface. Named FPS, RTS, RPG and bowling manifests are
ordinary immutable content records; routing, capability resolution, composition and
Play callbacks are generic. Missing registered authorities disable Create/Play and
render dependency buttons carrying canonical capability IDs. AX-APP-174
`destroyProjectTemplateUi(ui)` idempotently releases all listeners. Template
selection never claims readiness from manifest declarations alone.
finding classes, unreachable outcomes, deterministic independent reports, frozen
ownership, dangling edges, duplicates, non-canonical collections, unfrozen input,
Unicode normalization, entry cardinality and lower capacity rejection. Production
and test TypeScript builds and governance must remain green before release.
## AX-APP-378 template customization

`composeCustomizedProjectTemplateDescriptor` accepts an immutable ordinary template
descriptor plus trimmed NFC title `[1,96]` and summary `[1,512]` Unicode scalars.
It rejects controls and invalid bounds before returning a frozen descriptor candidate
that preserves the manifest, requirements, and Play contract by identity. The visible
Template UI resets fields on catalogue selection, refreshes readiness on input, uses
the candidate for both Create and Play, and releases both listeners on teardown.
## Interactive Event graph layout and ports

AX-APP-158 projects each compiled node to deterministic depth/order coordinates and
renders separate native source and target port buttons with stable node IDs. Selecting
a source then a target routes through AX-APP-352, so cycle, missing-node, duplicate,
ordering and ownership validation is identical to keyboard edge creation. Failed
connections preserve the compiled program and expose contained diagnostics. All
delegated listeners are released through the existing AX-APP-160 lifecycle.
