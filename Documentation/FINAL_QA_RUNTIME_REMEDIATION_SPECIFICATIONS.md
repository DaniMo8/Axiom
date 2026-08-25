# Final QA runtime remediation specifications

Status: **AX-APP-139 through AX-APP-141 approved for implementation and focused verification**

These functions close bounded final-QA findings without changing project persistence,
scene authority, release tooling, or external browser policy.

## AX-APP-139 `createViewportThumbnailReadPlan`

- Description: computes a centered, bounded RGBA framebuffer read rectangle for a
  diagnostic asset thumbnail. The function is pure and allocates only its frozen
  result record.
- Inputs:
  - `sourceWidth`, `sourceHeight`: integer drawing-buffer dimensions in `[1,32768]`.
  - `maximumEdge`: integer thumbnail edge ceiling in `[1,1024]`.
- Output: frozen exact `{x,y,width,height,byteLength}` record. Coordinates and
  dimensions are integers; `width` and `height` are `[1,maximumEdge]`, remain within
  the source, and `byteLength === width * height * 4` is `[4,4194304]`.
- Failure/compatibility: rejects invalid values before publication; uses no DOM or
  WebGL API and is compatible with all supported browsers and direct-file mode.

## AX-APP-140 `installRuntimePageLifecycle`

- Description: owns one `pagehide` listener and invokes a caller cleanup exactly
  once only for a terminal navigation. A persisted back-forward-cache transition
  retains the live runtime so the restored document is not backed by destroyed
  owners.
- Inputs:
  - `target`: authentic event target supporting add/remove listener operations.
  - `cleanup`: function accepting no input and returning `void`.
- Output: frozen authentic `RuntimePageLifecycle` owner whose `closed` boolean is
  observable. Ownership is constant-size.
- Failure/compatibility: validates before listener installation. `pagehide` events
  with boolean `persisted === true` do not clean up. Other `pagehide` events clean
  exactly once and detach the listener. Supported in hosted and direct-file modes.

## AX-APP-141 `destroyRuntimePageLifecycle`

- Description: explicitly detaches a live page lifecycle owner without invoking the
  caller cleanup. This supports failure containment and controlled test teardown.
- Input: authentic owner returned by AX-APP-140.
- Output: `void`; the owner becomes closed and releases target/callback references.
- Failure/compatibility: idempotent for an authentic owner and rejects foreign or
  mutable facades. Performs no asynchronous work.

## Integration gates

- Production thumbnail publication must use AX-APP-139 with `maximumEdge = 512`,
  so synchronous readback owns at most 1 MiB. Thumbnail failure is contained as a
  non-authoritative preview failure after scene publication and cannot report the
  already-committed asset activation as failed.
- The main bootstrap must install AX-APP-140 only after all owned UI callbacks have
  been registered. Its terminal cleanup must remove those callbacks and release all
  runtime owners. Persisted pagehide must retain all owners.
- Focused tests cover every boundary, foreign/idempotent lifecycle teardown,
  persisted and terminal pagehide, exact once cleanup, and source inspection for
  bounded/non-authoritative thumbnail integration.
