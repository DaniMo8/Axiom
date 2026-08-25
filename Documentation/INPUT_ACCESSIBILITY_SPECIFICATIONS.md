# semantic input, accessibility, and localization specifications

Status: LOCALLY COMPLETE — PHYSICAL DEVICE AND ASSISTIVE-TECHNOLOGY MATRICES PENDING  
Date: 2026-08-08

Research and experiment evidence are canonical in
`../Research/INPUT_ACCESSIBILITY_LOCALIZATION_RESEARCH.md` and
`../Research/INPUT_ACCESSIBILITY_EXPERIMENT_RESULTS.md`. Existing
AX-INP-001–004 remain the fixed-tick edge store. The resolver below is an adapter;
DOM events may capture physical state but never mutate authoritative gameplay.

## Semantic action resolver

- AX-INP-005 `createSemanticInputResolver(actions,bindings)` accepts a frozen dense
  action array `[1,256]` with unique lowercase 32-hex IDs and kind
  `boolean|scalar|vec2`, plus frozen dense bindings `[1,1024]`. Each binding maps one
  action/component to a portable physical key string `[1,64]`, finite scale `[-4,4]`
  excluding zero, and context rank `[0,31]`. Boolean actions accept component zero;
  scalar component zero; vec2 components zero/one. A physical/context pair may drive
  only one action component, while multiple physical alternatives may feed the same
  component and combine by clamped sum. Missing actions reject before allocation. It owns fixed
  f32 physical/action values, context bits, edge state, and no browser device IDs.
- AX-INP-006 `captureSemanticPhysical(owner,physical,value)` accepts a declared
  physical key and finite normalized value `[-1,1]`, canonicalizes magnitudes below
  `1e-6` to zero, and publishes only adapter state. Unknown physical keys return
  false without mutation. This is the only physical callback write path.
- AX-INP-007 `setSemanticContext(owner,contextRank,active)` accepts rank `[0,31]` and
  boolean state. Context zero is global and cannot be disabled. Repeated settings are
  quiet. Deactivation releases affected actions on the next tick resolution.
- AX-INP-008 `remapSemanticBinding(owner,bindingRank,physical,scale,contextRank)`
  validates a complete candidate and all exact conflicts before atomically replacing
  one portable descriptor. Physical-state values never migrate across remaps.
- AX-INP-009 `releaseAllSemanticPhysical(owner)` clears every physical value and
  increments release generation once. Blur, visibility loss, pointer-lock loss, and
  gamepad disconnect adapters call it; releases publish only at the next tick.
- AX-INP-010 `writeSemanticInputSnapshot(owner,tick,values,pressed,released)` accepts
  strictly increasing safe tick and exact caller Float32/Uint8 outputs of flattened
  action-component length `[1,512]`. It resolves only active contexts, highest rank
  first per component, applies scale and clamp `[-1,1]`, publishes boolean edges at
  threshold `0.5`, then advances previous state without allocation.
- AX-INP-011 `readSemanticInputSnapshot(owner)` returns a frozen cold action/binding/
  component count, tick, active-context mask, remap/release generations, and bytes.
- AX-INP-012 `destroySemanticInputResolver(owner)` authentic/idempotently releases all
  typed and descriptor ownership.

## Approval evidence

Tests cover every kind/component, clamping, zero scale rejection, exact conflict,
highest-context override and fallback, global context permanence, remap release,
blur/disconnect release edges, strictly increasing ticks, caller-output atomicity,
definition reorder equivalence, maximum actions/bindings, malformed/accessor/sparse
inputs, generation exhaustion policy, zero warm typed construction, and replay hash
identity across 30/60/144 Hz presentation schedules. Production import is forbidden
until those tests, governance, and keyboard/pointer/gamepad browser adapters pass.

## Bounded localization packs

- AX-LOC-001 `createLocalePack(locale,direction,messages)` accepts a canonicalizable
  BCP-47 tag `[2,64]`, direction `ltr|rtl`, and frozen dense `[1,4096]` messages with
  unique stable IDs `[1,64]`. A message is either Unicode text `[0,8192]` or a deeply
  frozen `{countKey,one,other}` plural record with bounded templates. Templates use
  named `{variable}` tokens only; malformed braces, lone surrogates, ASCII controls
  except tab/newline, accessors, sparse arrays, and prototype-bearing variable data
  reject before publication. The owner copies all strings and retains no caller array.
- AX-LOC-002 `formatLocalizedMessage(owner,id,variables)` accepts a declared message
  and frozen null-prototype or plain data record of at most 32 own named string,
  finite-number, or boolean values. Missing/extra variables reject. Numbers use
  native `Intl.NumberFormat(locale)` and plural selection uses
  `Intl.PluralRules(locale)` when available; deterministic decimal/`one === 1`
  fallbacks remain. It returns Unicode plain text capped at 16,384 units. No API
  returns markup or performs DOM insertion.
- AX-LOC-003 `pseudoLocalizeText(text,direction)` accepts validated Unicode plain text
  `[0,8192]`, preserves `{variable}` tokens, accents Latin letters, expands words by
  approximately 30%, encloses output in visible brackets, and optionally wraps RTL
  directional isolates. It is deterministic and capped at 16,384 units.
- AX-LOC-004 `readLocalePackSnapshot(owner)` returns frozen locale, direction, message
  count, template units, missing-format count, generation, and byte estimate.
- AX-LOC-005 `destroyLocalePack(owner)` authentic/idempotently releases copied
  messages and native formatter references.

## Accessibility preferences bridge

- AX-APP-131 `initializeAccessibilityUi(root,scale,contrast,reducedMotion,locale,status)`
  accepts a connected root plus distinct native range/checkbox/select/output
  controls. Scale is `[1,1.5]`; locale is `en|pseudo|pseudo-rtl`. It owns English and
  generated pseudo locale packs, installs input/change listeners, and applies only
  bounded presentation state: root `--axiom-ui-scale`, `axiom-high-contrast`, and
  `axiom-reduced-motion` classes plus document direction. Status uses plain localized
  text. Native `prefers-reduced-motion` initializes the checkbox but never changes
  gameplay. Every setting remains keyboard-operable and visibly labelled.
- AX-APP-132 `destroyAccessibilityUi(owner)` removes all listeners, restores ltr and
  presentation classes/property, destroys both locale packs, and authentic/
  idempotently closes ownership.

## Browser semantic-input bridge

- AX-APP-133 `initializeSemanticInputUi(remapInput,remapButton,status)` accepts three
  distinct connected native controls. It owns one six-component AX-INP resolver in
  canonical Move/Look/Jump/Interact layout; installs keydown/up capture for Space/WASD, blur and
  visibility/gamepad-disconnect release adapters, and a fixed 60 Hz diagnostic resolver timer. The timer samples gamepad zero button plus two axes,
  applies a conservative 0.12 radial-component dead zone, and never persists a browser gamepad index. DOM
  keyboard capture ignores input/select/textarea targets so text editing never leaks into gameplay. Callbacks call only AX-INP-006/008/009. The timer calls AX-INP-010 into fixed
  outputs, appends up to ten minutes into one 0.62 MiB semantic-only trace, and changes accessible status only when resolved state changes. Jump
  remapping accepts one printable KeyboardEvent `code` `[1,32]`, always retains the
  visible remap control, and contains conflicts/errors in status.
- AX-APP-220 `createSemanticPlayControllerFactory(ui)` lends that same resolver to
  exactly one Play generation, suspends diagnostic sampling during the lease, and
  supplies its sole monotonic tick sequence to AX-PLY. Every generation owns a fresh
  character controller; Stop destroys both runtime owners, releases physical state,
  and resumes diagnostics without adding browser listeners.
- AX-APP-134 `destroySemanticInputUi(owner)` removes window/document/control
  listeners, cancels its timer, destroys resolver/output ownership, and authentic/
  idempotently closes the bridge. It publishes one final synthetic release before
  teardown and retains no browser device identity.

## Bounded semantic replay trace

- AX-INP-013 `createSemanticInputTrace(componentCount,capacity)` accepts component
  count `[1,512]` and tick capacity `[1,36000]`. It owns fixed signed-16 semantic
  values plus tick/context/remap metadata only when modeled bytes are <=8 MiB.
- AX-INP-014 `appendSemanticInputTrace(owner,tick,values,contextMask,remapGeneration)`
  accepts strictly increasing uint32 ticks, exact finite Float32 normalized values,
  uint32 context mask with global bit set, and uint32 remap generation. It quantizes
  each value by round-to-nearest `32767` and appends atomically; full traces reject.
- AX-INP-015 `writeSemanticInputTraceRecord(owner,rank,values,metadata)` writes one
  record into exact caller Float32 values and Uint32 metadata length three
  `(tick,contextMask,remapGeneration)` without allocation.
- AX-INP-016 `hashSemanticInputTrace(owner)` returns a deterministic uint32 FNV-1a
  over published logical records, independent of unused capacity.
- AX-INP-017 `readSemanticInputTraceSnapshot(owner)` returns frozen component/count/
  capacity/first/last tick, byte length, and hash diagnostics.
- AX-INP-018 `destroySemanticInputTrace(owner)` authentic/idempotently releases every
  typed column. Trace data contains no raw events, browser indices, or device names.
