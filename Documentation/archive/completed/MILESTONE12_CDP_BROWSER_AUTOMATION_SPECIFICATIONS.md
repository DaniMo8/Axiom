# Milestone 12 CDP browser automation specifications

Status: APPROVED  
Date: 2026-08-03

The 2026-08-04 scope, accessibility, viewport-matrix, threshold, and allocation
amendments are authoritative in
`MILESTONE12_PRODUCTION_QA_SPECIFICATIONS.md` and its verification record.

Research basis is recorded in
`../../../Research/MILESTONE12_CDP_AUTOMATION_RESEARCH.md`.

## AX-TOOL-CDP-001 — `findChromiumBrowser`

- Input: no arguments; reads standard Windows Chrome and Edge installation
  paths only.
- Output: absolute existing executable path string, preferring Chrome then Edge.
- Failure: throws when neither browser exists. No filesystem mutation.

## AX-TOOL-CDP-002 — `waitForDevToolsEndpoint`

- Inputs: verified temporary profile path and timeout integer `[1000,30000]` ms.
- Output: `{port, webSocketPath}` parsed from `DevToolsActivePort`.
- Failure: bounded timeout or malformed endpoint throws. Polling interval is 25
  ms; no unbounded wait.

## AX-TOOL-CDP-003 — `createCdpClient`

- Input: loopback `ws://` page endpoint.
- Output: client owning one WebSocket, monotonically increasing request IDs,
  pending-request map, bounded command timeouts, and idempotent close.
- Failure: rejects every pending command on socket error/close.

## AX-TOOL-CDP-004 — `sendCdpCommand`

- Inputs: live client, nonempty CDP method string <=128 characters, JSON-safe
  parameter object, timeout `[100,30000]` ms.
- Output: command result object matching the response ID.
- Failure: protocol error, socket closure, serialization error, or timeout rejects
  and removes pending ownership.

## AX-TOOL-CDP-005 — `runAxiomBrowserVerification`

- Inputs: workspace absolute path, installed browser path, viewport width
  `[320,4096]`, height `[240,2160]`, device scale `[1,4]`.
- Output: JSON-safe evidence with browser/protocol/OS/viewport, import results,
  interactions, lifecycle, diagnostics, sample count, frame statistics, GPU time,
  and byte ledger text.
- Process: use an isolated temporary profile and loopback ephemeral debugging
  port; load the local server; verify initial `human-rigged.glb`; assign
  `test.glb` then `human-rigged.glb` through `DOM.setFileInputFiles`; exercise
  orbit, middle-pan, wheel, pause/play, seek, speed, stop/start, and context loss.
- Visible output: require WebGL2, positive canvas dimensions, successful draw
  diagnostics, and no console exception or unhandled rejection.
- Cleanup: close CDP, terminate only child processes created by the harness, and
  remove only its verified temporary profile. Cleanup runs on success/failure.
- Compatibility: Chrome/Edge Chromium protocol only. It makes no Firefox/Safari
  claim and never automates the operating-system chooser window.

## Approval gates

- Unit-test endpoint parsing, command ID correlation, timeout, protocol error,
  disconnect rejection, and cleanup target validation.
- Real Chrome and Edge runs when installed.
- Valid static and animated imports, failed-import rollback fixture, interaction
  state changes, lifecycle recovery, visible diagnostics, and reproducible JSON.
- No third-party package; Node built-ins and browser standards only.

## Approval evidence

- Protocol tests cover endpoint parsing, invalid timeout, response correlation,
  protocol rejection, timeout cleanup, and closed-client rejection.
- Chrome 150 on Windows passed default `human-rigged.glb`, CDP-selected
  `test.glb`, and CDP-selected `human-rigged.glb` with positive sampled pixels,
  zero WebGL errors, zero exceptions, and zero warning/error logs.
- Left orbit, middle pan, wheel zoom, pause/play, 0.5x speed, 75% seek,
  stop/start, and standardized context loss/restoration passed.
- Each scene recorded 120 samples. P95 was 7.00–7.10 ms and GPU time
  0.12–0.16 ms at a 1280x720 browser viewport and 200% render scale.
