import { performance } from "node:perf_hooks";
import { candidateCreateActivityDrawer, candidateDestroyActivityDrawer, candidateReadActivityDrawer,
    candidateReplaceActivityProducer, type CandidateActivityRecord } from "./activity-drawer-candidate.ts";

const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value),
    projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" }),
    digest = "a".repeat(64);
function records(count: number, sequenceOffset: number): readonly CandidateActivityRecord[] {
    return frozen(Array.from({ length: count }, (_, index) => frozen({ recordId: "r" + String(index).padStart(5, "0"),
        sequence: sequenceOffset + ((index * 8191) % count), domain: "project" as const, severity: "info" as const,
        state: "open" as const, title: "Bounded diagnostic " + index, message: "Safe benchmark projection",
        targetId: null, receiptId: null, playSessionId: null, progressBasisPoints: null, calibration: null,
        performanceOutcome: null, redaction: "shown" as const, redactionReasonCode: null, actions: frozen([]) })));
}
function snapshot(producerId: string, producerRecords: readonly CandidateActivityRecord[]) {
    return frozen({ projectId, producerId, producerEpoch: 1, producerGeneration: 0, tab: "console" as const,
        authorityRevision: 0, redactionPolicyId: "axiom.redaction", redactionPolicyRevision: 1,
        redactionPolicyDigest: digest, droppedCount: 0, records: producerRecords });
}
function percentile(values: readonly number[], ratio: number): number {
    const sorted = [...values].sort((left, right) => left - right);
    return sorted[Math.ceil(sorted.length * ratio) - 1]!;
}
function summary(values: readonly number[]) {
    return Object.freeze({ samples: values.length, minimumMs: Math.min(...values), medianMs: percentile(values, .5),
        p95Ms: percentile(values, .95), maximumMs: Math.max(...values) });
}

export function measureActivityDrawerCandidate(): Readonly<Record<string, unknown>> {
    const maximumProducer = records(4096, 0), replacementSamples: number[] = [];
    for (let sample = 0; sample < 32; sample += 1) {
        const drawer = candidateCreateActivityDrawer(projectId, null), start = performance.now();
        candidateReplaceActivityProducer(drawer, 0, snapshot("replace", maximumProducer));
        const elapsed = performance.now() - start;
        if (sample >= 2) replacementSamples.push(elapsed);
        candidateDestroyActivityDrawer(drawer);
    }
    const drawer = candidateCreateActivityDrawer(projectId, null);
    for (let producer = 0; producer < 16; producer += 1)
        candidateReplaceActivityProducer(drawer, producer, snapshot("p" + producer, records(4096, producer * 4096)));
    const query = frozen({ tab: "console" as const, domain: "all" as const, severity: "all" as const,
        text: null, cursor: null, limit: 200 }), querySamples: number[] = [];
    for (let sample = 0; sample < 32; sample += 1) {
        const start = performance.now(), windowValue = candidateReadActivityDrawer(drawer, query), elapsed = performance.now() - start;
        if (windowValue.total !== 65_536 || windowValue.rows.length !== 200) throw new Error("benchmark corpus was truncated");
        if (sample >= 2) querySamples.push(elapsed);
    }
    candidateDestroyActivityDrawer(drawer);
    const replacement = summary(replacementSamples), queryWindow = summary(querySamples);
    return Object.freeze({ format: "AXDRAWERBENCH1", runtime: String(Reflect.get(process, "version")),
        platform: String(Reflect.get(process, "platform")), architecture: String(Reflect.get(process, "arch")),
        replacementRecords: 4096, retainedQueryRecords: 65_536, returnedRows: 200,
        replacementBudgetMsP95: 100, queryBudgetMsP95: 50, replacement, queryWindow,
        provisionalDecision: replacement.p95Ms <= 100 && queryWindow.p95Ms <= 50 ? "within-provisional-budget"
            : "outside-provisional-budget" });
}

if (import.meta.url.endsWith("/activity-drawer-benchmark.ts"))
    console.log(JSON.stringify(measureActivityDrawerCandidate(), null, 2));
