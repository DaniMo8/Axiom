# Four-demo rebuild and feedback protocol

Status: REQUIRED FINAL-PHASE ACCEPTANCE PROTOCOL  
Updated: 2026-08-14

## Purpose

Rebuild First-Person Action, Real-Time Strategy, Role-Playing Adventure, and
Ten-Pin Bowling through the same public controls available to a new author and
an automation agent. Do not inject fixtures, edit source, or infer success from
capability labels. A pass requires correlated operation and behavior receipts.

## Clean-room rebuild workflow

Run every template in a fresh application session and preserve the receipt from
each numbered operation.

1. Discover the template through the visible catalogue and record its preview,
   ordinary-content counts, required providers, and unresolved readiness items.
2. Create it with the public Create command and await the numbered completion
   receipt. Record busy-state transitions and elapsed time.
3. Make one World transform edit and one Asset metadata/organization edit through
   the visible editors and callable public APIs. Require both paths to produce the
   same validated durable results. Copy Asset selection and source-control snapshots
   before and after the edit; a World-only edit is insufficient evidence.
4. Save portable project bytes, await the Save receipt, start a fresh session,
   Open the owned bytes, and await the Open receipt.
5. Compare stable World, Assets, Data, Events, input, flow, and presentation
   identities before and after Open. Resolve every readiness finding by its
   Focus or Fix action; do not dismiss it as a pass.
6. request Play and await the receipt correlated to project revision, fork
   generation, serviced entry, and template-specific behavior evidence.
7. Attach the active debugger, set or clear a breakpoint, seek, Step, Pause,
   and Stop through public commands. Require frozen receipts from each action.
8. Confirm Stop discards runtime mutation and restores the authored authority.
9. Exercise one intended failure, follow its Problems or causal-trace deep link,
   correct it, and confirm readiness recovers without reopening the project.
10. Record the Safe-profile frame and memory evidence. Hardware measurements
    remain `pending-hardware` unless captured on identified physical hardware.

Repeat the sequence in this order: First-Person Action, Real-Time Strategy,
Role-Playing Adventure, Ten-Pin Bowling, then First-Person Action again. The
final repetition detects stale runtime capabilities left by template switching.

## Human ease-of-use observations

For every step record activations, typing, native picker actions, time to first
useful feedback, and whether a first-time author could discover the next action.
Flag any selected-object task over three navigation activations. Record unclear
labels, missing empty-state guidance, lost selection, invisible prerequisites,
validation that clears a valid candidate, and failures without Focus or Fix.

## Agent operability observations

An agent pass may not depend on DOM scraping. Record whether catalogue,
readiness, busy state, Create, edit, Save, Open, Play, debugger, Stop, and
diagnostic results are available as callable frozen data. Each receipt must have
an operation identity and enough correlation to reject a stale completion.

## Feedback record

Capture one record per issue with these exact fields:

- `templateId`, `workflowStep`, `actor` (`human` or `agent`)
- `expected`, `observed`, `operationId`, `receiptCorrelation`
- `navigationActivations`, `nativePickerActions`, `elapsedMilliseconds`
- `genericAuthority`, `reproduction`, `rollbackObserved`
- `priority` (`P0` data loss/false success, `P1` blocked workflow, `P2` friction)
- `proposedGenericImprovement`, `affectedTemplates`

Suggestions must improve a generic engine authority or workflow. Never propose a
template-ID or genre branch. Prioritize false success and lost work, then blocked
automation, then navigation and explanatory quality-of-life improvements.

## Completion rule

The rebuild phase is complete only when all four rows pass Create, edit,
Save/Open, Play, debug, Stop restoration, failure diagnosis, and stable capability
switching. Publish failures as exact blockers; do not lower or relabel acceptance.
