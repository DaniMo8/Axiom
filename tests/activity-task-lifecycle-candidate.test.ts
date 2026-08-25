import assert from "node:assert/strict";
import test from "node:test";
import { candidateProjectActivityTask, candidateValidateActivityTaskProjection,
    type CandidateActivityTaskObservation } from "../experiments/activity-task-lifecycle-candidate.ts";

const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value),
    projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" }),
    otherProjectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c073981" }),
    receiptId = frozen({ kind: "receipt" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c073991" });
function observation(overrides: Partial<CandidateActivityTaskObservation> = {}): CandidateActivityTaskObservation {
    return frozen({ format: "AXTASKOBS1", projectId, taskId: "import.mesh", taskRevision: 3, projectRevision: 8,
        state: "running", publicationPhase: "before-publish", cancellation: "available", cancellationReason: null,
        cancelCommandId: "task.cancel", reconcileCommandId: null, refreshCommandId: null,
        reviewAgainCommandId: null, receiptId: null, rollbackProven: false, cleanupComplete: null,
        progressBasisPoints: 2500, ...overrides });
}

test("queued and running tasks expose only an honest request-cancellation command", () => {
    for (const state of ["queued", "running"] as const) {
        const projection = candidateProjectActivityTask(observation({ state,
            progressBasisPoints: state === "queued" ? null : 2500 }));
        assert.deepEqual(projection.actions.map(action => action.kind), ["cancel"]);
        assert.equal(projection.statusText, state === "queued" ? "Waiting to start." : "In progress.");
        assert.equal(candidateValidateActivityTaskProjection(projection, projectId), projection);
    }
});

test("cancel-requested, committing and terminal states never expose a second Cancel", () => {
    const requested = candidateProjectActivityTask(observation({ state: "cancel-requested", cancellation: "requested",
        cancellationReason: "The request is awaiting a safe stopping point", cancelCommandId: null })),
        committing = candidateProjectActivityTask(observation({ state: "committing", publicationPhase: "publishing",
            cancellation: "unavailable", cancellationReason: "Changes are being published", cancelCommandId: null })),
        succeeded = candidateProjectActivityTask(observation({ state: "succeeded", publicationPhase: "published",
            cancellation: "unavailable", cancellationReason: "The task is complete", cancelCommandId: null,
            receiptId, progressBasisPoints: 10_000 }));
    for (const projection of [requested, committing, succeeded])
        assert.equal(projection.actions.some(action => action.kind === "cancel"), false);
    assert.match(committing.statusText, /can no longer be cancelled/u);
    assert.deepEqual(succeeded.actions.map(action => action.kind), ["open-receipt"]);
});

test("unknown permits reconcile only and never infers success, failure, retry or cancellation", () => {
    const projection = candidateProjectActivityTask(observation({ state: "unknown", publicationPhase: "unknown",
        cancellation: "unavailable", cancellationReason: "The cancellation outcome is unknown", cancelCommandId: null,
        reconcileCommandId: "task.reconcile", receiptId, progressBasisPoints: null }));
    assert.deepEqual(projection.actions.map(action => action.kind), ["reconcile"]);
    assert.match(projection.statusText, /cannot confirm/u);
});

test("stale requires Refresh while failed/cancelled restart only through review-again", () => {
    const stale = candidateProjectActivityTask(observation({ state: "stale", publicationPhase: "unknown",
        cancellation: "unavailable", cancellationReason: "The task projection is stale", cancelCommandId: null,
        refreshCommandId: "task.refresh", progressBasisPoints: null })),
        failed = candidateProjectActivityTask(observation({ state: "failed", publicationPhase: "published",
            cancellation: "unavailable", cancellationReason: "The task failed", cancelCommandId: null,
            reviewAgainCommandId: "task.review-again", receiptId, rollbackProven: true, progressBasisPoints: 10_000 })),
        cancelled = candidateProjectActivityTask(observation({ state: "cancelled", publicationPhase: "published",
            cancellation: "acknowledged", cancellationReason: "Cancellation was acknowledged", cancelCommandId: null,
            reviewAgainCommandId: "task.review-again", receiptId, cleanupComplete: false, progressBasisPoints: 10_000 }));
    assert.deepEqual(stale.actions.map(value => value.kind), ["refresh"]);
    assert.deepEqual(failed.actions.map(value => value.kind), ["review-retry", "open-receipt"]);
    assert.match(failed.statusText, /No partial changes/u);
    assert.deepEqual(cancelled.actions.map(value => value.kind), ["review-retry", "open-receipt"]);
    assert.match(cancelled.statusText, /Cleanup is still finishing/u);
});

test("contradictory lifecycle, publication, progress and command claims fail closed", () => {
    assert.throws(() => candidateProjectActivityTask(observation({ state: "committing", cancellation: "unavailable",
        cancellationReason: "Publication started", cancelCommandId: null })), /lifecycle authority/u);
    assert.throws(() => candidateProjectActivityTask(observation({ state: "succeeded", publicationPhase: "published",
        cancellation: "unavailable", cancellationReason: "Complete", cancelCommandId: null,
        progressBasisPoints: 10_000 })), /lifecycle authority/u);
    assert.throws(() => candidateProjectActivityTask(observation({ state: "queued", progressBasisPoints: 1 })),
        /lifecycle authority/u);
    assert.throws(() => candidateProjectActivityTask(observation({ cancellation: "available",
        cancellationReason: "Misleading reason" })), /cancellation authority/u);
});

test("projection is nominal, Project-bound and accessors are rejected without execution", () => {
    const projection = candidateProjectActivityTask(observation());
    assert.throws(() => candidateValidateActivityTaskProjection(frozen({ ...projection }) as never), /foreign/u);
    assert.throws(() => candidateValidateActivityTaskProjection(projection, otherProjectId), /another Project/u);
    let invoked = false;
    const hostile = Object.freeze(Object.defineProperty({}, "format", { enumerable: true, get: () => {
        invoked = true; return "AXTASKOBS1";
    } }));
    assert.throws(() => candidateProjectActivityTask(hostile as never), /observation is invalid/u);
    assert.equal(invoked, false);
});
