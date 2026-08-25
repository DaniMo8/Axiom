# Milestone 12 production integration QA specifications

Status: PARTIALLY APPROVED — deterministic composition harness passes  
Date: 2026-08-02

This milestone adds no production function. It verifies the already approved
AX-APP-013 through AX-APP-018 composition through public behavior only.

## Deterministic WebGL composition harness

- Use a self-written, fixed-behavior WebGL2 test surface; no runtime or test
  library beyond the platform and Node's authored test runner.
- Create a one-node, one-primitive decoded scene with finite triangle geometry,
  identity transforms, no images, and immutable typed-array owners.
- Verify `createSceneEngine` allocates a program, fallback texture, VAO, vertex
  buffer, and index buffer; listener registration occurs exactly once.
- Start and submit a frame with a positive CSS viewport. Verify exactly one draw
  is submitted and diagnostics are published.
- Simulate context loss and restoration. Lost handles must be abandoned without
  deletion; restoration must recreate all required owners and drawing resumes.
- Destroy twice. Current-context GPU owners, DOM listeners, animation frame, and
  decoded images must each be released no more than once.
- Force mesh allocation failure after program/texture creation. All owners from
  that creation attempt must roll back and no partially initialized engine may
  escape.

## Acceptance

- Strict test type-check passes.
- Canonical, restoration, failure, and idempotence paths pass deterministically.
- The harness complements rather than replaces real-browser shader, pixel,
  interaction, viewport, and performance testing.

## Approval evidence

- Canonical create/frame path submits exactly one triangle draw and publishes a
  measured visibility diagnostic.
- Forced context loss abandons invalid owners; restoration recreates the PBR
  program, texture, VAO, and buffers; a subsequent frame draws successfully.
- Idempotent destroy removes eight listeners, cancels one pending frame, closes
  decoded images once, and deletes only current-context owners once.
- Forced buffer-allocation failure rolls back the program, fallback texture,
  partial VAO, listeners, and image ownership without publishing an engine.
- Isolated strict type-check and 2/2 integration tests pass.
