import { projectStableIdKey, validateProjectStableId, type ProjectStableId }
    from "../../../../src/project/project-domain-identity.ts";

export type CandidateCancellationAdapterId = "AX-WRK-008" | "AX-WRK-015";
export type CandidateCancellationTaskState = "queued" | "running" | "cancel-requested" | "committing"
    | "succeeded" | "failed" | "cancelled" | "unknown" | "stale";
export type CandidateCancellationPublicationPhase = "not-started" | "pre-publication" | "publishing"
    | "published" | "not-applicable" | "unknown";
export interface CandidateCancellationAdapterObservation {
    readonly format: "AXCANCELTARGET1";
    readonly projectId: ProjectStableId;
    readonly taskId: string;
    readonly taskIncarnation: number;
    readonly taskRevision: number;
    readonly projectRevision: number;
    readonly producerId: string;
    readonly producerEpoch: number;
    readonly producerGeneration: number;
    readonly authorityRevision: number;
    readonly adapterId: CandidateCancellationAdapterId;
    readonly adapterVersion: string;
    readonly state: CandidateCancellationTaskState;
    readonly publicationPhase: CandidateCancellationPublicationPhase;
    readonly cancellable: boolean;
    readonly disabledReason: string | null;
    readonly receiptId: ProjectStableId | null;
    readonly limitations: readonly string[];
}
export type CandidateAdapterCancelResult = "terminal-cancelled" | "request-accepted" | "declined" | "unknown";
export interface CandidateCancellationAdapterRegistration {
    readonly adapterId: CandidateCancellationAdapterId;
    readonly adapterVersion: string;
    readonly observe: (taskId: string, taskIncarnation: number) => CandidateCancellationAdapterObservation;
    readonly cancel: (taskId: string, taskIncarnation: number) => CandidateAdapterCancelResult;
    readonly reconcile: (taskId: string, taskIncarnation: number) => CandidateCancellationAdapterObservation;
}
export interface CandidateCancellationAdapterBroker { readonly adapterCount: number; readonly closed: boolean; }
interface BrokerState {
    projectId: ProjectStableId;
    registrations: ReadonlyMap<CandidateCancellationAdapterId, CandidateCancellationAdapterRegistration>;
    closed: boolean;
}
const brokers = new WeakMap<CandidateCancellationAdapterBroker, BrokerState>(), TOKEN = /^[a-z][a-z0-9]*(?:[.:-][a-z0-9]+){0,15}$/u,
    VERSION = /^[0-9]+.[0-9]+.[0-9]+(?:-[a-z0-9.-]+)?$/u, CODE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+){0,7}$/u;
function exact(value: unknown, keys: readonly string[], label: string, frozen = true): Record<string, unknown> {
    if (typeof value !== "object" || value === null || frozen && !Object.isFrozen(value)
        || Object.getPrototypeOf(value) !== Object.prototype
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) throw new TypeError(label + " is invalid");
    const descriptors = Object.getOwnPropertyDescriptors(value), output: Record<string, unknown> = Object.create(null);
    for (const key of keys) {
        const descriptor = descriptors[key];
        if (descriptor === undefined || !("value" in descriptor) || descriptor.get !== undefined || descriptor.set !== undefined
            || frozen && (descriptor.writable || descriptor.configurable) || !descriptor.enumerable)
            throw new TypeError(label + " is invalid");
        output[key] = descriptor.value;
    }
    return output;
}
function uint32(value: unknown, label: string): number {
    if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 0xffff_ffff)
        throw new RangeError(label + " is invalid");
    return value as number;
}
function id(value: unknown, kind: "project" | "receipt", label: string): ProjectStableId {
    const row = exact(value, ["kind", "value"], label), result = validateProjectStableId(Object.freeze({
        kind: row["kind"], value: row["value"]
    }));
    if (result.kind !== kind) throw new TypeError(label + " has the wrong kind");
    return result;
}
function safeReason(value: unknown): string | null {
    if (value === null) return null;
    if (typeof value !== "string" || value.length < 1 || value.length > 240 || value.trim() !== value
        || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value)) throw new TypeError("adapter reason is unsafe");
    return value;
}
function ownObservation(value: CandidateCancellationAdapterObservation, state: BrokerState,
adapterId: CandidateCancellationAdapterId, taskId: string, taskIncarnation: number): CandidateCancellationAdapterObservation {
    const keys = ["format", "projectId", "taskId", "taskIncarnation", "taskRevision", "projectRevision", "producerId",
        "producerEpoch", "producerGeneration", "authorityRevision", "adapterId", "adapterVersion", "state",
        "publicationPhase", "cancellable", "disabledReason", "receiptId", "limitations"],
        row = exact(value, keys, "adapter observation"), limitations = row["limitations"];
    if (row["format"] !== "AXCANCELTARGET1" || row["taskId"] !== taskId || row["taskIncarnation"] !== taskIncarnation
        || row["adapterId"] !== adapterId || typeof row["producerId"] !== "string" || !TOKEN.test(row["producerId"])
        || typeof row["adapterVersion"] !== "string" || !VERSION.test(row["adapterVersion"])
        || !["queued", "running", "cancel-requested", "committing", "succeeded", "failed", "cancelled", "unknown", "stale"]
            .includes(row["state"] as string)
        || !["not-started", "pre-publication", "publishing", "published", "not-applicable", "unknown"]
            .includes(row["publicationPhase"] as string)
        || typeof row["cancellable"] !== "boolean" || !Array.isArray(limitations) || !Object.isFrozen(limitations)
        || limitations.length > 16 || limitations.some(value => typeof value !== "string" || !CODE.test(value))
        || new Set(limitations).size !== limitations.length) throw new TypeError("adapter observation vocabulary is invalid");
    const projectId = id(row["projectId"], "project", "adapter Project ID"), receiptId = row["receiptId"] === null
        ? null : id(row["receiptId"], "receipt", "adapter receipt ID"), disabledReason = safeReason(row["disabledReason"]),
        registration = state.registrations.get(adapterId)!;
    if (projectStableIdKey(projectId) !== projectStableIdKey(state.projectId)
        || row["adapterVersion"] !== registration.adapterVersion || (row["cancellable"] as boolean) !== (disabledReason === null)
        || row["cancellable"] && (!(row["state"] === "queued" || row["state"] === "running")
            || !(row["publicationPhase"] === "not-started" || row["publicationPhase"] === "pre-publication"))
        || row["state"] === "committing" && row["publicationPhase"] !== "publishing"
        || (row["state"] === "succeeded" || row["state"] === "failed") && row["publicationPhase"] !== "published"
        || row["state"] === "unknown" && row["publicationPhase"] !== "unknown"
        || (row["state"] === "succeeded" || row["state"] === "failed" || row["state"] === "cancelled")
            && receiptId === null)
        throw new TypeError("adapter observation authority is contradictory");
    return Object.freeze({ format: "AXCANCELTARGET1", projectId, taskId, taskIncarnation,
        taskRevision: uint32(row["taskRevision"], "task revision"),
        projectRevision: uint32(row["projectRevision"], "Project revision"), producerId: row["producerId"] as string,
        producerEpoch: uint32(row["producerEpoch"], "producer epoch"),
        producerGeneration: uint32(row["producerGeneration"], "producer generation"),
        authorityRevision: uint32(row["authorityRevision"], "authority revision"), adapterId,
        adapterVersion: row["adapterVersion"] as string, state: row["state"] as CandidateCancellationTaskState,
        publicationPhase: row["publicationPhase"] as CandidateCancellationPublicationPhase,
        cancellable: row["cancellable"] as boolean, disabledReason, receiptId,
        limitations: Object.freeze([...(limitations as string[])]) });
}
function requireBroker(value: CandidateCancellationAdapterBroker): BrokerState {
    const state = brokers.get(value);
    if (state === undefined || state.closed || !Object.isFrozen(value)) throw new TypeError("adapter broker is closed or foreign");
    return state;
}

/** Engine-wiring-only candidate. UI/agent command values never contain this broker or its registrations. */
export function candidateCreateCancellationAdapterBroker(projectIdInput: ProjectStableId,
registrationsInput: readonly CandidateCancellationAdapterRegistration[]): CandidateCancellationAdapterBroker {
    const projectId = id(projectIdInput, "project", "broker Project ID");
    if (!Array.isArray(registrationsInput) || !Object.isFrozen(registrationsInput) || registrationsInput.length < 1
        || registrationsInput.length > 8) throw new TypeError("adapter registrations are invalid");
    const registrations = new Map<CandidateCancellationAdapterId, CandidateCancellationAdapterRegistration>();
    for (const value of registrationsInput) {
        const row = exact(value, ["adapterId", "adapterVersion", "observe", "cancel", "reconcile"],
            "adapter registration"), adapterId = row["adapterId"];
        if (adapterId !== "AX-WRK-008" && adapterId !== "AX-WRK-015" || typeof row["adapterVersion"] !== "string"
            || !VERSION.test(row["adapterVersion"]) || typeof row["observe"] !== "function" || typeof row["cancel"] !== "function"
            || typeof row["reconcile"] !== "function" || registrations.has(adapterId))
            throw new TypeError("adapter registration is invalid");
        registrations.set(adapterId, Object.freeze({ adapterId, adapterVersion: row["adapterVersion"] as string,
            observe: row["observe"] as CandidateCancellationAdapterRegistration["observe"],
            cancel: row["cancel"] as CandidateCancellationAdapterRegistration["cancel"],
            reconcile: row["reconcile"] as CandidateCancellationAdapterRegistration["reconcile"] }));
    }
    const state: BrokerState = { projectId, registrations, closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        adapterCount: { enumerable: true, value: registrations.size }, closed: { enumerable: true, get: () => state.closed }
    })) as CandidateCancellationAdapterBroker;
    brokers.set(facade, state); return facade;
}
export function candidateBrokerObserve(broker: CandidateCancellationAdapterBroker, adapterId: CandidateCancellationAdapterId,
taskId: string, taskIncarnation: number, reconcile = false): CandidateCancellationAdapterObservation {
    const state = requireBroker(broker), registration = state.registrations.get(adapterId);
    if (registration === undefined || !TOKEN.test(taskId) || !Number.isInteger(taskIncarnation) || taskIncarnation < 0
        || taskIncarnation > 0xffff_ffff) throw new TypeError("adapter target is invalid");
    return ownObservation(reconcile ? registration.reconcile(taskId, taskIncarnation)
        : registration.observe(taskId, taskIncarnation), state, adapterId, taskId, taskIncarnation);
}
export function candidateBrokerCancel(broker: CandidateCancellationAdapterBroker, adapterId: CandidateCancellationAdapterId,
taskId: string, taskIncarnation: number): CandidateAdapterCancelResult {
    const state = requireBroker(broker), registration = state.registrations.get(adapterId);
    if (registration === undefined || !TOKEN.test(taskId) || !Number.isInteger(taskIncarnation) || taskIncarnation < 0
        || taskIncarnation > 0xffff_ffff) throw new TypeError("adapter target is invalid");
    const result = registration.cancel(taskId, taskIncarnation);
    if (!["terminal-cancelled", "request-accepted", "declined", "unknown"].includes(result))
        throw new TypeError("adapter cancellation result is invalid");
    return result;
}
export function candidateDestroyCancellationAdapterBroker(broker: CandidateCancellationAdapterBroker): void {
    const state = brokers.get(broker);
    if (state === undefined || !Object.isFrozen(broker)) throw new TypeError("adapter broker is foreign");
    state.closed = true;
}
