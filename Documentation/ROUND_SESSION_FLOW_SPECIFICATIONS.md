# Generic round/session flow

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-RND-001 compiles a frozen asset declaring 1–1000 rounds, 1–100 attempts per
round, optional numeric success/failure thresholds, and continue/success/failure
outcome IDs. AX-RND-002 creates runtime authority. AX-RND-003 consumes one finite
score and objective-complete flag, advances attempt/round deterministically, and
returns continue/round-complete/session-success/session-failure. AX-RND-004
snapshots; AX-RND-005 destroys. Any scoring or objective system may feed it.

