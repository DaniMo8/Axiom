# World layer implementation specifications

Status: APPROVED FOR PRODUCTION INTEGRATION  
Updated: 2026-08-13

## First vertical slice

The initial World milestone replaces the test-panel presentation without replacing
the tested engine owners. It provides persistent Scene, World Settings, Terrain,
and Generators documents around the existing renderer, hierarchy, selection,
translation, camera, lighting, quality, weather, terrain, environment, and indoor
generation controls. Document switching is presentation-only: it must not recreate
the renderer, change project authority, clear selection, or reset editor history.

## Approved functions

### AX-APP-152 `initializeWorldWorkspace`

- Input: connected native `Document` containing one `#axiom-app`, one
  `#world-document-status`, and exactly four distinct connected
  `[data-world-document-target]` buttons in canonical order `scene`, `settings`,
  `terrain`, `generators`. Buttons must declare tab semantics.
- Output: frozen `WorldWorkspace` facade exposing current document and closed state.
- Behavior: validates the complete port set before listeners; installs click and
  roving arrow/Home/End keyboard navigation; publishes `scene` without focus.
- Ownership: owns only listeners and presentation state. It never owns engines,
  projects, editor sessions, terrain, generators, or controls.
- Errors: malformed, missing, duplicated, disconnected, aliased, or noncanonical
  ports reject before listener installation.
- Complexity: O(4) initialization; bounded allocation; browser DOM only.

### AX-APP-153 `selectWorldWorkspaceDocument`

- Input: authentic live workspace, document ID `scene | settings | terrain |
  generators`, optional boolean focus policy.
- Output: `void`.
- Behavior: atomically updates root `data-world-document`, exactly one selected tab,
  roving tabindex, and adjacent status. Optional focus targets the selected tab.
  Repeated selection is safe and does not touch child owners.
- Errors: closed/foreign owner, invalid document, or non-boolean focus rejects
  before publication.
- Complexity/allocation: O(4), no warm allocation.

### AX-APP-154 `destroyWorldWorkspace`

- Input: authentic workspace, live or already closed.
- Output: `void`.
- Behavior: idempotently removes every owned listener and releases DOM references;
  child systems remain untouched.
- Errors: foreign/unfrozen facade rejects before mutation.

## UI and compatibility requirements

- The hierarchy and filter live in the World navigator; the selection Inspector
  remains on the right; the renderer remains mounted and nonzero in the center.
- Scene shows selection/transform tools. World Settings shows camera, light,
  presentation quality, and weather. Terrain shows outdoor terrain and reactive
  environment. Generators shows indoor generation.
- Inactive documents use `hidden`-equivalent CSS presentation and contain no fake
  controls. Existing governed IDs occur exactly once.
- Keyboard order is domain rail → World document tabs → hierarchy → viewport →
  Inspector. The four tabs support arrows, Home, and End.

## Persistent authority Outliner and Inspector

### AX-APP-155 `initializeWorldSceneAuthorityUi`

- Input: connected `Document`; live approved `ComponentSchemaRegistry`; live
  `WorldSceneSession`; optional frozen initial selection of at most 512 unique
  stable entity UUIDs.
- Output: frozen `WorldSceneAuthorityUi` owning only the dedicated persistent
  Outliner, filter, selection summary, and status ports. It never owns or mutates
  the renderer canvas, GLB editor hierarchy, scene engine, or scene authority.
- Behavior: projects AX-WLD-019 windows of at most 128 rows, renders names through
  `textContent`, supports filter, expansion, single selection, and publishes
  AX-WLD-020 schema summaries including mixed/read-only state.
- Errors: validates all ports and inputs before listeners or DOM publication.
  Candidate render failures leave the prior published selection intact.
- Complexity: O(n) cold/query projection; DOM ownership is bounded to 128 rows and
  common selection fields. No per-frame work.

### AX-APP-156 `refreshWorldSceneAuthorityUi`

- Input: live owned UI and optional frozen replacement selection.
- Output: `void`; re-reads the current session revision and atomically republishes
  bounded Outliner and Inspector content. Missing selected IDs are discarded.
- Errors: foreign/closed UI or malformed selection throws before publication.

### AX-APP-157 `destroyWorldSceneAuthorityUi`

- Input: owned UI.
- Output: `void`; idempotently removes listeners and releases DOM/session/schema
  references. The renderer and legacy editor remain untouched.
- At 1024–1279 px navigator and Inspector narrow; below 800 px they become compact
  overlays while the viewport remains primary. Full authoring below 700 px is not
  claimed by this milestone.

## Tests

- Missing, duplicate, wrong-order, disconnected, and aliased ports reject before
  listeners.
- Click and every keyboard route publish exactly one selected document.
- One thousand route cycles preserve engine/editor/project identities and do not
  grow listener counts.
- Destroy is exact and idempotent; post-destroy controls do not mutate state.
- Existing editor, world, terrain, generator, renderer, governance, browser, and
  standalone gates remain green.
