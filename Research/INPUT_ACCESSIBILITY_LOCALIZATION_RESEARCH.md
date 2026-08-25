# input, accessibility, UI, and localization research

Status: RESEARCH — NO PRODUCTION FUNCTIONS APPROVED  
Updated: 2026-08-07

## Standards evidence

The Gamepad API is low-level, may reuse disconnected indices, exposes device-
dependent mappings/timestamps, and requires jitter thresholds for gestures. Axiom
therefore binds semantic actions to stable session device slots, snapshots every
fixed tick, and never persists a browser index as identity.
<https://www.w3.org/TR/gamepad/>

Pointer Lock raw `unadjustedMovement` is optional. Axiom requests it only from a user
gesture, falls back to accelerated movement, and keeps sensitivity/calibration
controls. <https://www.w3.org/TR/pointerlock-2/>

WCAG 2.2 requires keyboard operation, meaningful focus, reflow, contrast, pointer
alternatives, target sizing, motion control, names/roles/values, and captions among
other criteria. Editor and exported game UI target WCAG 2.2 AA where applicable and
record exceptions instead of assuming canvas content is accessible.
<https://www.w3.org/TR/WCAG22/>

## Semantic input pipeline

Physical adapters capture keyboard codes, pointer buttons/deltas/wheel, touch
contacts/gestures, and gamepad axes/buttons into preallocated device state. DOM
callbacks never mutate gameplay. At each fixed tick, a resolver applies active
context stack, bindings, chords, composites, dead zones, response curves, inversion,
sensitivity, and conflict policy to publish one immutable semantic snapshot.

Actions have durable IDs, value kind (`boolean`, `scalar`, `vec2`), contexts,
repeat/hold/tap policy, accessibility alternatives, and consumption rules. Contexts
are ordered (modal, text edit, editor tool, gameplay, global); only declared global
actions leak through. Focus loss, visibility loss, pointer-lock loss, disconnect,
and blur synthesize releases at the next tick to prevent stuck input.

Remapping is transactional, detects exact/chord/prefix conflicts, reserves an
accessible escape/cancel route, supports multiple bindings/action, and stores
portable descriptors rather than device indices. Dead zones support axial/radial
forms with calibrated centres. Gamepad vibration is optional presentation and never
required for feedback.

Bounded trace records tick snapshots and device-connect metadata, not raw privacy-
sensitive IDs. Playback bypasses physical adapters and must produce identical full-
state hashes across presentation cadences.

## UI/accessibility architecture

Authoritative editor/game menus use semantic HTML controls and DOM text wherever
practical. Canvas/world UI has a synchronized accessible DOM representation with
name, role, state, reading/focus order, and keyboard activation. No essential action
is drag-only; transform/terrain editors provide numeric and keyboard alternatives.

One focus manager owns modal trapping/restoration, roving navigation, viewport
entry/exit, and focus visibility. Minimum targets are 24 CSS px with larger 44 px
touch defaults. UI reflows at 320 CSS px, 200% zoom, DPR changes, safe areas, and
software keyboard resizing. Color never carries meaning alone. Settings include
contrast/theme, text/UI scale, font choice, reduced motion, camera shake, flashes,
hold/toggle alternatives, timing extensions, captions, audio categories, and visual
sound indicators.

## Localization

Source uses stable message IDs, never concatenated translated fragments. Messages
support named variables and plural/select branches through a self-written bounded
formatter backed by `Intl.PluralRules`, `Intl.NumberFormat`, and `Intl.DateTimeFormat`
when available, with deterministic project-defined fallbacks. Inputs are escaped by
construction; translated text cannot inject HTML.

Locale packs declare BCP 47 tag, fallback chain, direction, messages, font assets,
and version. Runtime supports RTL layout/mirroring without reversing world-space
semantics, locale-aware line breaking, font fallback, missing-glyph diagnostics,
pseudo-locales (expanded, accented, RTL), and layout overflow reports. Save/project
data stores IDs and canonical values, never localized display strings.

## Novel hypotheses

### H34-A — tick-bound semantic trace

Compared with raw event replay, semantic snapshots must be >=5x smaller for a
10-minute mixed-input trace, reproduce identical state hashes, and retain enough
metadata to diagnose binding/context decisions. Reject if remapping-era migrations
cannot be explicit.

### H34-B — adaptive gamepad calibration

Estimate centre/noise only during declared neutral windows and retain conservative
dead zones. Adopt if drift false actions fall >=90%, intended low-amplitude response
latency does not worsen >10%, and replay stores resolved values rather than hidden
calibration state.

### H34-C — accessible canvas mirror diffing

Update only changed semantic mirror nodes from generation stamps. Adopt if 10,000
world UI candidates cost <=0.5 ms with 1% changes, focus never disappears during
reorder, and screen-reader/manual corpus passes. Otherwise bound visible UI lower.

### H34-D — glyph-demand atlas with deterministic fallback

Build font-atlas pages from locale pack plus encountered glyphs under residency
caps. Adopt if memory falls >=50% versus whole-font rasterization, first-use stalls
stay <16 ms or preload hides them, and missing glyph never becomes silent tofu.

## Required experiments and budgets

All keyboard/pointer/touch/gamepad transitions; high-poll mouse; chords/remap;
blur/lock/disconnect; trace cadence; 320 px/200%/DPR/touch; keyboard-only and screen
reader; dragging alternatives; reduced motion/flashes; captions; Arabic/Hebrew RTL,
CJK, combining marks, emoji, long German, plural edge cases, pseudo-locales, missing
fonts, hostile translations. Safe input resolution <=0.25 ms/tick, zero warm typed-
array construction, trace <=8 MiB/10 min, UI update <=2 ms, and bounded atlas bytes.

No production API is approved.
