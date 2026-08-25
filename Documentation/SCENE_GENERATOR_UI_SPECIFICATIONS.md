# Scene Generator UI specifications

Status: APPROVED AND PRODUCTION-INTEGRATED  
Version: 1.3.0  
Updated: 2026-08-07

Research: `Research/SCENE_GENERATOR_UI_RESEARCH.md`.

## Types

`IndoorGeneratorSettings` is frozen `{ seed: number, roomCount: number,
sceneName: string }` with seed uint32, room count `2..128`, and trimmed valid Unicode
name `1..256` code units.

`IndoorGeneratorResult` is frozen `{ roomCount: number, elapsedMilliseconds: number,
message: string }`; count `1..128`, elapsed finite `0..60000`, message valid Unicode
`1..512`.

`IndoorGeneratorUiCallbacks` has async `preview(settings)` and `save(settings)` methods
returning `IndoorGeneratorResult`.

## AX-APP-064 — `initializeIndoorGeneratorUi`

Signature: `(root: Document, callbacks: IndoorGeneratorUiCallbacks)
=> IndoorGeneratorUi`.

Requires native elements `#indoor-seed`, `#indoor-room-count`, `#indoor-scene-name`,
`#indoor-preview`, `#indoor-save`, and `#indoor-generator-status` with their specified
constructors. It binds input and click listeners, validates settings before callbacks,
disables both actions during work, and publishes `Generating preview…` or `Saving
blockout…` through the polite atomic status.

A successful Preview sets `previewReady=true`, enables Save, and reports exact callback
metrics. Any setting input invalidates the preview and disables Save. Save is rejected
until a matching preview succeeds. Callback rejection leaves settings editable, keeps
Save disabled for failed Preview, preserves preview readiness for failed Save, and
reports a bounded error message without throwing from the DOM event.

Output is an opaque frozen owner exposing `busy`, `previewReady`, and `closed`. Reentrant
operations do not invoke callbacks. The module never changes focus and performs no
generation, project, renderer, or timer work itself.

## AX-APP-065 — `destroyIndoorGeneratorUi`

Signature: `(ui: IndoorGeneratorUi) => void`.

Idempotently removes every listener, disables action buttons, and closes the facade.
Foreign owners reject. A callback already in flight may settle, but closed state prevents
DOM publication and cannot re-enable controls.

## AX-APP-070 — `invalidateIndoorGeneratorUiPreview`

Signature: `(ui: IndoorGeneratorUi, message: string) => void`.

On a live owner, validates a Unicode message of `1..512` code units,
sets `previewReady=false`, disables Save, and publishes the message without changing
inputs, focus, or Preview availability. Foreign, closed, malformed Unicode,
or out-of-range input rejects before mutation. Repeated invalidation is permitted.
This is the sole cross-layer invalidation used after successful non-generator scene
handoff; failed handoffs do not call it.

## Acceptance

- native labels/roles/source order and 320 px responsive layout;
- seed/count/name boundaries and Unicode corruption;
- external preview invalidation, repetition, in-flight/closed behavior, and Unicode;
- preview→save, input invalidation, callback failure, reentrancy, close-during-await;
- exact listener removal, foreign/idempotent lifecycle, no focus change;
- real Chromium keyboard and pointer operation with exact async callback capture;
- 681-test full gate and governance before foundation approval;
- production SceneEngine/workspace callbacks, 128-room rendering, static editor mode,
  context recovery, durable save, and deterministic standalone pass.
- AX-APP-070 exact ownership/UI invalidation, repeated/in-flight behavior, lifecycle,
  and terminal-surrogate rejection pass isolated hostile tests.
