# Event retry and dead-letter specifications

Status: APPROVED — deterministic bounded policy verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-026 — `createAuthoredEventChainPreparer`

Input is a live AX-EVT-017 runtime. Output is a frozen event-lane preparer bound to
its private scheduler through AX-EVT-025; scheduler ownership never escapes.

## AX-EVT-027–030 — retry policy

Creation accepts maximum retries `[0,16]`, base delay `[1,1,000,000]` ticks and dead
letter capacity `[1,65536]`. Failure records require stable ID, non-negative tick and
reason `[1,512]`. Attempts at or below maximum return deterministic exponential delay
`base*2^(attempt-1)` capped to safe tick range. Exhaustion clears attempt state and
appends a frozen dead letter; oldest entries evict at capacity. Read returns an
independent frozen snapshot. Teardown releases maps/list authenticly/idempotently.

## AX-EVT-031 / AX-APP-253 — runtime integration

Retry service drains and gates exactly like AX-EVT-018. Only transactional effect
failure records retry; condition gates never retry. Allowed retry reschedules the same
stable ID/original kind at the decision tick. Exhaustion remains in dead letters.
Causal receipt uses `failedCondition=-2` for effect failure. The UI projection reports
healthy or exact dead-letter count in readiness status without mutating runtime.
