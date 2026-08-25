import assert from "node:assert/strict";
import test from "node:test";
import { candidateCreateCancellationAdapterBroker, candidateDestroyCancellationAdapterBroker,
    type CandidateAdapterCancelResult, type CandidateCancellationAdapterObservation }
    from "../experiments/candidates/AX-REQ-20260825-TASKCAN01/runtime/task-cancellation-adapter-broker-candidate.ts";
import { candidateCreateTaskCancellationCoordinator, candidateDestroyTaskCancellationCoordinator,
    candidateDispatchTaskCancellation, candidatePreviewTaskCancellation, candidateReadTaskCancellationReceipt,
    candidateReconcileTaskCancellation, candidateValidateTaskCancellationReceipt }
    from "../experiments/candidates/AX-REQ-20260825-TASKCAN01/runtime/task-cancellation-coordinator-candidate.ts";

const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value),
    projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" }),
    receiptId = frozen({ kind: "receipt" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c073991" });
interface Harness {
    observation: CandidateCancellationAdapterObservation;
    cancelResult: CandidateAdapterCancelResult;
    cancelThrows: boolean;
    observeThrows: boolean;
    cancelCalls: number;
    reconcileCalls: number;
}
function observation(overrides: Partial<CandidateCancellationAdapterObservation> = {}): CandidateCancellationAdapterObservation {
    return frozen({ format: "AXCANCELTARGET1", projectId, taskId: "worker.job", taskIncarnation: 1, taskRevision: 2,
        projectRevision: 4, producerId: "worker.queue", producerEpoch: 1, producerGeneration: 2, authorityRevision: 2,
        adapterId: "AX-WRK-008", adapterVersion: "1.0.0", state: "running", publicationPhase: "pre-publication",
        cancellable: true, disabledReason: null, receiptId: null,
        limitations: frozen(["DOES_NOT_UNDO_PUBLISHED_OUTPUT"]), ...overrides });
}
function fixture() {
    const harness: Harness = { observation: observation(), cancelResult: "terminal-cancelled", cancelThrows: false,
        observeThrows: false, cancelCalls: 0, reconcileCalls: 0 };
    const registration = frozen({ adapterId: "AX-WRK-008" as const, adapterVersion: "1.0.0",
        observe: (_taskId: string, _incarnation: number) => { if (harness.observeThrows) throw new Error("private secret");
            return harness.observation; },
        cancel: (_taskId: string, _incarnation: number) => { harness.cancelCalls += 1;
            if (harness.cancelThrows) throw new Error("C:/Users/private/token=secret"); return harness.cancelResult; },
        reconcile: (_taskId: string, _incarnation: number) => { harness.reconcileCalls += 1; return harness.observation; } }),
        broker = candidateCreateCancellationAdapterBroker(projectId, frozen([registration])),
        coordinator = candidateCreateTaskCancellationCoordinator(projectId, broker), target = frozen({
            adapterId: "AX-WRK-008" as const, taskId: "worker.job", taskIncarnation: 1, expectedTaskRevision: 2 });
    return { harness, broker, coordinator, target };
}

test("preview is non-mutating and terminal proof dispatches exactly once", () => {
    const { harness, coordinator, target } = fixture(), preview = candidatePreviewTaskCancellation(coordinator, target);
    assert.equal(preview.applicability, "ready"); assert.equal(harness.cancelCalls, 0);
    harness.observation = observation({ state: "cancelled", publicationPhase: "pre-publication", cancellable: false,
        disabledReason: "Cancellation is complete", receiptId, taskRevision: 3, producerGeneration: 3,
        authorityRevision: 3 });
    // The adapter changes only as a consequence of its upcoming call in a real owner. Keep the before fence stable until dispatch.
    const before = observation(); harness.observation = before;
    const registrationOutcome = harness.cancelResult;
    harness.cancelResult = registrationOutcome;
    // Simulate the adapter's synchronous tombstone by changing observation inside a wrapped result through one mutable read count.
    let reads = 0; const original = harness.observation;
    const dynamic = fixture(), dynamicPreview = candidatePreviewTaskCancellation(dynamic.coordinator, dynamic.target);
    Object.defineProperty(dynamic.harness, "observation", { configurable: true, get: () => {
        reads += 1; return reads <= 1 ? original : observation({ state: "cancelled", publicationPhase: "pre-publication",
            cancellable: false, disabledReason: "Cancellation is complete", receiptId, taskRevision: 3,
            producerGeneration: 3, authorityRevision: 3 });
    }, set: () => {} });
    const receipt = candidateDispatchTaskCancellation(dynamic.coordinator, dynamicPreview);
    assert.equal(receipt.outcome, "cancelled"); assert.equal(receipt.proofKind, "adapter-terminal");
    assert.equal(dynamic.harness.cancelCalls, 1); assert.equal(receipt.reconciliationRequired, false);
    assert.equal(candidateValidateTaskCancellationReceipt(receipt), receipt);
    assert.throws(() => candidateDispatchTaskCancellation(dynamic.coordinator, dynamicPreview), /already consumed/u);
    assert.equal(dynamic.harness.cancelCalls, 1);
});

test("stale re-read consumes the preview without calling the adapter", () => {
    const { harness, coordinator, target } = fixture(), preview = candidatePreviewTaskCancellation(coordinator, target);
    harness.observation = observation({ taskRevision: 3, producerGeneration: 3, authorityRevision: 3 });
    const receipt = candidateDispatchTaskCancellation(coordinator, preview);
    assert.equal(receipt.outcome, "stale"); assert.equal(receipt.reasonCode, "TARGET_CHANGED");
    assert.equal(harness.cancelCalls, 0);
    assert.throws(() => candidateDispatchTaskCancellation(coordinator, preview), /already consumed/u);
});

test("declined and thrown adapter results remain unknown and reconcile read-only", () => {
    for (const mode of ["declined", "throw"] as const) {
        const { harness, coordinator, target } = fixture(), preview = candidatePreviewTaskCancellation(coordinator, target);
        harness.cancelResult = "declined"; harness.cancelThrows = mode === "throw";
        const first = candidateDispatchTaskCancellation(coordinator, preview);
        assert.equal(first.outcome, "unknown"); assert.equal(first.reconciliationRequired, true);
        assert.equal(first.reasonCode, mode === "throw" ? "ADAPTER_EXCEPTION_REDACTED" : "OUTCOME_AMBIGUOUS");
        assert.equal(JSON.stringify(first).includes("private"), false);
        harness.observation = observation({ state: "succeeded", publicationPhase: "published", cancellable: false,
            disabledReason: "The task completed", receiptId, taskRevision: 3, producerGeneration: 3, authorityRevision: 3 });
        const reconciled = candidateReconcileTaskCancellation(coordinator, first.requestId, coordinator.generation);
        assert.equal(reconciled.outcome, "not-cancelled"); assert.equal(reconciled.sequence, 2);
        assert.equal(harness.cancelCalls, 1); assert.equal(harness.reconcileCalls, 1);
        assert.equal(candidateReadTaskCancellationReceipt(coordinator, first.requestId), reconciled);
    }
});

test("request-accepted remains nonterminal until reconciliation proves cancellation", () => {
    const { harness, coordinator, target } = fixture(); harness.cancelResult = "request-accepted";
    const first = candidateDispatchTaskCancellation(coordinator, candidatePreviewTaskCancellation(coordinator, target));
    assert.equal(first.outcome, "cancel-requested"); assert.equal(first.reconciliationRequired, true);
    harness.observation = observation({ state: "cancelled", publicationPhase: "pre-publication", cancellable: false,
        disabledReason: "Cancellation is complete", receiptId, taskRevision: 3, producerGeneration: 3,
        authorityRevision: 3 });
    const second = candidateReconcileTaskCancellation(coordinator, first.requestId, coordinator.generation);
    assert.equal(second.outcome, "cancelled"); assert.equal(second.reconciliationRequired, false);
    assert.equal(harness.cancelCalls, 1);
});

test("blocked, terminal and unknown observations never produce dispatchable previews", () => {
    for (const value of [
        observation({ state: "committing", publicationPhase: "publishing", cancellable: false,
            disabledReason: "Changes are being published" }),
        observation({ state: "succeeded", publicationPhase: "published", cancellable: false,
            disabledReason: "The task completed", receiptId }),
        observation({ state: "unknown", publicationPhase: "unknown", cancellable: false,
            disabledReason: "The outcome is unknown" })
    ]) {
        const { harness, coordinator, target } = fixture(); harness.observation = value;
        const preview = candidatePreviewTaskCancellation(coordinator, target);
        assert.notEqual(preview.applicability, "ready");
        assert.throws(() => candidateDispatchTaskCancellation(coordinator, preview), /not ready/u);
        assert.equal(harness.cancelCalls, 0);
    }
});

test("destroy releases coordinator references without invoking or destroying the broker", () => {
    const { harness, broker, coordinator, target } = fixture(); candidatePreviewTaskCancellation(coordinator, target);
    candidateDestroyTaskCancellationCoordinator(coordinator); candidateDestroyTaskCancellationCoordinator(coordinator);
    assert.equal(harness.cancelCalls, 0); assert.equal(broker.closed, false); assert.equal(coordinator.closed, true);
    assert.throws(() => candidatePreviewTaskCancellation(coordinator, target), /closed or foreign/u);
    candidateDestroyCancellationAdapterBroker(broker); assert.equal(broker.closed, true);
});
