# editor shell and Play isolation specifications

Status: COMPLETE — EDITOR AUTHORING, SELECTION, GIZMOS AND PLAY ISOLATION PRODUCTION-INTEGRATED  
Version: 0.1.0  
Date: 2026-08-07

These contracts consume `Research/EDITOR_GAME_ENGINE_ARCHITECTURE_RESEARCH.md`.
AX-EDT-001 through AX-EDT-009 are approved as tested non-production foundations
after focused hostile tests, 100,000-node measurement, typecheck, and the full
277-test regression suite. Production imports remain forbidden until the UI and
Play lifecycle integration contracts and browser gates pass.

## Shared limits and invariants

- Hierarchy nodes: `[1,100000]`; parent is `-1` or an earlier node index. This
  parent-first order makes cycle detection and visible projection deterministic.
- Labels: valid Unicode, `[1,256]` UTF-16 code units each; cumulative labels
  `<=8,388,608` code units.
- Selection and focus are distinct indices or `-1`. Single selection follows focus
  only when AX-EDT-005 receives an activating command.
- Projection outputs are caller-owned fixed typed arrays. Rebuild is failure-atomic
  and allocation-free after hierarchy creation.
- Play component values are finite Float32 values. Page size is a power of two
  `[16,4096]` values and source length is `[1,12,000,000]`.
- Every owner is branded by a private WeakMap and rejects foreign facades. The
  immutable hierarchy is garbage-collected as one owner; the mutable Play fork has
  explicit exactly-once destruction.

## Phase A — hierarchy state and semantic projection

### AX-EDT-001 — `createEditorHierarchy`

- Input: read-only `Int32Array parents` and read-only string labels of equal length
  `[1,100000]`. A parent is `-1` or `[0,index-1]`.
- Output: frozen `EditorHierarchy` facade owning copied parents, child ranges,
  expanded bits (roots expanded, other parents collapsed), selection/focus `-1`,
  filter text, and reusable traversal/filter workspaces.
- Errors: `TypeError`/`RangeError` before publication for invalid topology, Unicode,
  size, or cumulative text.
- Complexity/allocation: `O(n + label units)` time and owned `O(n + label units)`
  memory; no input aliases retained.
- Tests: roots/deep/broad trees, maximum depth, Unicode, malformed parents,
  invalid surrogate pairs, copies, and foreign ownership.

### AX-EDT-002 — `setEditorHierarchyExpanded`

- Input: owned hierarchy, node index `[0,n-1]`, boolean expanded.
- Output: `boolean`, true only if a parent node changed state. Leaves have no
  expandable state and return false.
- Mutation: one owned bit and projection generation at most; no allocation.
- Errors: invalid/foreign/closed owner or index rejects before mutation.
- Complexity: `O(1)`.

### AX-EDT-003 — `projectEditorHierarchy`

- Input: owned hierarchy; Unicode filter `[0,256]` code units; caller-owned
  `Uint32Array indices`, `Uint16Array levels`, `Uint32Array positions`, and
  `Uint32Array setSizes`, each length at least node count.
- Output: visible count `[0,n]`. Empty filter emits expanded preorder. Nonempty
  case-insensitive filter emits matching nodes plus every ancestor, irrespective of
  expansion, with explicit one-based ARIA level/position/set-size metadata.
- Mutation: output prefix and owned cached filter/generation only after complete
  validation. Output suffix is unspecified. No typed-array or linear workspace
  allocation; normalization may allocate one bounded lowercase filter string.
- Errors: invalid Unicode/filter/output rejects without owner or output mutation.
- Complexity: `O(n + label units)` time, `O(1)` additional memory.
- Tests: expansion, filtering/ancestors, empty results, sibling metadata, output
  capacity, atomic rejection, 100,000-node P95 `<=50 ms` reference gate.

### AX-EDT-004 — `selectEditorHierarchyNode`

- Input: owned hierarchy and node index `[-1,n-1]`.
- Output: selected index. Focus moves to the same node for nonnegative selection;
  `-1` clears selection without discarding the last valid focus.
- Mutation: selection/focus generation only when changed; no allocation.
- Errors: invalid owner/index rejects before mutation.
- Complexity: `O(1)`.

### AX-EDT-005 — `moveEditorHierarchyFocus`

- Input: owned hierarchy; a current projection from AX-EDT-003; command
  `previous | next | first | last | parent | child | activate`.
- Output: focused node index or `-1` for an empty projection. Previous/next clamp;
  parent targets a visible parent; child targets the first visible direct child;
  activate selects focused node.
- Mutation: focus, and selection for activate only; no allocation.
- Errors: invalid projection metadata, command, or owner rejects atomically.
- Complexity: `O(visibleCount)` worst case, `O(1)` memory.
- Tests: W3C arrow/Home/End model, empty/filter projections, focus restoration,
  focus-selection distinction, malformed projection.

## Phase B — isolated page-granular Play storage

### AX-EDT-006 — `createPlayComponentFork`

- Input: read-only finite `Float32Array source`; page size power of two
  `[16,4096]` values.
- Output: frozen `PlayComponentFork` facade retaining the immutable source alias,
  an empty owned page table, exact touched-page byte count, and closed state.
- Mutation: source must remain immutable for the fork lifetime; this is a caller
  precondition checked by deterministic source hash in test/debug construction.
- Complexity/allocation: `O(n)` validation and hash, `O(page count)` empty table;
  source bytes are shared, not copied.
- Errors: invalid size/value/page size before publication.

### AX-EDT-007 — `readPlayComponentValue`

- Input: owned fork and index `[0,length-1]`.
- Output: finite Float32 value from an owned page when touched, otherwise source.
- Mutation/allocation: none. Complexity `O(1)`.
- Errors: foreign/closed fork or invalid index. Source immutability is a documented
  caller precondition and is exercised by tests rather than rescanned per read.

### AX-EDT-008 — `writePlayComponentValue`

- Input: owned fork, index `[0,length-1]`, finite number rounded to Float32.
- Output: rounded stored value.
- Mutation: first write to a page copies only that source page; later writes mutate
  it in place. Exact touched bytes/page count update once. Failed writes are atomic.
- Complexity/allocation: `O(pageSize)` and one typed array on first page write;
  `O(1)` and zero allocation afterward.
- Errors: foreign/closed fork or invalid index/value.

### AX-EDT-009 — `destroyPlayComponentFork`

- Input: owned fork.
- Output: `void`; idempotently drops all page references and source ownership.
- Errors: foreign facade rejects; repeated destroy is a no-op.
- Tests: untouched reads, boundary pages, Float32 rounding, NaN/infinity rejection,
  exact bytes, source sharing, page independence, close/foreign behavior, state-hash
  equivalence with deep clone, sparse/dense mutation.

## Phase A/B approval gate

Focused hostile and metamorphic tests, experiment typecheck, the full regression
suite, and governance must pass before these functions may become tested
foundations. Production imports remain forbidden until the accessible hierarchy UI
and isolated Play lifecycle are separately specified and browser-certified.

## Phase C — editor document session and isolated mode lifecycle

### AX-EDT-010 — `createEditorDocumentSession`

- Input: approved hierarchy inputs; read-only finite Float32 authoring component
  column length `[1,12,000,000]`; Play page size power of two `[16,4096]`.
- Output: frozen `EditorDocumentSession` facade owning AX-EDT-001 hierarchy, an
  independent copy of authoring values, mode `edit`, no Play fork, generation zero,
  and closed false.
- Mutation/allocation: copies authoring values exactly once. Inputs never alias.
- Errors: validates all inputs before publishing; partial hierarchy ownership is
  released to garbage collection if component validation fails.

### AX-EDT-011 — `startEditorPlayMode`

- Input: live session.
- Output: mode `play`. From edit, creates AX-EDT-006 over the immutable authoring
  column. From paused, resumes the existing fork. From play, it is idempotent.
- Mutation: increments generation only when mode changes. Starting a new fork is
  failure-atomic.

### AX-EDT-012 — `setEditorPlayModePaused`

- Input: live session in play/paused and boolean paused.
- Output: resulting `play | paused` mode. Edit mode rejects.
- Mutation/allocation: mode/generation only on change; no allocation.

### AX-EDT-013 — `stopEditorPlayMode`

- Input: live session.
- Output: mode `edit`. Destroys the Play fork and discards every runtime write;
  authoring values remain byte-identical. Edit is idempotent.
- Mutation/allocation: mode/generation; no allocation.

### AX-EDT-014 — `readEditorDocumentValue`

- Input: live session and index `[0,componentLength-1]`.
- Output: authoring value in edit or AX-EDT-007 runtime value in play/paused.
- Mutation/allocation: none; `O(1)`.

### AX-EDT-015 — `writeEditorPlayValue`

- Input: live session in play/paused, valid index, finite number.
- Output: AX-EDT-008 rounded stored value.
- Mutation: runtime fork only. Edit mode rejects without authoring mutation.

### AX-EDT-016 — `destroyEditorDocumentSession`

- Input: owned session.
- Output: `void`; idempotently destroys any Play fork, releases the authoring
  column, and closes the session. Foreign owners reject.
- Tests: copy isolation, edit/play/pause/stop transitions, idempotence, exact
  rollback, sparse page ledger, invalid-mode atomicity, close/foreign ownership.

Phase C is APPROVED as a tested non-production foundation after focused transition,
rollback, hostile ownership, strict type, and full 280-test regression gates.
Production integration remains forbidden pending the accessible UI contract.

## Phase D — accessible editor shell integration

### AX-APP-025 — `initializeEditorShell`

- Input: document root containing exact controls `editor-play`, `editor-pause`,
  `editor-stop`, `hierarchy-filter`, `scene-hierarchy`, `inspector-name`,
  `inspector-parent`, `inspector-mesh`, `inspector-skin`, `inspector-translation`,
  and `editor-status`; decoded scene with `[1,4096]` valid acyclic nodes in source
  order; frozen
  `EditorShellCallbacks` with synchronous `modeChanged(mode)` and
  `selectionChanged(nodeIndex)` notifications.
- Output: frozen `EditorShell` owner containing AX-EDT-010 session, current decoded
  scene, visible count, mode, selected node, and closed state.
- The shell builds a deterministic parent-first projection without changing source
  indices. Hierarchy labels are deterministic `Node N`, plus `Camera`, `Skin`, or `Mesh`
  traits where present; a later asset-catalog milestone may preserve source names.
- The tree follows the W3C single-select pattern: one roving tab stop; Up/Down,
  Home/End, Left collapse/parent, Right expand/child, Enter/Space activate; click
  selects. Filter exposes matching nodes and ancestors. Every row publishes
  `aria-level`, `aria-posinset`, `aria-setsize`, `aria-selected`, and parent
  `aria-expanded`. Focus and selection have distinct styling.
- Inspector is read-only in M21 because authoring mutation must wait for the command
  system; it publishes exact node topology and finite translation values.
- Play/Pause/Stop call AX-EDT-011–013, update pressed/disabled states and status,
  then synchronously notify the callback. If a callback throws, mode rolls back to
  edit, reports the error, and no exception escapes the event listener.
- Allocation: one session and fixed projection arrays per scene; DOM rows rebuild
  only on projection changes, never per animation frame.
- Errors: missing/incorrect controls, malformed scene, callback owner, or foreign
  document rejects before listeners are installed.

### AX-APP-026 — `replaceEditorShellScene`

- Input: live shell and valid decoded scene `[1,4096]` nodes.
- Output: new current scene/session in edit mode with cleared filter/selection and
  rebuilt tree/inspector. Creates and validates the replacement fully before
  destroying the prior session; failure preserves the prior shell.
- Mutation/allocation: one replacement session/projection/DOM rebuild; not a frame
  operation. Emits `modeChanged("edit")` after publication.

### AX-APP-027 — `destroyEditorShell`

- Input: owned shell.
- Output: `void`; idempotently removes all listeners, destroys its session, clears
  generated tree rows, and makes later callbacks inert. Foreign owners reject.

Phase D tests require static semantics, real keyboard/click/filter/selection,
inspector accuracy, play/pause/stop rollback, scene replacement, callback failure,
teardown, 320 px reflow, focus visibility, and integrated Chrome certification.
AX-APP-025 through AX-APP-027 are APPROVED for production integration after strict
type gates, static semantic/reflow checks, and real Chrome source-order hierarchy,
filter, keyboard selection, inspector, Play/Pause/Stop, and teardown verification.
Integrated production and standalone-over-HTTP browser certification passed on
2026-08-07: desktop, 320×568, DPR 2, and clamped viewports; complete accessibility
names and roving focus; source-order hierarchy/inspector; Play/Pause/Stop agreement;
zero console errors; zero warm typed-array allocations; and unchanged rendering,
import, context-recovery, project-reload, and performance gates. The deterministic
standalone is 8,733,125 bytes, SHA-256
`ed5a21618c50bb1ce7b98a3c0847f7c49915e651a83273d922e3f5d3a727a605`, with 67
self-authored modules.

### AX-TOOL-CDP-005 Milestone 21 amendment

- Accessibility evidence additionally requires `Scene editor`, `Play mode`,
  `Play`, `Pause`, `Stop`, `Scene hierarchy`, and `Inspector`.
- Keyboard order begins Play, hierarchy filter, the hierarchy's single roving tree
  item, then project and animation controls. The tree item must expose its role and
  visible focus; its source-index-derived ID is intentionally not hard-coded.
- Full scope activates Play, Pause, and Stop and requires shell/renderer mode
  agreement (`play`/running animation, `paused`/paused animation, then `edit` with
  runtime changes discarded). Existing project, rendering, import, context,
  allocation, viewport, and performance gates remain.
- Timed animation transition/context checks explicitly enter Play after asset
  replacement because replacement intentionally publishes a paused Edit session.

## Phase E — transactional transform authoring

The research-selected preview transaction is implemented before numeric inspector
or gizmo wiring so pointer frequency can never inflate undo history. This phase is
single-node; deterministic multi-selection belongs to the typed scene-authoring
milestone where stable authored entity IDs exist.

### AX-EDT-017 — `createEditorTransformHistory`

- Input: finite `Float32Array translations` with length divisible by three and
  node count `[1,100000]`; command capacity integer `[1,4096]`.
- Output: frozen branded `EditorTransformHistory` owning an independent translation
  copy, fixed circular node/before/after command arrays, no active transaction,
  applied/available counts zero, generation zero, and closed false.
- Complexity/allocation: `O(nodes + capacity)` time/memory once; no input alias.
- Errors: invalid shape/range/nonfinite input before publication.

### AX-EDT-018 — `beginEditorTransform`

- Input: live history and node `[0,nodeCount-1]`.
- Output: `void`; captures the exact Float32 pre-edit translation.
- Errors: an active transaction or invalid node rejects without mutation.
- Allocation/complexity: none, `O(1)`.

### AX-EDT-019 — `previewEditorTranslation`

- Input: active history; finite x/y/z `[-1e9,1e9]`; snap step `0` or finite
  `[1e-6,1e6]` world units.
- Output: caller-owned `Float32Array out` length at least three containing the exact
  published Float32 translation. Nonzero snapping uses `round(value/step)*step` and
  canonicalizes negative zero.
- Mutation: current translation and generation only when changed. No allocation.
- Errors: invalid/inactive inputs reject atomically.

### AX-EDT-020 — `commitEditorTransform`

- Input: active history.
- Output: boolean; false for an exact no-op, otherwise one undo command.
- Mutation: truncates redo branch, appends one command, and evicts the oldest when
  full. Clears transaction. No allocation.

### AX-EDT-021 — `cancelEditorTransform`

- Input: active history.
- Output: `void`; restores exact captured values and clears transaction. Generation
  changes only when a preview had changed values. No history entry/allocation.

### AX-EDT-022 — `undoEditorTransform`

- Input: live history with no active transaction.
- Output: changed node index or `-1` when nothing is applied. Restores exact before
  values and moves the cursor once. No allocation.

### AX-EDT-023 — `redoEditorTransform`

- Input: live history with no active transaction.
- Output: changed node index or `-1` when no redo exists. Restores exact after
  values and moves the cursor once. No allocation.

### AX-EDT-024 — `readEditorTranslation`

- Input: live history, valid node, caller-owned `Float32Array out` length at least
  three.
- Output: same `out` containing x/y/z. No mutation/allocation, `O(1)`.

### AX-EDT-025 — `destroyEditorTransformHistory`

- Input: owned history.
- Output: `void`; idempotently releases command/translation arrays and closes.
  Foreign owners reject.
- Tests: copy isolation, Float32/snap boundaries, negative zero, no-op, cancel,
  branch truncation, ring eviction, exact undo/redo, active-state rejection,
  close/foreign ownership, and 10,000-preview zero typed-array allocation.

Phase E is APPROVED as a tested non-production foundation after snap/Float32,
cancel/no-op, branch/ring, ownership, 10,000-preview allocation, strict type, and
full 284-test regression gates. Inspector/gizmo integration remains forbidden.

## Phase F — editable inspector and renderer publication

AX-APP-025 advances compatibly to version 0.2.0. It additionally requires labelled
number inputs `inspector-x`, `inspector-y`, `inspector-z`, `transform-snap`, and
buttons `transform-undo`, `transform-redo`. `EditorShellCallbacks` adds required
failure-atomic `translationChanged(sourceNode, x, y, z)`. The shell owns an
AX-EDT-017 history in hierarchy order initialized from decoded node translations.
Changing a number commits one transaction; invalid/incomplete text never mutates.
Undo/redo buttons and `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` route only when focus is not
another text field. Inspector controls are disabled without selection or in Play.

### AX-APP-028 — `setEditorShellTranslation`

- Input: live shell in edit mode with a selection; finite x/y/z and snap step under
  AX-EDT-019 ranges.
- Output: boolean command-created state. Begins, previews, and commits exactly one
  transform transaction, updates inputs/summary/buttons, then calls
  `translationChanged` with the original decoded node index and exact Float32 values.
- Failure: validation or callback failure restores the prior history value and UI;
  callbacks must be externally failure-atomic. No partial command remains.

### AX-APP-029 — `undoEditorShellTransform`

- Input: live shell in edit mode.
- Output: original decoded node index changed or `-1`. Publishes the restored exact
  value through `translationChanged`; callback failure redoes the command.
- Mutation/allocation: history cursor/UI only; fixed reusable read workspace.

### AX-APP-030 — `redoEditorShellTransform`

- Input/output mirror AX-APP-029 for the after value; callback failure undoes again.

### AX-APP-031 — `readEditorShellTranslation`

- Input: live shell, original decoded node index `[0,nodeCount-1]`, caller-owned
  `Float32Array out` length at least three.
- Output: exact current authoring translation in `out`; source-to-hierarchy lookup
  is fixed `Int32Array`, so `O(1)` and allocation-free.

### AX-APP-032 — `setSceneNodeTranslation`

- Input: live `SceneEngine`, node `[0,asset.nodes.length-1]`, finite x/y/z
  `[-1e9,1e9]` already rounded by authoring.
- Output: `void`. Writes only translation cells 12–14 in the mutable scene-graph
  local matrix, increments pose generation once when changed, and leaves immutable
  imported asset TRS/matrix ownership untouched.
- Errors: invalid/destroyed/context-lost owner, node, or values reject atomically.
- Allocation/complexity: none, `O(1)`; next preparation publishes world/palette/
  bounds/visibility changes through existing dirty-generation paths.

Phase F is APPROVED and production-integrated after invalid/callback rollback,
source/order mapping, button/shortcut semantics, renderer dirty generation,
immutable asset/context/destroy tests, real Chrome numeric edit/undo/redo agreement,
responsive accessibility, and unchanged warm allocation/render/import gates.

### AX-TOOL-CDP-005 Phase F amendment

- Accessibility additionally requires X, Y, Z, Snap, Undo, and Redo controls.
- Keyboard order includes enabled Snap after the hierarchy; disabled transform
  fields and history buttons are correctly omitted before selection.
- Full scope selects the first source-mapped node, changes X by exactly one world
  unit, and requires matching authoring/renderer Float32 state; Undo restores the
  exact prior value and Redo restores the edit.

## Phase G — deterministic viewport selection

### AX-INT-001 — `pickWorldSphereNode`

- Input: finite unit ray origin/direction `Float32Array(3+)`; world centers
  `Float32Array(instanceCount*3+)`; finite radii `Float32Array(instanceCount+)`
  in `[0,1e9]`; source-node mapping `Uint32Array(instanceCount+)`; integer
  `instanceCount [0,1000000]`; caller-owned `Float64Array out(2+)`.
- Output: source node or `-1`. Writes nearest distance and winning instance to
  `out`, using `Infinity/-1` on miss. Equal distances choose smaller source node,
  then smaller instance. Empty input is valid.
- Ownership/performance: read-only inputs, no allocation, `O(instanceCount)` time,
  `O(1)` space. Rejects aliasing output with Float32 inputs and malformed/nonfinite
  data before publication.

### AX-APP-033 — `pickSceneNode`

- Input: live prepared `SceneEngine`; finite normalized-device x/y in `[-1,1]`;
  caller-owned ray origin/direction `Float32Array(3+)` and result
  `Float64Array(2+)`.
- Output: original decoded source node or `-1`. Uses AX-RAY camera construction,
  current drawing-buffer aspect and prepared camera/world spheres, then
  AX-INT-001. No visibility-order dependency or allocation.
- Errors: destroyed/context-lost/unprepared engine, zero drawing-buffer extent,
  invalid coordinates/workspaces, or stale preparation reject before outputs.

### AX-APP-034 — `selectEditorShellSourceNode`

- Input: live shell in edit mode and original decoded source node
  `[0,nodeCount-1]`.
- Output: `void`. Clears filter, expands every hierarchy ancestor, selects and
  focuses the mapped node, refreshes tree/inspector/transform controls, focuses
  the tree row, and synchronously emits `selectionChanged(sourceNode)`.
- Failure: callback failure restores prior selection/focus/filter/expansion and
  rendered controls. No scene or transform mutation.

### AX-APP-035 — `bindViewportSelection`

- Input: live canvas, live editor shell, live-engine provider, CSS movement
  threshold `[0,32]` (default caller value `4`).
- Output: frozen idempotently destroyable binding owner. Tracks one primary
  left-pointer gesture. On release with the same pointer, no cancellation, and
  squared CSS displacement within threshold, converts client coordinates through
  the canvas content rectangle to NDC, calls AX-APP-033, and selects a hit through
  AX-APP-034. Miss preserves selection.
- Compatibility: observes existing camera listeners without stopping propagation;
  pointer capture is not duplicated. Handles pointer cancel/lost capture, zero
  rectangles, touch/pen/mouse, and teardown. Fixed workspaces are allocated once;
  pointer move/up paths allocate nothing intentionally.

### AX-APP-036 — `destroyViewportSelection`

- Input: owned viewport-selection binding.
- Output: `void`; idempotently removes all five pointer listeners, clears active
  gesture identity, and closes the facade. Foreign owners reject.

Phase G requires isolated nearest/tie/miss/inside/tangent/malformed tests,
multi-primitive source-node tests, click-vs-drag/cancel/wrong-pointer/teardown
tests, callback rollback, viewport clamp/DPR tests, and unchanged warm-frame
allocation and camera-navigation browser gates before approval.

AX-INT-001 and AX-APP-033 through AX-APP-036 are APPROVED and production-integrated.
The 2026-08-07 gate passed 290 core tests plus real Chrome source-node selection,
camera orbit, middle-button pan, zoom, 320 px, DPR 2, drawing-buffer clamp,
context recovery, zero console errors, and zero warm typed-array allocations.

## Phase H — transform-gizmo numerical foundation

### AX-GIZ-001 — `writeRayAxisClosestParameters`

- Input: finite ray origin/direction and axis origin/direction as
  `Float32Array(3+)`; both directions unit length within `1e-4`; caller-owned
  `Float64Array out(2+)` distinct from every input; parallel tolerance finite in
  `[1e-8,0.25]`.
- Output: boolean. For a non-parallel infinite axis and forward ray, writes the
  closest ray parameter then axis parameter and returns true. If the unconstrained
  ray parameter is behind the origin it clamps ray parameter to zero and projects
  the ray origin onto the axis. If `1-dot² <= tolerance`, writes no output and
  returns false so the caller can retain the last valid drag value or use a
  separately specified fallback plane.
- Ownership/performance: validation completes before output mutation; no
  allocation; `O(1)` time/space. Axis parameters may be negative.

### AX-GIZ-002 — `constantScreenWorldSize`

- Input: positive finite view depth `[0.001,1e9]` world units, vertical FOV
  `(0,PI)`, integer CSS viewport height `[1,32768]`, and desired CSS pixels
  `[1,1024]`.
- Output: finite positive world length equal to
  `2*depth*tan(fov/2)*pixels/viewportHeight`, rejecting overflow.
- Purpose: make visual/hit-test gizmo scale independent of device-pixel ratio and
  camera distance while leaving exact authored values in world units.
- Allocation/complexity: none, `O(1)`.

Phase H approval requires perpendicular/skew/behind/negative-axis/near-parallel,
normalization, alias, nonfinite, limit, monotonic scale, and zero-allocation tests.
Production wiring remains forbidden until both functions are approved.

AX-GIZ-001 and AX-GIZ-002 are APPROVED as isolated tested foundations after all
Phase H numerical and failure-atomic gates passed. They are not production
reachable until the visual/hit-test owner and transactional drag lifecycle are
specified and independently verified.

## Phase I — authored camera and world light state

### AX-APP-037 — `setSceneCameraProjection`

- Input: live `SceneEngine`; vertical FOV degrees finite `[10,150]`; near plane
  finite `[0.001,1000]`; far plane finite `(near,1e7]` with ratio
  `far/near <= 1e7`.
- Output: `void`. Publishes Float64 engine state and advances camera generation
  exactly once when any value changes; an exact no-op does not dirty preparation.
- Errors: destroyed/context-lost owner or invalid/catastrophic depth range rejects
  atomically. Next preparation uses the authored values for projection, frustum,
  visibility, panning scale, and camera rays.
- Allocation/complexity: none, `O(1)`.

### AX-APP-038 — `setSceneOrbitCamera`

- Input: live engine; yaw finite `[-1e12,1e12]` radians; pitch finite
  `[-1.45,1.45]`; distance finite `[0.05,1e7]`; target x/y/z finite
  `[-1e9,1e9]`.
- Output: `void`. Canonicalizes negative zero, publishes all values atomically,
  and advances camera generation once only when changed.
- Allocation/complexity: none, `O(1)`; imported assets remain immutable.

### AX-APP-039 — `setSceneLightDirection`

- Input: live engine and finite x/y/z each `[-1e9,1e9]`, with vector magnitude
  squared in `[1e-12,1e18]`.
- Output: `void`. Normalizes into engine-owned `Float32Array(3)`, canonicalizes
  negative zero, and changes no camera/pose generation. Exact Float32 no-op is
  inert; submission reads the owned direction every frame.
- Errors/ownership: invalid/unavailable state rejects before mutation; no alias
  or allocation; `O(1)`.

Phase I requires projection coefficient/frustum changes, exact no-op generations,
depth-ratio boundaries, orbit target publication, normalization/negative-zero,
uniform submission, immutable asset, context/destroy, and browser numeric-control
tests before production approval.

### AX-APP-040 — `initializeWorldAuthoringUi`

- Input: document root and synchronous live-engine provider. Requires labelled
  number inputs `camera-fov`, `camera-near`, `camera-far`, `camera-yaw`,
  `camera-pitch`, `camera-distance`, `camera-target-x/y/z`, and
  `light-direction-x/y/z`, plus `world-authoring-status`.
- Output: frozen owned `WorldAuthoringUi` with closed state. Allocates fixed input
  groups and installs one change listener per group input. Initial values are
  copied from the engine; FOV is displayed in degrees.
- Behavior: a projection-group change atomically calls AX-APP-037; an orbit-group
  change calls AX-APP-038; a light-group change calls AX-APP-039 then refreshes
  normalized Float32 values. Incomplete/nonfinite values do not call the engine.
  Errors are contained in the polite status without partial cross-group mutation.
- Compatibility/accessibility: native number inputs remain keyboard, touch, and
  single-pointer operable; no drag is required; layout must reflow at 320 CSS px.

### AX-APP-041 — `destroyWorldAuthoringUi`

- Input: owned UI facade.
- Output: `void`; idempotently removes every installed listener and closes.
  Foreign owners reject; post-close events are inert.

AX-APP-040/041 require missing-control, finite/incomplete, group routing,
normalized-light refresh, replacement-engine provider, teardown, keyboard order,
320 px, browser render/projection/light publication, and console-error gates.

AX-APP-037 through AX-APP-041 are APPROVED and production-integrated. Chrome
certification passed authored projection, orbit distance, normalized sun
direction, labelled disclosure controls, keyboard order, 320 px, DPR 2, clamp,
render/import/context/project regressions, and zero warm typed-array allocations.

## Phase J — visual transaction-backed translation gizmo

### AX-APP-042 — `beginEditorShellTransformPreview`

- Input: live shell in edit mode with a current selection.
- Output: selected source node. Begins exactly one AX-EDT-018 transaction and
  rejects nested previews without UI/renderer mutation.

### AX-APP-043 — `previewEditorShellTranslation`

- Input: live shell with active preview; finite x/y/z and snap under AX-EDT-019.
- Output: exact caller-owned-independent Float32 state is published to controls,
  summary, and renderer callback without adding history. Callback failure cancels
  and republishes the prior value before rethrowing.
- Allocation: no typed-array construction; reuses shell workspace.

### AX-APP-044 — `commitEditorShellTransformPreview`

- Input: live shell with active preview.
- Output: boolean; commits one command or false for no-op, synchronizes history
  controls, and performs no second renderer callback.

### AX-APP-045 — `cancelEditorShellTransformPreview`

- Input: live shell with active preview.
- Output: `void`; restores exact prior translation, publishes it to renderer and
  controls, and creates no history entry. Renderer callback failure leaves the
  authoring transaction cancelled and reports the error.

### AX-GIZ-003 — `writeWorldPointViewport`

- Input: caller `Float64Array out(3+)`; finite column-major view-projection
  `Float32Array(16+)`; finite world x/y/z `[-1e9,1e9]`; CSS width/height integers
  `[1,32768]`.
- Output: boolean. For finite clip `w > 1e-8`, writes CSS x/y and NDC z and returns
  true. Behind/degenerate points return false without output mutation.
- Allocation/complexity: none, `O(1)`; output may not share input buffer.

### AX-APP-046 — `initializeViewportTransformGizmo`

- Input: document, canvas, live editor shell, live-engine provider; required
  `viewport-transform-gizmo` containing three buttons with `data-axis=0/1/2`.
- Output: frozen gizmo owner. One RAF positions the three-axis overlay at the
  selected node world origin and derives constant-screen-size projected axes.
  It is hidden without edit selection or when clipped.
- Drag: primary pointer down begins AX-APP-042, captures pointer, and records
  fixed start translation/position/axis scale. Pointer moves project displacement
  onto the selected screen axis and call AX-APP-043. Up commits once; cancel or
  lost capture calls AX-APP-045. Camera orbit is suppressed only for a captured
  gizmo pointer. Buttons are at least 24 CSS px and expose X/Y/Z accessible names;
  inspector values remain the single-pointer non-drag alternative.
- Ownership/performance: fixed typed workspaces only at creation, no intentional
  move/frame typed-array allocation, one style publication per changed projection.

### AX-APP-047 — `destroyViewportTransformGizmo`

- Input: owned gizmo.
- Output: `void`; idempotently cancels active preview, cancels RAF, removes all
  listeners, hides overlay, and closes. Foreign owners reject.

Phase J requires transaction coalescing/no-op/cancel/callback rollback, projection
edges, drag/wrong-pointer/lost-capture/teardown, camera non-interference, undo/redo,
24 px targets, keyboard/native-input alternative, responsive/DPR/clamp, context,
allocation, and real-browser renderer agreement before approval.

AX-APP-042 through AX-APP-047 and AX-GIZ-003 are APPROVED and production-integrated.
Chrome verified projected handles, a real captured X-axis drag, exact one-command
Undo/Redo, renderer/inspector agreement, camera isolation, responsive/DPR/clamp
layout, context recovery, and zero warm typed-array allocation. The 28 CSS-pixel
native buttons satisfy the WCAG 2.2 minimum target size and labelled numeric fields
remain the non-drag single-pointer alternative.
