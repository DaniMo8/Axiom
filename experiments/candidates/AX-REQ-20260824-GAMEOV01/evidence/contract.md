# GAMEOV01 candidate contract

`composeGameOverviewProjection(snapshot)` accepts one exact, deeply frozen snapshot containing Project/Game identity and revision, nullable explicit start Scene, canonical readiness findings, Play lifecycle status, canonical checklist, quality target, canonical recent Scenes, and nullable last-build evidence.

It returns one deeply frozen, source-independent projection containing readiness summary, exact start Scene display, accessible Play and Build action labels/IDs/enabled states/reasons, checklist progress and next step, quality target, ordered recents, and last-build freshness. Missing start Scene is a blocker. Warnings do not block. Active or paused Play blocks Build. A successful build must carry a SHA-256 output hash; a failed build must not.

Limits: 4,096 blockers, 4,096 warnings, 64 checklist steps, and 64 recent Scenes. Complexity and allocation are O(findings + checklist + recents), cold editor work, with a 10 ms P95 budget on the maximum declared corpus.

Failure is atomic: hostile, mutable, sparse, over-capacity, non-NFC, control-bearing, duplicate, non-canonical, future-revision, or incoherent input throws before output. The function owns no DOM, callbacks, authoring store, runtime fork, build process, approval, retry, or standalone authority. Standalone output does not include this editor projection.
