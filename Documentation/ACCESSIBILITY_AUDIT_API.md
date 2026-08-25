# Accessibility audit API

AX-ACC-001 returns a frozen browser-computed snapshot of enabled keyboard controls,
unlabelled control IDs, visible sub-44px touch targets, live-status count, mounted
touch action, gamepad API availability, reduced-motion request, and aggregate local
completeness. Production exposes it as `globalThis.axiomAccessibilityAudit()` for
automation; no DOM text parsing is required. AX-ACC-002 also installs a document
event bridge for browser evaluators whose isolated world cannot see page globals.
Dispatch `axiom:accessibility-audit-request` with `{detail:{requestId}}`, then read
the matching frozen `{requestId,report}` detail from
`axiom:accessibility-audit-result`. AX-ACC-003 removes the bridge during teardown.
Physical-device certification remains
separate because API presence cannot prove hardware behavior.

## Browser certification protocol

The scoped 2026-08-14 in-app browser certification at 320×568 measured body and document
`scrollWidth` at exactly 320, 502 controls, zero visible unlabeled controls, and
zero visible controls below 44 CSS pixels. Together with executable keyboard,
semantic-input, screen-reader semantics and reduced-motion tests, this certifies
the Windows in-app Chromium profile using keyboard plus emulated pointer/touch and
synthetic Gamepad API. It does not certify physical touch, physical gamepad or a
representative budget GPU; those remain explicitly separate hardware targets.

1. Load the modular editor and wait for the Project Session to finish opening.
2. Invoke `globalThis.axiomAccessibilityAudit()` through the browser automation
   runtime. In an isolated evaluator, subscribe for
   `axiom:accessibility-audit-result` and dispatch
   `axiom:accessibility-audit-request` with a unique request ID. Retain the returned
   record directly; do not derive fields from text.
3. Require `complete:true`, no unlabeled IDs, no undersized visible targets, at
   least one status region, and both touch-action and gamepad API availability.
4. Repeat at desktop, 320×568, DPR 2, and 200% browser zoom. Exercise command
   search/domain/document navigation using keyboard only. Bind `Touch:Primary`,
   press/cancel/release the visible Touch action, then exercise a connected gamepad.
5. Record browser name/version, OS, viewport, DPR and audit snapshot. A target
   crash is `blocked-environment`, never pass or fail.
6. Record physical touch/gamepad and budget-device runs separately. Browser API
   availability is not physical hardware certification.
