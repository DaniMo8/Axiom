# Milestone 18 capability and delivery specifications

Status: CAPABILITY CORE INTEGRATED; DEVICE/DELIVERY CERTIFICATION PENDING  
Date: 2026-08-06

## AX-PLT-003 — `detectRendererCapabilities`

- Input: live `WebGL2RenderingContext` during initialization/restoration only.
- Output: immutable numeric limits (`maxTextureSize`, `maxRenderbufferSize`,
  `maxVertexUniformVectors`) and booleans for timer query, parallel compile,
  multi-draw, and anisotropic filtering.
- Ranges: numeric limits must be positive finite integers; malformed host values
  reject. Extension objects are not retained, preventing stale context owners.
- Side effects: performs exactly three limit queries and four extension queries.
  Cold-path allocation only; deterministic for a context.

## AX-REN-006 — `selectInitialQualityTier`

- Input: a validated immutable capability record.
- Output: integer `0|1|2`.
- Rule: Tier 0 below 4096 texture/renderbuffer or 256 vertex-uniform vectors;
  Tier 1 below 8192 texture/renderbuffer; otherwise Tier 2. Extensions never
  raise the correctness tier.
- Failure: malformed limits reject before returning. Allocation-free.

## Production amendment

AX-APP-013 stores capabilities and the selected tier. AX-APP-017 sends that tier
to the shader instead of hard-coding Tier 2 and reports it in diagnostics.
Restoration redetects capabilities before rebuilding GPU owners. A restored
context may lower or raise tier without changing simulation state.

Acceptance: every threshold edge, missing extensions, malformed host limits,
real Chrome detection, context restoration, visible fallback tiers, delivery
server, viewport matrix, zero hot allocation, and existing budgets.
