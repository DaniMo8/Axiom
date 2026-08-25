import { performance } from "node:perf_hooks";
import { candidateCreateCancellationAdapterBroker, type CandidateCancellationAdapterObservation }
    from "./task-cancellation-adapter-broker-candidate.ts";
import { candidateCreateTaskCancellationCoordinator, candidateDispatchTaskCancellation,
    candidatePreviewTaskCancellation, candidateReconcileTaskCancellation }
    from "./task-cancellation-coordinator-candidate.ts";

const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value),
    projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" }),
    receiptId = frozen({ kind: "receipt" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c073991" }),
    running = frozen({ format: "AXCANCELTARGET1" as const, projectId, taskId: "worker.job", taskIncarnation: 1,
        taskRevision: 2, projectRevision: 4, producerId: "worker.queue", producerEpoch: 1, producerGeneration: 2,
        authorityRevision: 2, adapterId: "AX-WRK-008" as const, adapterVersion: "1.0.0", state: "running" as const,
        publicationPhase: "pre-publication" as const, cancellable: true, disabledReason: null, receiptId: null,
        limitations: frozen(Array.from({ length: 16 }, (_, index) => "LIMIT_" + index)) }),
    cancelled = frozen({ ...running, taskRevision: 3, producerGeneration: 3, authorityRevision: 3,
        state: "cancelled" as const, cancellable: false, disabledReason: "Cancellation is complete", receiptId });
function percentile(values: readonly number[], ratio: number): number {
    const sorted = [...values].sort((left, right) => left - right);
    return sorted[Math.ceil(sorted.length * ratio) - 1]!;
}
function summary(values: readonly number[]) {
    return Object.freeze({ samples: values.length, minimumMs: Math.min(...values), medianMs: percentile(values, .5),
        p95Ms: percentile(values, .95), maximumMs: Math.max(...values) });
}
export function measureTaskCancellationCoordinator(): Readonly<Record<string, unknown>> {
    let observation: CandidateCancellationAdapterObservation = running;
    const broker = candidateCreateCancellationAdapterBroker(projectId, frozen([frozen({ adapterId: "AX-WRK-008" as const,
        adapterVersion: "1.0.0", observe: () => observation, cancel: () => "request-accepted" as const,
        reconcile: () => cancelled })])), coordinator = candidateCreateTaskCancellationCoordinator(projectId, broker),
        target = frozen({ adapterId: "AX-WRK-008" as const, taskId: "worker.job", taskIncarnation: 1,
            expectedTaskRevision: 2 }), previews = [], previewSamples: number[] = [], dispatchSamples: number[] = [],
        reconcileSamples: number[] = [], requestIds: string[] = [];
    for (let index = 0; index < 1000; index += 1) {
        const start = performance.now(), preview = candidatePreviewTaskCancellation(coordinator, target);
        previewSamples.push(performance.now() - start); previews.push(preview);
    }
    for (const preview of previews) {
        const start = performance.now(), receipt = candidateDispatchTaskCancellation(coordinator, preview);
        dispatchSamples.push(performance.now() - start); requestIds.push(receipt.requestId);
    }
    observation = cancelled;
    for (const requestId of requestIds) {
        const start = performance.now(); candidateReconcileTaskCancellation(coordinator, requestId, coordinator.generation);
        reconcileSamples.push(performance.now() - start);
    }
    const preview = summary(previewSamples), dispatch = summary(dispatchSamples), reconcile = summary(reconcileSamples);
    return Object.freeze({ format: "AXCANCELBENCH1", runtime: String(Reflect.get(process, "version")),
        platform: String(Reflect.get(process, "platform")), architecture: String(Reflect.get(process, "arch")),
        budgetMsP95: 5, preview, dispatch, reconcile, provisionalDecision:
            preview.p95Ms <= 5 && dispatch.p95Ms <= 5 && reconcile.p95Ms <= 5 ? "within-provisional-budget"
                : "outside-provisional-budget" });
}
if (import.meta.url.endsWith("/task-cancellation-coordinator-benchmark.ts"))
    console.log(JSON.stringify(measureTaskCancellationCoordinator(), null, 2));
