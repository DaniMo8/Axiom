# HUD visual editor recovery audit and post-recovery contract

Status: recovery-safe design evidence only  
Date: 2026-08-24  
Owner: Game authoring domain

This document does **not** create a capability request, register a candidate, approve code, or grant production authority. Read-only catalog verification stopped on stale AX-AST-135 evidence on 2026-08-24. The catalog and registry references below therefore describe the checked-in incident-era discovery view and must be repeated after lawful recovery.

## Outcome

The checked-in code contains useful point capabilities for HUD data evaluation, normalized widget rectangles, localization-key metadata, deterministic directional focus, and single-draft editor controls. It does not prove the R6 TODO outcome, “HUD visual editor with bindings, responsive states, localization, and focus.”

The smallest missing shared creator/agent boundary is a **revision-fenced Game HUD document preview and edit command family**. It must compile one complete authored HUD document against exact Data/localization snapshots and an explicit preview device/locale/accessibility context, then return the same owned preview, Problems, effects, and receipt to the visual editor and to agents. A DOM-only canvas renderer or another low-level layout primitive would not close the authority gap.

## Recovery stop and discovery method

`npm run catalog:validated:verify` failed before authoritative discovery with:

```text
RangeError: AX-AST-135 evidence is stale: src/assets/asset-package-rights-evidence.ts
```

Consequently:

- no AXCAPCOMP1 composition evidence was generated;
- no Project requirement or AXCAPREQ1 request was created;
- no isolated candidate was implemented or registered;
- no checked-in catalog, registry, evidence, lifecycle, or production source was changed.

This audit inspected the existing source, specifications, focused tests, checked-in discovery catalog, registry summary, capability-request inputs, and master TODO. No HUD-specific open request exists in `Documentation/CapabilityRequestInputs/`.

## Incident-era coverage map

| Concern | Existing point capability | What current evidence actually establishes | Missing for R6 |
|---|---|---|---|
| Typed data binding | AX-UI-001–003; AX-APP-354 | Bounded exact binding records; typed evaluation; progress clamping; missing/wrong-type Problems; isolated single-draft replacement | Data definition existence/type validation against an exact Data revision; formatting; fallback text; multiple bindings/widgets; durable Game document command; usage/reference edges |
| Layout | AX-UI-004–006; AX-APP-357 | One normalized rectangle per widget; unique IDs/orders/keys; immutable copy; one-widget draft replacement | Containers, constraints, margins/padding, min/max size, aspect/safe-area policy, overlap/clip/overflow diagnostics, multi-widget edits, undo, revision fencing |
| Responsive states | AX-UI-004’s description calls normalized rectangles “responsive” | Rectangles use normalized coordinates | Named states/breakpoints, deterministic state selection, orientation/aspect/input-mode/safe-area conditions, inheritance/override rules, state coverage and conflict diagnostics |
| Localization | AX-UI-004 stores `localizationKey` and a pre-resolved `localizedLabel`; localization catalog capabilities exist separately | Key syntax, uniqueness within one layout, NFC label bounds | Stable typed Data localization reference, locale/fallback-chain resolution, missing/plural/parameter diagnostics, pseudo-localization and expansion/RTL previews, text-overflow evidence |
| Sequential focus | AX-UI-004 requires unique numeric `focusOrder` | A unique integer exists for every widget | Focusability semantics, reading-order comparison, hidden/disabled state handling, per-responsive-state order, modal groups/traps, initial/restore focus, visible focus and obscuration checks |
| Directional focus | AX-UI-007 | Deterministic half-plane selection with stable tie-breaks | Explicit neighbor overrides, disabled/hidden filtering, wrap policy, state-specific graph validation, unreachable/cycle/dead-end diagnostics |
| Preview UI | AX-APP-243/244 and `hud-binding-ui.ts` | Native Apply buttons compile one binding or one layout record before replacing an in-memory owner | Shared UI/agent preview command, full document, exact Project/Game/Data revisions, device/locale/safe-area/text-scale context, deterministic renderer-neutral preview tree, Problems/effects, commit/undo receipt |
| Persistence and export | None in the inspected HUD boundary | No evidence | `.axiom2` round trip, Play isolation, standalone compilation, capability-lock binding, migration |

### Important evidence limitations

- `applyHudLayoutDraft` compiles `Object.freeze([draft])`; every successful layout Apply replaces the prior layout with exactly one widget. It is not a multi-widget visual editor command.
- `localizedLabel` is authored into the layout record. No inspected HUD capability resolves the `localizationKey` through a locale catalog snapshot.
- The preview button is created directly in `initializeHudBindingUi`. Its DOM mutation is not exposed as an agent-callable command and its result has no revision or effects receipt.
- The current UI test uses structural stand-ins. It does not establish browser layout, keyboard navigation, screen-reader semantics, responsive reflow, safe areas, RTL, localization expansion, touch, zoom, or standalone behavior.
- `HudLayoutWidget` permits every role to have a focus order even when the role is status-like. The current contract does not distinguish sequentially focusable controls from static announcements.
- Binding evaluation indexes a frozen nested record supplied by the caller; it does not prove that the referenced owner/definition exists in durable Data authority or that a value matches its declared schema revision.

## Domain ownership

The authored HUD document belongs to **Game** because it defines player-facing cross-scene presentation and interaction policy. It may hold stable typed references to:

- **Data** localization messages, schemas, values, formatting profiles, and save-profile preferences;
- **Assets** fonts, sprites, materials, audio cues, and reusable widget-style resources;
- **Scenes** only where an explicitly contracted HUD behavior targets a stable Scene/entity reference.

Data, Asset, and Scene stores remain independent. The HUD command receives immutable revision-fenced query snapshots; it never retains or mutates another domain’s store. Renderer layout products, DOM nodes, thumbnails, and preview rasters are derived outputs, not authored truth.

## Proposed post-recovery capability contract

The names and IDs below are descriptive placeholders, not reserved identifiers. After recovery, discovery may show an approved equivalent and must stop this proposal.

### Boundary shape

One capability should expose two generated Game-facade commands backed by a shared compiler:

1. `previewGameHudDocumentEdit(command)` — pure, repeatable preview; returns no mutation authority.
2. `commitGameHudDocumentEdit(command, previewToken)` — revision-fenced commit of the exact reviewed preview; returns the normal Game mutation/undo receipt.

The visual editor and agents must call these same commands. Previewing or approving must never auto-commit. A commit token is single-use, short-lived, Project/Game-ID-bound, exact-input-hash-bound, and invalid after any referenced revision changes.

### Complete candidate input

The preview command accepts one frozen, exact, deeply owned record containing:

- Project ID, Game document ID, expected Game revision, command ID, actor/session authority, and operation ID;
- the **complete** proposed HUD document, not an implicit patch or current DOM state;
- stable widget IDs and an explicit parent/container tree with no cycles or duplicate ownership;
- widget kind, interaction/focusability, accessible role/name/description references, visibility/enabled policy, style Asset references, and typed Data bindings;
- a base layout plus named responsive states whose predicates use an allowlisted vocabulary: viewport width/height class, orientation, aspect class, safe-area inset class, text-scale class, input modality, and reduced-motion preference;
- deterministic state priority and explicit override fields; ambiguous simultaneous winners reject;
- sequential focus order/group, optional initial and restore targets, and optional cardinal neighbor overrides per state;
- localization message IDs, argument bindings, formatter IDs, locale and fallback policy—never a display string as identity;
- exact immutable query snapshots or digests for referenced Data, Asset and optional Scene records;
- preview contexts, each with explicit viewport, pixel ratio, safe-area insets, locale, direction, text scale, input modality, reduced-motion state, and value fixtures.

No caller-supplied callback, executable expression, CSS, HTML, shader, filesystem path, URL, prototype-bearing object, accessor, Proxy-derived value, NaN/infinity, ambiguous Unicode ID, or unknown field is accepted.

### Owned preview output

The pure preview returns one deeply frozen renderer-neutral result:

- canonical document digest and every referenced revision/digest;
- for each preview context: selected responsive state and reason, resolved locale/fallback chain, deterministic widget tree, computed rectangles after safe-area handling, clipped/overflow flags, visible/enabled/focusable state, accessible name/description, resolved display fixture, sequential order, and cardinal focus edges;
- structured Problems with stable code, severity, owning domain, widget/state/context IDs, plain-language explanation, and suggested creator action;
- exact commit effects: changed Game document, affected references, invalidated derived products, Play/Build consequences, and undo policy;
- an opaque reviewed-preview token whose payload cannot be treated as a commit receipt.

Output ordering is canonical by context order, tree order, authored focus order, and stable ID tie-breaks. No output aliases input bytes or query snapshots.

### Validation and failure policy

Preview is all-or-nothing for structural authority. Invalid/foreign/oversized inputs throw stable boundary errors without output or mutation. Semantically valid documents may return Problems; blockers make commit unavailable.

Required blockers include:

- stale Project/Game/Data/Asset/Scene revision or missing typed reference;
- container cycle, duplicate widget ownership/ID, ambiguous responsive state, or uncovered required preview context;
- invalid constraint system, non-finite result, negative size, unsafe-area violation without explicit allowed overlay, or required content clipped/obscured;
- missing localization message/argument/formatter, exhausted fallback chain, invalid direction handling, or text expansion overflow;
- duplicate sequential focus position, focusable hidden/disabled widget, missing initial/restore target, focus trap without declared modal semantics, unreachable interactive widget, dangling neighbor, or focus target obscured;
- binding type/presentation mismatch, missing fallback fixture, or gameplay authority attempted through a presentation binding;
- unsupported standalone feature or unresolved capability lock.

Warnings may cover intentional safe-area overlays, allowed decorative clipping, non-blocking localization fallback, or recommended target-size/contrast improvements, but each requires an explicit typed disposition before commit where policy demands it. Errors are exposed through the shared Problems surface.

### Responsive-state semantics

- Conditions are declarative and finite; no media-query text or arbitrary expression language.
- Exactly one state wins for every required preview context. Base is an explicit fallback, not an inferred default.
- Selection uses documented specificity followed by authored priority; equal winners are an error, never file order.
- Overrides are sparse and field-explicit. Deleting a state cannot silently preserve its derived rectangles.
- Safe areas are input context, not baked pixels. Text scaling changes measurement and may select a text-scale state.
- Hidden widgets do not occupy focus order unless an explicit retained-layout policy says they occupy geometry; they never remain focus targets.

### Localization semantics

- Stable Data message ID is authority; keys/names are presentation and search aids.
- Preview resolves the requested locale through the exact authored fallback chain and records which locale supplied the message.
- Parameter names and types must match the message contract. Preview fixtures are non-authoritative sample values.
- Pseudo-locales must cover at least expansion, bidi/RTL, combining characters, and long unbroken content.
- The accessible name must contain the visible label where applicable. Raw message IDs are never presented as successful fallback text.

### Focus semantics

- Sequential focus order is authored separately from visual geometry and must preserve meaning and operability.
- Directional navigation may default to deterministic geometry, but explicit edges override it and must be validated in every responsive state.
- Focus changes alone never activate a widget or change context.
- Modal groups declare entry, containment, Escape/back behavior, and restore target.
- Preview reports reading-tree order, sequential order, and visual order separately so reviewers can see divergent but potentially valid sequences.

### Commit and receipt

Commit re-resolves every authority and digest, verifies the preview token and exact candidate hash, and atomically replaces only the Game HUD document. It emits the standard immutable receipt with Project/Game IDs, prior/next revisions and hashes, command/operation IDs, exact Problems disposition, affected typed references, invalidated preview/runtime/build products, undo record, and no-op/changed partition. Any mismatch returns a plain-language stale-preview result and requires a new preview; it never rebases or retries automatically.

### Resource and performance budgets to adjudicate

These are proposed starting budgets, not approved baselines:

- hard caps: 4,096 widgets, 64 responsive states, 32 preview contexts, 16 bindings per widget, 16 localization arguments per message;
- preview compiler: P95 ≤ 25 ms for 4,096 widgets × 16 representative contexts on the governed desktop corpus, measured separately from DOM/raster rendering;
- interactive incremental preview: P95 ≤ 8 ms for one-widget edit over 1,024 widgets × 4 visible contexts, only if an incremental path is proposed and proven byte-equivalent to full compilation;
- memory: explicit byte ledger with a proposed ceiling of 2 KiB/widget plus owned localized fixture bytes and bounded diagnostic storage;
- zero retained input aliases; cancellation before publication; bounded Problem count with deterministic truncation receipt.

The benchmark must compare against the simplest approved composition after recovery. Budgets cannot be relaxed from a failing result without a separately reviewed amendment.

## Required verification matrix

After recovery and a lawful request, representative tests must include:

1. exact complete-document round trip through `.axiom2`, Save/Open, undo/redo, migration rejection for illegal legacy authority, and deterministic encoding;
2. shared UI/agent preview and commit producing identical effects and receipts;
3. stale revisions, stale/forged/replayed tokens, mismatched Project/Game IDs, cancellation, no-op, partial-failure rollback, and concurrent edit races;
4. responsive state boundaries, ambiguous predicates, every orientation/aspect class, safe-area notches, extreme text scales, zoom/reflow, and resize storms;
5. localization fallback, missing messages/arguments, plural/select variants, expansion, RTL/bidi, combining marks, emoji, long unbroken text, and font fallback;
6. sequential keyboard order, gamepad/cardinal navigation, explicit overrides, hidden/disabled widgets, modals, initial/restore focus, no trap, visible/non-obscured focus, and focus without activation;
7. binding reference/type drift, absent runtime values, progress bounds, presentation-only authority, and deterministic fixture evaluation;
8. hostile prototypes/accessors/Proxies, sparse arrays, excessive depth/count/strings, Unicode confusables, duplicate canonical IDs, unknown fields, and mutation-after-call attempts;
9. Play isolation: runtime values update derived HUD only; no Play mutation reaches authored Game/Data state without explicit reviewed apply;
10. standalone compilation and offline launch using only reachable approved capabilities/assets/data, with no editor DOM/state dependency;
11. keyboard-only visual editor use, native semantics, screen-reader announcements, 200% text resize, 320-CSS-pixel reflow where applicable, contrast, reduced motion, touch target and drag alternatives;
12. full and incremental benchmarks, byte-equivalence oracle, allocation ledger, deterministic output, leak/teardown, and repeated open/close.

Browser evidence must use real layout and accessibility APIs; structural fake-element tests are useful unit coverage but cannot satisfy the browser/accessibility gates.

## Product workflow after capability adoption

1. Creator opens **Game → HUD** and sees Layers, Canvas, Inspector, Bindings, Responsive states, Localization preview, Focus map, and Problems.
2. The toolbar exposes device size, orientation, safe area, locale, text scale, input modality, and reduced motion. Multiple pinned contexts compare side by side.
3. Selecting a widget shows its stable Widget ID with Copy ID. Dragging is optional; keyboard nudging, numeric constraints, alignment/distribution, and non-drag alternatives are first-class.
4. Each edit calls the shared preview command. Canvas, focus map, binding sample, and Problems derive only from its output.
5. **Review changes** shows exact responsive/localization/focus effects. **Apply** commits the exact preview; stale work returns to preview.
6. Play consumes an isolated compiled projection. Build uses the same authored document and approved standalone compiler; neither reads editor-only state.

## Post-recovery decision sequence

1. Lawfully repair and verify the approved catalog; do not regenerate merely to hide the stale evidence.
2. Repeat discovery by creator intent and inspect exact contracts/evidence for all HUD, Data binding, localization, Game mutation, preview, undo, Problems, Play, and standalone capabilities.
3. Attempt composition and record exact near matches plus blocking constraints in AXCAPCOMP1.
4. If an approved complete-document preview/edit boundary exists, reuse it and retire this proposal.
5. Otherwise create one Project-bound requirement and one durable request for the boundary above, with an honest fallback: existing point editors remain available but R6 visual-editor apply/build readiness is reported unavailable.
6. Research, contract, experiment, hostile-test, benchmark, independently verify/approve, journal-publish, adopt into the Project capability lock, re-preview the originating action, and require explicit creator resume.

## Research basis

- Unity UI Toolkit/UI Builder uses retained visual trees, style/layout tooling, and flex-based layout; Axiom should preserve the useful separation between authored hierarchy and derived layout without importing CSS as authority: <https://docs.unity3d.com/Manual/UIElements.html>
- Unity Localization models locale-driven string assets rather than baking one display label into layout identity: <https://docs.unity3d.com/Packages/com.unity.localization@latest>
- Unreal UMG exposes widget hierarchy, anchors and a designer/details workflow; anchors are a useful visual affordance but not sufficient responsive-state authority: <https://dev.epicgames.com/documentation/en-us/unreal-engine/umg-ui-designer-quick-start-guide-in-unreal-engine>
- Unreal’s UMG optimization guidance warns that UI responsiveness and residency are workload concerns and describes anchored Canvas Panels: <https://dev.epicgames.com/documentation/en-us/unreal-engine/optimization-guidelines-for-umg-in-unreal-engine>
- WCAG 2.2 Focus Order requires a sequence that preserves meaning and operability, not merely unique numbers: <https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html>
- WCAG 2.2 On Focus requires focus alone not to change context: <https://www.w3.org/WAI/WCAG22/Understanding/on-focus>
- WCAG reflow guidance covers loss-free presentation and the interaction with text enlargement: <https://www.w3.org/WAI/WCAG21/Understanding/reflow>
- WCAG 2.2 also requires attention to keyboard access, visible/non-obscured focus, label in name, dragging alternatives, and minimum target sizes: <https://www.w3.org/TR/WCAG22/>

## Honest interim state

Until the catalog is recovered and the shared boundary is approved and adopted, Axiom may accurately claim bounded HUD layout and binding primitives plus a single-record draft preview. It must not claim a complete responsive HUD visual editor, locale-resolved layout validation, accessible focus-authoring coverage, durable UI/agent command parity, or standalone HUD authoring completion.
