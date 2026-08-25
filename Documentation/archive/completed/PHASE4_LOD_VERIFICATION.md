# Phase 4 LOD verification

Status: PASSED and APPROVED  
Date: 2026-08-02

## Automated evidence

- Parameter, malformed-source, determinism, source preservation, normal/UV lock,
  seam ownership, degenerate-removal, rollback, and decoded-image ownership
  tests pass.
- Real model benchmark and rejected candidate evidence are recorded in
  `../../../Research/PHASE4_LOD_RESULTS.md`.
- Simplification is load-time only and does not alter the frame loop's allocation
  behavior.

## Production configuration

`createEdgeCollapsedSceneLod(scene, 0.6, 4, 0.98, 0.08, 0.015, 0.25)`

This adopts a candidate only when at least 25% of triangles are removed. Assets
that cannot safely reach that threshold retain their exact original primitive.

## Rollback

Removing the single AX-AST-008 call from the bootstrap restores original geometry
without changing scene, material, texture, graph, GPU, or lifecycle contracts.

## Production browser evidence

- Default route rendered `test.glb` with 253,544 triangles and no visible holes,
  seam cracks, texture collapse, or silhouette breakage at the tested orbit.
- Diagnostics reported 29.3 MiB estimated GPU ownership and 7.0 ms observed P95.
- Two stopped screenshots were byte-identical; starting changed the output.
- Standardized context loss/restoration rebuilt the simplified mesh, program,
  and base-color texture and resumed at the same triangle/memory counts.
- The temporary probe page/module was removed after this evidence was recorded.
