import { projectStableIdKey, validateProjectStableId, type ProjectStableId }
    from "../../../../src/project/project-domain-identity.ts";
import { candidateBrokerCancel, candidateBrokerObserve, type CandidateAdapterCancelResult,
    type CandidateCancellationAdapterBroker, type CandidateCancellationAdapterId,
    type CandidateCancellationAdapterObservation } from "./task-cancellation-adapter-broker-candidate.ts";

export interface CandidateTaskCancellationCoordinator {
    readonly projectId: ProjectStableId;
    readonly generation: number;
    readonly livePreviewCount: number;
    readonly receiptCount: number;
    readonly closed: boolean;
}
export interface CandidateTaskCancellationTarget {
    readonly adapterId: CandidateCancellationAdapterId;
    readonly taskId: string;
    readonly taskIncarnation: number;
    readonly expectedTaskRevision: number;
}
export interface CandidateTaskCancellationPreview {
    readonly format: "AXCANCELPREVIEW1";
    readonly previewId: string;
    readonly coordinatorGeneration: number;
    readonly applicability: "ready" | "blocked" | "already-terminal" | "requires-reconcile";
    readonly requestedEffect: "prevent-future-publication" | "stop-future-work";
    readonly nonEffects: readonly string[];
    readonly observationDigest: string;
    readonly observation: CandidateCancellationAdapterObservation;
    readonly reviewText: string;
}
export type CandidateCancellationOutcome = "cancelled" | "cancel-requested" | "not-cancelled" | "unknown" | "stale";
export interface CandidateTaskCancellationReceipt {
    readonly format: "AXCANCELRECEIPT1";
    readonly requestId: string;
    readonly sequence: number;
    readonly priorSequence: number | null;
    readonly previewId: string;
    readonly observationDigest: string;
    readonly adapterId: CandidateCancellationAdapterId;
    readonly adapterVersion: string;
    readonly outcome: CandidateCancellationOutcome;
    readonly proofKind: "adapter-terminal" | "adapter-request" | "terminal-observation" | "stale-fence" | "ambiguous";
    readonly reasonCode: string;
    readonly before: CandidateCancellationAdapterObservation;
    readonly after: CandidateCancellationAdapterObservation | null;
    readonly limitations: readonly string[];
    readonly reconciliationRequired: boolean;
}
interface CoordinatorState {
    projectId: ProjectStableId;
    broker: CandidateCancellationAdapterBroker | null;
    generation: number;
    nextPreview: number;
    nextRequest: number;
    previews: Map<string, CandidateTaskCancellationPreview>;
    consumed: Set<string>;
    receipts: Map<string, CandidateTaskCancellationReceipt[]>;
    closed: boolean;
}
const coordinators = new WeakMap<CandidateTaskCancellationCoordinator, CoordinatorState>(),
    previews = new WeakMap<CandidateTaskCancellationPreview, CandidateTaskCancellationCoordinator>(),
    receipts = new WeakSet<CandidateTaskCancellationReceipt>(), TOKEN = /^[a-z][a-z0-9]*(?:[.:-][a-z0-9]+){0,15}$/u;
function exact(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)
        || Object.getPrototypeOf(value) !== Object.prototype
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) throw new TypeError(label + " is invalid");
    const descriptors = Object.getOwnPropertyDescriptors(value), output: Record<string, unknown> = Object.create(null);
    for (const key of keys) {
        const descriptor = descriptors[key];
        if (descriptor === undefined || !("value" in descriptor) || descriptor.get !== undefined || descriptor.set !== undefined
            || descriptor.writable || descriptor.configurable || !descriptor.enumerable) throw new TypeError(label + " is invalid");
        output[key] = descriptor.value;
    }
    return output;
}
function uint32(value: unknown, label: string): number {
    if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 0xffff_ffff)
        throw new RangeError(label + " is invalid");
    return value as number;
}
function projectId(value: unknown): ProjectStableId {
    const row = exact(value, ["kind", "value"], "coordinator Project ID"), result = validateProjectStableId(Object.freeze({
        kind: row["kind"], value: row["value"]
    }));
    if (result.kind !== "project") throw new TypeError("coordinator Project ID has the wrong kind");
    return result;
}
function requireCoordinator(owner: CandidateTaskCancellationCoordinator): CoordinatorState {
    const state = coordinators.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)) throw new TypeError("cancellation coordinator is closed or foreign");
    return state;
}
function compareObservation(left: CandidateCancellationAdapterObservation,
right: CandidateCancellationAdapterObservation): boolean {
    return left.taskId === right.taskId && left.taskIncarnation === right.taskIncarnation
        && left.taskRevision === right.taskRevision && left.projectRevision === right.projectRevision
        && left.producerId === right.producerId && left.producerEpoch === right.producerEpoch
        && left.producerGeneration === right.producerGeneration && left.authorityRevision === right.authorityRevision
        && left.adapterId === right.adapterId && left.adapterVersion === right.adapterVersion
        && projectStableIdKey(left.projectId) === projectStableIdKey(right.projectId);
}
function digest(value: CandidateCancellationAdapterObservation): string {
    const text = [projectStableIdKey(value.projectId), value.taskId, value.taskIncarnation, value.taskRevision,
        value.projectRevision, value.producerId, value.producerEpoch, value.producerGeneration, value.authorityRevision,
        value.adapterId, value.adapterVersion, value.state, value.publicationPhase, value.cancellable,
        value.disabledReason ?? "", value.limitations.join(",")].join("|");
    let left = 0x811c9dc5, right = 0x9e3779b9;
    for (let index = 0; index < text.length; index += 1) {
        const unit = text.charCodeAt(index); left = Math.imul(left ^ unit, 0x01000193) >>> 0;
        right = Math.imul(right ^ unit ^ index, 0x85ebca6b) >>> 0;
    }
    return left.toString(16).padStart(8, "0") + right.toString(16).padStart(8, "0");
}
function applicability(observation: CandidateCancellationAdapterObservation): CandidateTaskCancellationPreview["applicability"] {
    if (observation.state === "unknown") return "requires-reconcile";
    if (observation.state === "succeeded" || observation.state === "failed" || observation.state === "cancelled")
        return "already-terminal";
    return observation.cancellable ? "ready" : "blocked";
}
function ownTarget(input: CandidateTaskCancellationTarget): CandidateTaskCancellationTarget {
    const row = exact(input, ["adapterId", "taskId", "taskIncarnation", "expectedTaskRevision"], "cancellation target");
    if (row["adapterId"] !== "AX-WRK-008" && row["adapterId"] !== "AX-WRK-015"
        || typeof row["taskId"] !== "string" || !TOKEN.test(row["taskId"])) throw new TypeError("cancellation target is invalid");
    return Object.freeze({ adapterId: row["adapterId"], taskId: row["taskId"],
        taskIncarnation: uint32(row["taskIncarnation"], "task incarnation"),
        expectedTaskRevision: uint32(row["expectedTaskRevision"], "expected task revision") });
}
function publishReceipt(state: CoordinatorState, receipt: CandidateTaskCancellationReceipt): CandidateTaskCancellationReceipt {
    const chain = state.receipts.get(receipt.requestId) ?? [];
    if (chain.length >= 64) throw new RangeError("cancellation reconciliation chain capacity exceeded");
    chain.push(receipt); state.receipts.set(receipt.requestId, chain); receipts.add(receipt); state.generation += 1; return receipt;
}
function normalize(result: CandidateAdapterCancelResult | "exception", before: CandidateCancellationAdapterObservation,
after: CandidateCancellationAdapterObservation | null): Readonly<{
    outcome: CandidateCancellationOutcome; proofKind: CandidateTaskCancellationReceipt["proofKind"];
    reasonCode: string; reconciliationRequired: boolean;
}> {
    if (result === "terminal-cancelled" && after?.state === "cancelled")
        return Object.freeze({ outcome: "cancelled", proofKind: "adapter-terminal", reasonCode: "CANCELLED_PROVEN",
            reconciliationRequired: false });
    if (result === "request-accepted") {
        if (after?.state === "cancelled") return Object.freeze({ outcome: "cancelled", proofKind: "terminal-observation",
            reasonCode: "CANCELLED_PROVEN", reconciliationRequired: false });
        return Object.freeze({ outcome: "cancel-requested", proofKind: "adapter-request",
            reasonCode: "CANCELLATION_REQUESTED", reconciliationRequired: true });
    }
    if (result === "declined" && after !== null
        && (after.state === "succeeded" || after.state === "failed" || after.state === "cancelled"))
        return Object.freeze({ outcome: after.state === "cancelled" ? "cancelled" : "not-cancelled",
            proofKind: "terminal-observation", reasonCode: after.state === "cancelled" ? "CANCELLED_PROVEN" : "TERMINAL_OTHER",
            reconciliationRequired: false });
    return Object.freeze({ outcome: "unknown", proofKind: "ambiguous",
        reasonCode: result === "exception" ? "ADAPTER_EXCEPTION_REDACTED" : "OUTCOME_AMBIGUOUS", reconciliationRequired: true });
}

/** Candidate-only factory; the broker is nominal engine wiring and is never a UI/agent value. */
export function candidateCreateTaskCancellationCoordinator(projectIdInput: ProjectStableId,
broker: CandidateCancellationAdapterBroker): CandidateTaskCancellationCoordinator {
    const ownedProjectId = projectId(projectIdInput);
    if (typeof broker !== "object" || broker === null || !Object.isFrozen(broker) || broker.closed)
        throw new TypeError("cancellation adapter broker is invalid");
    const state: CoordinatorState = { projectId: ownedProjectId, broker, generation: 0, nextPreview: 1, nextRequest: 1,
        previews: new Map(), consumed: new Set(), receipts: new Map(), closed: false },
        facade = Object.freeze(Object.defineProperties({}, {
            projectId: { enumerable: true, get: () => state.projectId }, generation: { enumerable: true, get: () => state.generation },
            livePreviewCount: { enumerable: true, get: () => state.previews.size },
            receiptCount: { enumerable: true, get: () => [...state.receipts.values()].reduce((sum, value) => sum + value.length, 0) },
            closed: { enumerable: true, get: () => state.closed }
        })) as CandidateTaskCancellationCoordinator;
    coordinators.set(facade, state); return facade;
}
export function candidatePreviewTaskCancellation(owner: CandidateTaskCancellationCoordinator,
targetInput: CandidateTaskCancellationTarget): CandidateTaskCancellationPreview {
    const state = requireCoordinator(owner), target = ownTarget(targetInput);
    if (state.nextPreview > 0xffff_ffff || state.previews.size >= 1024) throw new RangeError("cancellation preview capacity exceeded");
    const observation = candidateBrokerObserve(state.broker!, target.adapterId, target.taskId, target.taskIncarnation);
    if (projectStableIdKey(observation.projectId) !== projectStableIdKey(state.projectId))
        throw new TypeError("cancellation target belongs to another Project");
    if (observation.taskRevision !== target.expectedTaskRevision) throw new Error("cancellation target is stale");
    const previewId = "cancel-preview:" + state.nextPreview++, applicable = applicability(observation),
        result = Object.freeze({ format: "AXCANCELPREVIEW1" as const, previewId,
            coordinatorGeneration: state.generation, applicability: applicable,
            requestedEffect: observation.adapterId === "AX-WRK-008" ? "prevent-future-publication" as const
                : "stop-future-work" as const,
            nonEffects: Object.freeze([...observation.limitations, "DOES_NOT_UNDO_PUBLISHED_OUTPUT"]),
            observationDigest: digest(observation), observation,
            reviewText: applicable === "ready" ? "The task will stop only if it has not begun publishing changes."
                : applicable === "requires-reconcile" ? "Check the authoritative task record before trying again."
                    : observation.disabledReason ?? "This task cannot be cancelled." });
    previews.set(result, owner);
    if (applicable === "ready") state.previews.set(previewId, result);
    return result;
}
export function candidateDispatchTaskCancellation(owner: CandidateTaskCancellationCoordinator,
preview: CandidateTaskCancellationPreview): CandidateTaskCancellationReceipt {
    const state = requireCoordinator(owner);
    if (!Object.isFrozen(preview) || previews.get(preview) !== owner || preview.applicability !== "ready")
        throw new TypeError("cancellation preview is foreign or not ready");
    if (state.consumed.has(preview.previewId) || state.previews.get(preview.previewId) !== preview)
        throw new Error("cancellation preview was already consumed");
    if (state.nextRequest > 0xffff_ffff || state.receipts.size >= 4096) throw new RangeError("cancellation receipt capacity exceeded");
    state.previews.delete(preview.previewId); state.consumed.add(preview.previewId);
    const requestId = "cancel-request:" + state.nextRequest++, before = candidateBrokerObserve(state.broker!,
        preview.observation.adapterId, preview.observation.taskId, preview.observation.taskIncarnation);
    if (!compareObservation(before, preview.observation) || digest(before) !== preview.observationDigest) {
        const stale = Object.freeze({ format: "AXCANCELRECEIPT1" as const, requestId, sequence: 1, priorSequence: null,
            previewId: preview.previewId, observationDigest: preview.observationDigest, adapterId: preview.observation.adapterId,
            adapterVersion: preview.observation.adapterVersion, outcome: "stale" as const, proofKind: "stale-fence" as const,
            reasonCode: "TARGET_CHANGED", before, after: null, limitations: preview.nonEffects,
            reconciliationRequired: false });
        return publishReceipt(state, stale);
    }
    let adapterResult: CandidateAdapterCancelResult | "exception" = "exception", after: CandidateCancellationAdapterObservation | null = null;
    try { adapterResult = candidateBrokerCancel(state.broker!, before.adapterId, before.taskId, before.taskIncarnation); }
    catch { adapterResult = "exception"; }
    try { after = candidateBrokerObserve(state.broker!, before.adapterId, before.taskId, before.taskIncarnation); }
    catch { after = null; }
    const normalized = normalize(adapterResult, before, after), receipt = Object.freeze({
        format: "AXCANCELRECEIPT1" as const, requestId, sequence: 1, priorSequence: null, previewId: preview.previewId,
        observationDigest: preview.observationDigest, adapterId: before.adapterId, adapterVersion: before.adapterVersion,
        outcome: normalized.outcome, proofKind: normalized.proofKind, reasonCode: normalized.reasonCode, before, after,
        limitations: preview.nonEffects, reconciliationRequired: normalized.reconciliationRequired });
    return publishReceipt(state, receipt);
}
export function candidateReconcileTaskCancellation(owner: CandidateTaskCancellationCoordinator, requestId: string,
expectedCoordinatorGeneration: number): CandidateTaskCancellationReceipt {
    const state = requireCoordinator(owner), expected = uint32(expectedCoordinatorGeneration, "expected coordinator generation"),
        chain = state.receipts.get(requestId), prior = chain?.at(-1);
    if (!TOKEN.test(requestId) || prior === undefined) throw new TypeError("cancellation request ID is invalid");
    if (expected !== state.generation) throw new Error("cancellation reconciliation is stale");
    if (!prior.reconciliationRequired) throw new Error("cancellation receipt does not require reconciliation");
    let after: CandidateCancellationAdapterObservation | null = null;
    try { after = candidateBrokerObserve(state.broker!, prior.adapterId, prior.before.taskId,
        prior.before.taskIncarnation, true); } catch { after = null; }
    let outcome: CandidateCancellationOutcome = "unknown", proofKind: CandidateTaskCancellationReceipt["proofKind"] = "ambiguous",
        reasonCode = "RECONCILIATION_AMBIGUOUS", required = true;
    if (after !== null && (after.state === "cancelled" || after.state === "succeeded" || after.state === "failed")) {
        outcome = after.state === "cancelled" ? "cancelled" : "not-cancelled"; proofKind = "terminal-observation";
        reasonCode = after.state === "cancelled" ? "CANCELLED_PROVEN" : "TERMINAL_OTHER"; required = false;
    }
    const receipt = Object.freeze({ format: "AXCANCELRECEIPT1" as const, requestId, sequence: prior.sequence + 1,
        priorSequence: prior.sequence, previewId: prior.previewId, observationDigest: prior.observationDigest,
        adapterId: prior.adapterId, adapterVersion: prior.adapterVersion, outcome, proofKind, reasonCode,
        before: prior.before, after, limitations: prior.limitations, reconciliationRequired: required });
    return publishReceipt(state, receipt);
}
export function candidateReadTaskCancellationReceipt(owner: CandidateTaskCancellationCoordinator,
requestId: string): CandidateTaskCancellationReceipt | null {
    const state = requireCoordinator(owner);
    if (!TOKEN.test(requestId)) throw new TypeError("cancellation request ID is invalid");
    return state.receipts.get(requestId)?.at(-1) ?? null;
}
export function candidateValidateTaskCancellationReceipt(value: CandidateTaskCancellationReceipt): CandidateTaskCancellationReceipt {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value) || !receipts.has(value))
        throw new TypeError("cancellation receipt is foreign");
    return value;
}
export function candidateDestroyTaskCancellationCoordinator(owner: CandidateTaskCancellationCoordinator): void {
    const state = coordinators.get(owner);
    if (state === undefined || !Object.isFrozen(owner)) throw new TypeError("cancellation coordinator is foreign");
    if (state.closed) return;
    state.previews.clear(); state.consumed.clear(); state.receipts.clear(); state.broker = null; state.closed = true;
}
