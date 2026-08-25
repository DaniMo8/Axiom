# maintainability and hot-work specifications

Status: SPECIFIED — ISOLATED IMPLEMENTATION AUTHORIZED  
Date: 2026-08-06

No callable in this document may enter production until its isolated tests pass and its
registry status is changed to APPROVED.

## AX-TOOL-GOV-001 — `verifyGovernance` — APPROVED

- Input: absolute workspace path string resolving to a readable Axiom workspace.
- Output: frozen report containing non-negative safe-integer counts for governed exports,
  production modules, foundation modules, tooling modules, source files, resolved evidence
  paths, style violations, and a readonly diagnostic string array.
- Reads TypeScript/JavaScript, manifests, registry, internal contracts, and active Markdown.
- Uses only the pinned TypeScript compiler's public parse tree plus Node built-ins.
- Rejects path escape, unreadable/invalid manifests, duplicate/reused AX IDs, undocumented
  callable exports/private production helpers, unapproved production imports, overlapping
  classifications, missing/unreachable production modules, unclassified sources/tools,
  unresolved explicit active evidence paths, and non-exempt style violations.
- Read-only tooling operation; deterministic O(total governed source/document bytes).

## AX-TOOL-STYLE-001 — `inspectSourceStyle`

- Input: absolute workspace path and readonly normalized workspace-relative exemption list.
- Output: frozen report with scanned file/line counts and frozen ordered violations.
- Scans active `.ts`, `.mts`, and `.mjs` files; generated `dist/` and archives are excluded.
- Default maximum physical line length is 160 Unicode code units. An exemption names exact
  file and line purpose; blanket directory or wildcard exemptions reject.
- Detects trailing whitespace, tab indentation, missing final newline, and lines over limit.
- Read-only deterministic O(source bytes); does not format or mutate files.

## AX-TOOL-FMT-001 — `formatAxiomSources` — APPROVED

- Input: absolute Axiom workspace path and boolean `write`; workspace must contain
  `src`, `tools`, `tests`, and `experiments` within the resolved root.
- Output: frozen report containing scanned/changed file counts, before/after long-line
  counts, maximum remaining line length, and exact remaining path/line diagnostics.
- Uses only the pinned TypeScript compiler's public parser, scanner, and printer.
  Mechanical whitespace/newline changes may occur only at token boundaries proven
  safe from automatic-semicolon insertion; string/template/regular-expression token
  interiors are immutable and remain explicit exemption candidates.
- `write=false` is read-only. `write=true` atomically replaces only `.ts`, `.mts`, and
  `.mjs` files whose parsed output has zero syntax diagnostics. Generated `dist` and
  all non-source assets are excluded. Deterministic O(total source bytes).
- Acceptance requires idempotence, syntax/type equivalence, complete core/browser
  gates, unchanged asset hashes and reference pixels, and no unexplained exemption.

## AX-APP-019 — `calculateSceneGpuBytes`

- Input: live or context-lost `SceneEngine` with validated resource arrays.
- Output: non-negative safe integer bytes `[0,Number.MAX_SAFE_INTEGER]`.
- Sums each uniquely owned fallback texture, mesh, sRGB texture, and linear texture
  estimate exactly once. WebGL sampler storage is implementation-private and is explicitly
  excluded rather than guessed. Aliases do not duplicate ownership. Context-lost null handles
  report zero current GPU ownership; restoration recomputes after publication.
- Cold on resource-generation changes only; O(unique GPU owners); no retained allocation.
- Overflow, negative/non-safe resource estimate, or duplicate unique-owner bookkeeping throws
  before publishing a new cached value.

## AX-APP-020 — `prepareSceneFrame` — APPROVED

- Input: live `SceneEngine`, finite timestamp milliseconds, and validated dirty generations.
- Output: frozen-by-contract numeric preparation flags bitset: pose, world, bounds, camera,
  visibility, passes, and diagnostics; integer `[0,127]`.
- Advances the approved fixed clock and authoritative animation exactly as AX-APP-017 does.
  Skips only derived work whose complete dependency generation tuple is unchanged.
- Camera/viewport changes invalidate camera, visibility, and passes. Pose changes invalidate
  world, skinned bounds, visibility, and passes. Context restoration invalidates everything.
- No draw calls. No intentional warm allocation. O(changed work), bounded by 4,096 instances.
- Invalid time/generation state rejects before mutation; partial preparation cannot publish
  generation stamps.

## AX-APP-021 — `submitSceneFrame` — APPROVED

- Input: prepared live `SceneEngine` whose generation stamps match current state and caller-owned `Float64Array` length at least two.
- Output: `{triangles,gpuBytes}` written into caller-owned two-element `Float64Array` where
  both values are non-negative safe integers.
- Performs viewport, clear, program/material/texture/sampler binding, opaque/masked submission,
  sorted blend submission, timer begin/end, and state normalization.
- Rejects stale preparation before drawing. Context loss is a no-op result of zeros.
- No synchronous readback and no intentional warm allocation; O(visible instances).

## AX-CUL-005 — `buildWorldVisibilityQueue` — APPROVED

- Input: caller-owned `VisibilityQueue`; at least 24 finite normalized frustum-plane
  values; packed world centres `Float32Array` of at least `instanceCount*3`; packed
  non-negative finite world radii; safe integer instance count `[0,queue capacity]`.
- Output: visible count `[0,instanceCount]`; stable input-order indices are written
  into existing queue storage and stale suffix values are unspecified.
- Rejects malformed storage or any non-finite sphere before publishing the new count.
  Inputs never alias output indices. No allocation; O(6*instanceCount).
- WebGL-independent and compatible with every ECMAScript host supporting typed arrays.

## AX-APP-022 — `calculateScenePreparationBytes` — APPROVED

- Input: initialized `SceneEngine` with fixed preparation arrays and queues.
- Output: non-negative safe integer CPU bytes `[0,Number.MAX_SAFE_INTEGER]`.
- Counts each unique backing `ArrayBuffer` exactly once across instance mappings,
  local/world spheres, material modes, visibility indices, all material-pass arrays,
  camera/frustum matrices and vectors, history/statistics, and generation snapshots.
- Excludes asset payloads, animation workspaces, decoded images, DOM, JavaScript object
  overhead, and all GPU owners; those have separate ownership ledgers.
- Rejects missing/non-buffer owners or safe-integer overflow before returning. Cold
  publication/restoration operation; O(number of fixed preparation arrays).

## glTF decomposition candidates

These callables are specified for isolated extraction from AX-AST-005/009.
AX-AST-012 through AX-AST-018 passed focused suites and the complete existing
GLB corpus on 2026-08-06 and are APPROVED in production.

### AX-AST-012 — `readGltfAccessor`

- Input: validated glTF `JsonObject`, BIN `ArrayBuffer` `[1,256 MiB]`, accessor
  index `[0,accessorCount)`, readonly allowed shape list, and usage
  `vertex | index | animation | inverseBind`.
- Output: immutable descriptor containing the original BIN `DataView`, safe
  integer start/stride/count, component type, component count `[1,16]`, normalized
  flag, and optional WebGL target.
- Rejects sparse data, incompatible type/component/normalization/target/stride,
  fractional or overflowing offsets/counts, misalignment, and out-of-view reads.
- Read-only; one descriptor and one `DataView` allocation; O(1).

### AX-AST-013 — `copyGltfFloatAccessor`

- Input: AX-AST-012 descriptor with FLOAT component type, count `[1,6,291,450]`.
- Output: newly owned finite `Float32Array(count*components)` in logical accessor order.
- Rejects non-FLOAT or non-finite values before returning ownership; O(output values).

### AX-AST-014 — `validateGltfAccessorUsage`

- Input: glTF `JsonObject` with bounded accessors, bufferViews, meshes, skins,
  animations, and images.
- Output: `void` after proving that no accessor or bufferView is shared across
  incompatible vertex/index/animation/inverse-bind/image roles.
- Read-only apart from bounded cold `Map` ownership; rejects conflicts atomically;
  O(references).

### AX-AST-015 — `parseGltfMaterialData`

- Input: validated glTF `JsonObject`; arrays are bounded to 65,535 entries.
- Output: immutable-by-contract owned sampler/material arrays preserving glTF
  texture/image/sampler indirection, defaults, alpha, sidedness, normal,
  occlusion, emissive, metallic, and roughness fields.
- Rejects invalid enums, factors, texture coordinates, references, and ranges;
  cold O(materials + samplers), bounded typed-array allocation for factors.

### AX-AST-016 — `parseGltfImageData`

- Input: validated glTF `JsonObject` and BIN `ArrayBuffer` `[1,256 MiB]`.
- Output: owned embedded PNG/JPEG byte views for at most 65,535 images.
- Rejects URI images, unsupported MIME, stride/role conflicts, fractional,
  overlapping-out-of-range, or zero-length views; read-only BIN ownership, O(images).

### AX-AST-017 — `parseGltfMeshData`

- Input: validated glTF/BIN, material count `[0,65,535]`, and AX-AST-012 accessors.
- Output: owned mesh/primitive arrays and primitive count `[1,4,096]`, including
  interleaved vertex ownership, 16/32-bit indices, bounds, and optional skin data.
- Supports only documented TRIANGLES/POSITION/NORMAL/TEXCOORD_0/JOINTS_0/WEIGHTS_0
  profile; rejects malformed counts, bounds, indices, modes, targets, and attributes.
- Cold O(vertices + indices); all partial owned arrays remain unreachable on failure.

### AX-AST-018 — `parseGltfNodeData`

- Input: validated glTF document, mesh/skin counts, and node limit 65,535.
- Output: owned parent-first-compatible nodes, exact selected-scene roots, and
  validated parent topology.
- Rejects matrix/TRS coexistence, non-finite or non-normalized transforms,
  cycles, multiple parents, invalid roots/references, and unreachable selected
  root inconsistencies; cold O(nodes + edges).

## Module-move rules

- Existing approved exports retain AX IDs, signatures, errors, ownership, and tests when moved.
- A private helper crossing a module boundary becomes a newly specified export before the move;
  no helper is made public merely to satisfy decomposition.
- Type-only modules may export interfaces/type aliases without callable authorization.
- Each integration step updates `production-modules.json`, internal contracts, registry evidence,
  architecture, and tests in the same change.
- No cyclic production imports. A lower domain cannot import `src/app/`.

## Milestone 14 freeze decision

AX-GEO-003 through AX-GEO-006, AX-GEO-004/005, and AX-REN-003 remain preserved
with their deterministic tests and experiment entry points, but the measured quality
rejection prohibits production adoption. Their implementations move from `src/` to
`experiments/frozen/m14/`; registry rows become `FROZEN`, IDs remain permanently
reserved, and the production/foundation manifest removes them. Frozen code may import
approved production foundations for reproduction, but production may never import it.

## Acceptance

- All prior 159 tests plus new governance/style/generation/ledger tests pass.
- Active explicit Markdown references resolve; production/foundation sets are disjoint.
- Chrome/Edge reference materials, animation, controls, context recovery, tiers, viewport matrix,
  P95 budget, and zero-allocation tripwire pass.
- Static and paused CPU preparation shows a measured improvement without animated regression.
- Standalone output is deterministic and its final hash is recorded.

### Browser amendment: multi-clip asset

The approved AX-TOOL-CDP-005 verifier must import the manifest-locked
the retired animation regression fixture, require the exact 20-option clip catalogue, select the
`Running` clip through the user interface, confirm visible error-free rendering,
and exercise context loss/restoration while that clip remains active. This is an
evidence expansion only; it does not alter production behavior or approve a new
callable.

### Animation publication and default-asset correction

AX-ANI-013 retains its approved signature and cross-fade contract. On completion,
the published `AnimationPlayer` must own matrix views into the rendered scene graph,
not the blend target's private sampling graph. A regression must advance beyond the
blend endpoint and prove that rendered matrices continue changing. Interrupted and
zero-duration transitions retain their existing guarantees.

The retired animation fixture replaced the earlier rigged-human fixture as the normal and standalone
default. AX-TOOL-BLD-001 must embed the same manifest-locked bytes requested by
`main.ts`; deterministic dual builds, direct-file behavior, size/hash publication,
all 20 clips, rendering, and context recovery must pass before release.
