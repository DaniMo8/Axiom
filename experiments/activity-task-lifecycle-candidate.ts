import { projectStableIdKey, validateProjectStableId, type ProjectStableId }
    from "../src/project/project-domain-identity.ts";
import type { CandidateActivityAction, CandidateActivityState } from "./activity-drawer-candidate.ts";

export type CandidateTaskPublicationPhase = "before-publish" | "publishing" | "published" | "unknown";
export type CandidateTaskCancellationDisposition = "available" | "unavailable" | "requested" | "acknowledged";
export interface CandidateActivityTaskObservation {
    readonly format: "AXTASKOBS1";
    readonly projectId: ProjectStableId;
    readonly taskId: string;
    readonly taskRevision: number;
    readonly projectRevision: number;
    readonly state: Extract<CandidateActivityState, "queued" | "running" | "cancel-requested" | "committing"
        | "succeeded" | "failed" | "cancelled" | "unknown" | "stale">;
    readonly publicationPhase: CandidateTaskPublicationPhase;
    readonly cancellation: CandidateTaskCancellationDisposition;
    readonly cancellationReason: string | null;
    readonly cancelCommandId: string | null;
    readonly reconcileCommandId: string | null;
    readonly refreshCommandId: string | null;
    readonly reviewAgainCommandId: string | null;
    readonly receiptId: ProjectStableId | null;
    readonly rollbackProven: boolean;
    readonly cleanupComplete: boolean | null;
    readonly progressBasisPoints: number | null;
}
export interface CandidateActivityTaskProjection {
    readonly format: "AXTASKPROJECTION1";
    readonly projectId: ProjectStableId;
    readonly taskId: string;
    readonly taskRevision: number;
    readonly projectRevision: number;
    readonly state: CandidateActivityTaskObservation["state"];
    readonly publicationPhase: CandidateTaskPublicationPhase;
    readonly statusText: string;
    readonly receiptId: ProjectStableId | null;
    readonly progressBasisPoints: number | null;
    readonly actions: readonly CandidateActivityAction[];
}
const projections = new WeakSet<CandidateActivityTaskProjection>();
const TOKEN = /^[a-z][a-z0-9]*(?:[.:-][a-z0-9]+){0,15}$/u;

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
function integer(value: unknown, label: string): number {
    if (!Number.isSafeInteger(value) || (value as number) < 0 || (value as number) > 0xffff_ffff)
        throw new RangeError(label + " is invalid");
    return value as number;
}
function command(value: unknown, label: string): string | null {
    if (value === null) return null;
    if (typeof value !== "string" || !TOKEN.test(value)) throw new TypeError(label + " is invalid");
    return value;
}
function reason(value: unknown): string | null {
    if (value === null) return null;
    if (typeof value !== "string" || value.length < 1 || value.length > 240 || value.trim() !== value
        || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value))
        throw new TypeError("task cancellation reason is unsafe");
    return value;
}
function stableId(value: unknown, kind: "project" | "receipt", label: string): ProjectStableId {
    const row = exact(value, ["kind", "value"], label), result = validateProjectStableId(Object.freeze({
        kind: row["kind"], value: row["value"]
    }));
    if (result.kind !== kind) throw new TypeError(label + " has the wrong kind");
    return result;
}
function action(kind: CandidateActivityAction["kind"], commandId: string): CandidateActivityAction {
    return Object.freeze({ kind, commandId, enabled: true, disabledReason: null });
}

/**
 * Projects an external task authority into truthful Activity actions. It never invokes cancellation,
 * changes task state, publishes bytes, retries work or reconciles an outcome.
 */
export function candidateProjectActivityTask(input: CandidateActivityTaskObservation): CandidateActivityTaskProjection {
    const keys = ["format", "projectId", "taskId", "taskRevision", "projectRevision", "state", "publicationPhase",
        "cancellation", "cancellationReason", "cancelCommandId", "reconcileCommandId", "refreshCommandId",
        "reviewAgainCommandId", "receiptId", "rollbackProven", "cleanupComplete", "progressBasisPoints"],
        row = exact(input, keys, "activity task observation"), state = row["state"], phase = row["publicationPhase"],
        cancellation = row["cancellation"];
    if (row["format"] !== "AXTASKOBS1" || typeof row["taskId"] !== "string" || !TOKEN.test(row["taskId"])
        || !["queued", "running", "cancel-requested", "committing", "succeeded", "failed", "cancelled", "unknown", "stale"]
            .includes(state as string)
        || !["before-publish", "publishing", "published", "unknown"].includes(phase as string)
        || !["available", "unavailable", "requested", "acknowledged"].includes(cancellation as string)
        || typeof row["rollbackProven"] !== "boolean"
        || row["cleanupComplete"] !== null && typeof row["cleanupComplete"] !== "boolean")
        throw new TypeError("activity task vocabulary is invalid");
    const projectId = stableId(row["projectId"], "project", "task Project ID"),
        receiptId = row["receiptId"] === null ? null : stableId(row["receiptId"], "receipt", "task receipt ID"),
        cancel = command(row["cancelCommandId"], "cancel command"), reconcile = command(row["reconcileCommandId"],
            "reconcile command"), refresh = command(row["refreshCommandId"], "refresh command"),
        reviewAgain = command(row["reviewAgainCommandId"], "review-again command"), cancellationReason = reason(row["cancellationReason"]),
        progress = row["progressBasisPoints"], taskState = state as CandidateActivityTaskProjection["state"];
    integer(row["taskRevision"], "task revision"); integer(row["projectRevision"], "Project revision");
    if (progress !== null && (!Number.isInteger(progress) || (progress as number) < 0 || (progress as number) > 10_000))
        throw new RangeError("task progress is invalid");
    const cancellableState = taskState === "queued" || taskState === "running";
    if ((cancellation === "available") !== (cancel !== null) || cancellation === "available"
        && (!cancellableState || phase !== "before-publish" || cancellationReason !== null)
        || cancellation !== "available" && cancel !== null
        || cancellation !== "available" && cancellationReason === null
        || taskState === "cancel-requested" && cancellation !== "requested"
        || taskState === "cancelled" && cancellation !== "acknowledged"
        || taskState !== "cancel-requested" && taskState !== "cancelled"
            && (cancellation === "requested" || cancellation === "acknowledged"))
        throw new TypeError("task cancellation authority is contradictory");
    const terminal = taskState === "succeeded" || taskState === "failed" || taskState === "cancelled";
    const invalidReconcile = taskState === "unknown" ? reconcile === null || refresh !== null || reviewAgain !== null
            : reconcile !== null,
        invalidRefresh = taskState === "stale" ? refresh === null || reviewAgain !== null : refresh !== null;
    if (taskState === "committing" && phase !== "publishing" || terminal && phase !== "published"
        || taskState === "unknown" && phase !== "unknown" || (terminal || taskState === "unknown") && receiptId === null
        || !terminal && taskState !== "unknown" && receiptId !== null || invalidReconcile || invalidRefresh
        || reviewAgain !== null && taskState !== "failed" && taskState !== "cancelled"
        || row["rollbackProven"] === true && taskState !== "failed"
        || row["cleanupComplete"] !== null && taskState !== "cancelled"
        || terminal && progress !== null && progress !== 10_000 || taskState === "queued" && progress !== null)
        throw new TypeError("task lifecycle authority is contradictory");
    const actions: CandidateActivityAction[] = [];
    if (cancel !== null) actions.push(action("cancel", cancel));
    if (reconcile !== null) actions.push(action("reconcile", reconcile));
    if (refresh !== null) actions.push(action("refresh", refresh));
    if (reviewAgain !== null) actions.push(action("review-retry", reviewAgain));
    if (receiptId !== null && taskState !== "unknown") actions.push(action("open-receipt", "task.open-receipt"));
    let statusText: string;
    if (taskState === "queued") statusText = "Waiting to start.";
    else if (taskState === "running") statusText = "In progress.";
    else if (taskState === "cancel-requested")
        statusText = "Cancellation requested. Axiom is waiting for a safe stopping point.";
    else if (taskState === "committing") statusText = "Finishing changes. This task can no longer be cancelled.";
    else if (taskState === "succeeded") statusText = "Completed.";
    else if (taskState === "failed") statusText = row["rollbackProven"]
        ? "Failed. No partial changes were published." : "Failed. Review the task details before trying again.";
    else if (taskState === "cancelled") statusText = row["cleanupComplete"] === true
        ? "Cancelled before changes were published." : row["cleanupComplete"] === false
            ? "Cancelled. Cleanup is still finishing." : "Cancelled. Cleanup status is unavailable.";
    else if (taskState === "unknown")
        statusText = "Axiom cannot confirm whether this task completed. Check its authoritative record before trying again.";
    else statusText = "This task view is out of date. Refresh it before taking action.";
    const result = Object.freeze({ format: "AXTASKPROJECTION1" as const, projectId, taskId: row["taskId"] as string,
        taskRevision: row["taskRevision"] as number, projectRevision: row["projectRevision"] as number, state: taskState,
        publicationPhase: phase as CandidateTaskPublicationPhase, statusText, receiptId,
        progressBasisPoints: progress as number | null, actions: Object.freeze(actions) });
    projections.add(result); return result;
}

export function candidateValidateActivityTaskProjection(value: CandidateActivityTaskProjection,
projectIdInput?: ProjectStableId): CandidateActivityTaskProjection {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value) || !projections.has(value))
        throw new TypeError("activity task projection is foreign");
    if (projectIdInput !== undefined && projectStableIdKey(value.projectId)
        !== projectStableIdKey(stableId(projectIdInput, "project", "expected Project ID")))
        throw new TypeError("activity task projection belongs to another Project");
    return value;
}
