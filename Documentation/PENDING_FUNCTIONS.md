# Pending and unverified function register

Status: CANONICAL — NO LOCALLY PENDING PRODUCTION FUNCTIONS  
Updated: 2026-08-13

All functions adopted through Milestone 36 are recorded in
`APPROVED_FUNCTIONS.md`. No unverified function is authorized for production, and
no locally executable function tranche remains on the canonical roadmap.

## Deliberately non-production work

- AX-GEO-006 remains an implemented, tested Milestone 14 experiment that failed its
  measured production-adoption gate. It is not callable by production.
- Rejected and provisional experiment functions under `experiments/` approve
  nothing and must remain unreachable from production.
- Optional future expansion—such as animated-surface exact picking, independently
  animated nested-prefab instances, extension-gated multi-draw, or new network
  transports—requires a new research/specification/test/approval cycle and new
  explicit roadmap authority. It is not hidden work in the completed milestones.

## External evidence, not pending functions

The only open checks are direct-file project workflow certification, unavailable
browser/device targets, budget/mobile GPU evidence, long/background/device-change
audio, and physical input/accessibility/localization testing. Root `../TODO.md` and
`COMPATIBILITY_MATRIX.md` are authoritative for those checks.
