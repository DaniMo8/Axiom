# Accessibility conformance corpus candidate contract

Status: isolated candidate contract; not production importable

Request placeholder: `AX-REQ-20260824-A11YCORP01`. This identifier does not create
or advance a governed lifecycle request while recovery publication is unavailable.

## Input

`compileAccessibilityConformanceCorpus(workflows)` accepts a frozen dense array of
1–512 exact frozen plain/null-prototype workflow records. Workflow IDs are unique,
canonical lowercase stable IDs. Every workflow contains exactly ten exact case
records, one for each exported `ACCESSIBILITY_DIMENSIONS` value. Missing, duplicate,
unknown, sparse, mutable, accessor-bearing, foreign-prototype, non-NFC, control-bearing,
or over-capacity data rejects before output.

Each case has one honest status: `pass`, `fail`, `not-run`, `blocked`, or
`not-applicable`. Pass and fail require 1–32 exact evidence IDs. Blocked and
not-applicable require a plain-language explanation; they are never promoted to pass.
Evidence IDs are opaque canonical references, not files or URLs opened by the compiler.

## Output

The result is a deeply frozen, independently owned projection with policy ID,
aggregate counts, lexically ordered workflow summaries, and stable ordered gaps.
Each non-pass applicable case becomes one gap. Complete is true only when every
applicable case passes. Justified non-applicability does not become applicable and
does not become a pass.

## Authority and failure policy

This pure cold projection owns no browser, DOM, test execution, evidence discovery,
evidence validity, assistive-technology claim, physical-device claim, release gate,
Problems mutation, approval, publication, retry, Project adoption, Play, or standalone
authority. Any invalid input throws atomically and returns no partial projection.

## Performance

Time and allocation are O(workflows × 10). The maximum 512-workflow/5,120-case
corpus has a 25 ms P95 cold-tool budget after five warmups over 25 measured runs.
This is not a runtime hot path.

## Compatibility and fallback

The current per-workflow tests and profile-scoped AX-ACC-001 audit remain the honest
fallback. They must not be described as complete cross-workflow coverage. Standalone
games do not import this editor/release projection.
