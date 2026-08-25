# Milestone 12 dependency-free browser automation research

Status: RESEARCH COMPLETE — SPECIFICATION REQUIRED BEFORE IMPLEMENTATION  
Date: 2026-08-03

## Primary-source findings

- Chromium's DevTools Protocol exposes its browser endpoint in
  `DevToolsActivePort` when launched with `--remote-debugging-port=0` and a
  separate user-data directory.
- `DOM.setFileInputFiles` assigns absolute files to an HTML file input. This
  automates browser input behavior without attempting to control the operating-
  system chooser window.
- Node 22 provides a browser-compatible global `WebSocket`, so the harness needs
  no package dependency.
- CDP tip-of-tree has no backward-compatibility guarantee. The harness must
  query the running browser protocol and use stable commands only, with bounded
  timeouts and actionable unsupported-command errors.

## Selected design

Launch installed Edge or Chrome headlessly with an isolated temporary profile
and loopback-only ephemeral debugging port. Start a repository-owned server on
a dedicated loopback port, connect directly using Node WebSocket, select
`#asset-import` through DOM commands, assign `test.glb` and
`human-rigged.glb`, and verify UI state, visible pixels, interactions, lifecycle,
rollback, and diagnostics. Record browser/OS/viewport/sample metadata and always
terminate child processes and remove only the verified temporary profile.

Firefox and Safari do not implement Chromium CDP and remain separate future
compatibility targets. Passing this harness is not evidence for those browsers.
