import { projectStableIdKey, validateProjectStableId, type ProjectStableId }
    from "../../../../src/project/project-domain-identity.ts";
import { candidateAssetImportBrokerAdapter, type CandidateAssetImportTaskBroker,
    type CandidateAssetManagerCommitProof, type CandidateAssetProjectCommitProof }
    from "./asset-import-task-broker-candidate.ts";

export type CandidateAssetImportPhase = "created" | "reading-source" | "source-ready" | "checking-duplicate"
    | "preparing-manager" | "prepared" | "committing-project" | "project-committed" | "committing-manager"
    | "manager-committed" | "activating" | "succeeded" | "cancelled-before-publication"
    | "failed-before-publication" | "published-manager-rebuild-required" | "preparation-failed" | "unknown" | "stale";
export interface CandidateAssetImportTaskInput {
    readonly projectId: ProjectStableId; readonly projectRevision: number; readonly taskId: string;
    readonly taskIncarnation: number; readonly importIntentId: string; readonly sourceGeneration: number;
    readonly recipeId: string; readonly recipeRevision: number; readonly managerGeneration: number;
    readonly projectAssetId: string; readonly projectCommandId: string; readonly targetAssetId: string | null;
    readonly displayName: string; readonly kind: "model" | "image" | "animation" | "material" | "audio" | "scene";
    readonly mime: string; readonly declaredByteLength: number;
}
export interface CandidateAssetImportTaskObservation {
    readonly format: "AXASIMPTASKOBS1"; readonly projectId: ProjectStableId; readonly taskId: string;
    readonly taskIncarnation: number; readonly taskRevision: number; readonly phase: CandidateAssetImportPhase;
    readonly projectPublication: "not-published" | "published" | "unknown";
    readonly managerPublication: "not-published" | "published" | "rebuild-required" | "unknown";
    readonly cancellationRequested: boolean; readonly cancellable: boolean; readonly disabledReasonCode: string | null;
    readonly sourceKeyAssetId: string | null; readonly receiptId: ProjectStableId | null;
}
export interface CandidateAssetImportCancellationPreview {
    readonly format: "AXASIMPCANCELPREVIEW1"; readonly previewId: string; readonly taskId: string;
    readonly taskIncarnation: number; readonly taskRevision: number; readonly phase: CandidateAssetImportPhase;
}
export interface CandidateAssetImportTaskReceipt {
    readonly format: "AXASIMPTASKRECEIPT1"; readonly receiptId: ProjectStableId; readonly priorReceiptId: ProjectStableId | null;
    readonly taskId: string; readonly taskIncarnation: number; readonly taskRevision: number;
    readonly outcome: "project-published" | "manager-published" | "succeeded" | "cancelled-before-publication"
        | "failed-before-publication" | "failed-after-publication" | "unknown";
    readonly projectPublication: "not-published" | "published" | "unknown";
    readonly managerPublication: "not-published" | "published" | "rebuild-required" | "unknown";
    readonly reasonCode: string; readonly projectBeforeRevision: number; readonly projectResultRevision: number | null;
    readonly managerBeforeGeneration: number; readonly managerResultGeneration: number | null;
    readonly projectAssetId: string; readonly sourceKeyAssetId: string | null; readonly sourceHash: string | null;
    readonly artifactKey: string | null; readonly checkpointReceiptId: string | null; readonly cleanupComplete: boolean | null;
    readonly limitations: readonly string[];
}
export interface CandidateAssetImportTaskAuthority {
    readonly projectId: ProjectStableId; readonly taskCount: number; readonly generation: number; readonly closed: boolean;
}
interface TaskState {
    readonly input: CandidateAssetImportTaskInput; revision: number; phase: CandidateAssetImportPhase;
    projectPublication: "not-published" | "published" | "unknown";
    managerPublication: "not-published" | "published" | "rebuild-required" | "unknown";
    cancellationRequested: boolean; prepared: boolean; running: boolean; abortController: AbortController | null;
    sourceDigest: string | null; projectProof: CandidateAssetProjectCommitProof | null;
    managerProof: CandidateAssetManagerCommitProof | null; receiptId: ProjectStableId | null; receiptSerial: number;
}
interface AuthorityState { projectId: ProjectStableId; broker: CandidateAssetImportTaskBroker | null;
    tasks: Map<string, TaskState>; previews: Map<string, CandidateAssetImportCancellationPreview>;
    consumed: Set<string>; receipts: Map<string, CandidateAssetImportTaskReceipt>; generation: number; closed: boolean; }
const authorities = new WeakMap<CandidateAssetImportTaskAuthority, AuthorityState>(),
    previews = new WeakMap<CandidateAssetImportCancellationPreview, CandidateAssetImportTaskAuthority>(), TOKEN = /^[a-z][a-z0-9]*(?:[.:-][a-z0-9]+){0,15}$/u,
    UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u,
    ASSET = /^[0-9a-f]{32}$/u, HASH = /^[0-9a-f]{64}$/u;

function exact(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value) || Object.getPrototypeOf(value) !== Object.prototype
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) throw new TypeError(label + " is invalid");
    const descriptors = Object.getOwnPropertyDescriptors(value), output: Record<string, unknown> = Object.create(null);
    for (const key of keys) { const descriptor = descriptors[key];
        if (descriptor === undefined || !("value" in descriptor) || descriptor.get !== undefined || descriptor.set !== undefined
            || descriptor.writable || descriptor.configurable || !descriptor.enumerable) throw new TypeError(label + " is invalid");
        output[key] = descriptor.value;
    } return output;
}
function uint(value: unknown, label: string): number {
    if (!Number.isSafeInteger(value) || (value as number) < 0 || (value as number) > 0xffff_ffff) throw new RangeError(label + " is invalid");
    return value as number;
}
function stableId(value: unknown, kind: "project" | "receipt", label: string): ProjectStableId {
    const row = exact(value, ["kind", "value"], label), result = validateProjectStableId(Object.freeze({ kind: row["kind"], value: row["value"] }));
    if (result.kind !== kind) throw new TypeError(label + " has wrong kind"); return result;
}
function safeText(value: unknown, maximum: number, label: string): string {
    if (typeof value !== "string" || value.length < 1 || value.length > maximum || value.trim() !== value
        || value !== value.normalize("NFC") || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value)
        || /[a-z]:\\|\/users\/|\/home\//iu.test(value)) throw new TypeError(label + " is unsafe"); return value;
}
function ownProjectProof(value: unknown): CandidateAssetProjectCommitProof {
    const row = exact(value, ["projectResultRevision", "checkpointReceiptId", "blobDigest"], "Project commit proof");
    if (typeof row["checkpointReceiptId"] !== "string" || !UUID.test(row["checkpointReceiptId"] as string)
        || typeof row["blobDigest"] !== "string" || !HASH.test(row["blobDigest"] as string)) throw new TypeError("Project commit proof is invalid");
    return Object.freeze({ projectResultRevision: uint(row["projectResultRevision"], "Project result revision"),
        checkpointReceiptId: row["checkpointReceiptId"] as string, blobDigest: row["blobDigest"] as string });
}
function ownManagerProof(value: unknown): CandidateAssetManagerCommitProof {
    const row = exact(value, ["managerResultGeneration", "sourceKeyAssetId", "sourceHash", "artifactKey", "replaced"], "manager commit proof");
    if (typeof row["sourceKeyAssetId"] !== "string" || !ASSET.test(row["sourceKeyAssetId"] as string)
        || typeof row["sourceHash"] !== "string" || !HASH.test(row["sourceHash"] as string)
        || typeof row["artifactKey"] !== "string" || !HASH.test(row["artifactKey"] as string)
        || typeof row["replaced"] !== "boolean") throw new TypeError("manager commit proof is invalid");
    return Object.freeze({ managerResultGeneration: uint(row["managerResultGeneration"], "manager result generation"),
        sourceKeyAssetId: row["sourceKeyAssetId"] as string, sourceHash: row["sourceHash"] as string,
        artifactKey: row["artifactKey"] as string, replaced: row["replaced"] as boolean });
}
function ownInput(value: CandidateAssetImportTaskInput, projectId: ProjectStableId): CandidateAssetImportTaskInput {
    const keys = ["projectId", "projectRevision", "taskId", "taskIncarnation", "importIntentId", "sourceGeneration",
        "recipeId", "recipeRevision", "managerGeneration", "projectAssetId", "projectCommandId", "targetAssetId",
        "displayName", "kind", "mime", "declaredByteLength"],
        row = exact(value, keys, "Asset import task input"),
        ownedProject = stableId(row["projectId"], "project", "task Project ID");
    if (projectStableIdKey(ownedProject) !== projectStableIdKey(projectId) || typeof row["taskId"] !== "string" || !TOKEN.test(row["taskId"])
        || typeof row["importIntentId"] !== "string" || !UUID.test(row["importIntentId"] as string)
        || typeof row["recipeId"] !== "string" || !TOKEN.test(row["recipeId"] as string)
        || typeof row["projectAssetId"] !== "string" || !UUID.test(row["projectAssetId"] as string)
        || typeof row["projectCommandId"] !== "string" || !UUID.test(row["projectCommandId"] as string)
        || row["targetAssetId"] !== null && (typeof row["targetAssetId"] !== "string" || !ASSET.test(row["targetAssetId"] as string))
        || !["model", "image", "animation", "material", "audio", "scene"].includes(row["kind"] as string)
        || typeof row["mime"] !== "string" || !/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/u.test(row["mime"] as string))
        throw new TypeError("Asset import task authority is invalid");
    const displayName = safeText(row["displayName"], 128, "Asset display name");
    return Object.freeze({ projectId: ownedProject, projectRevision: uint(row["projectRevision"], "Project revision"),
        taskId: row["taskId"] as string, taskIncarnation: uint(row["taskIncarnation"], "task incarnation"),
        importIntentId: row["importIntentId"] as string, sourceGeneration: uint(row["sourceGeneration"], "source generation"),
        recipeId: row["recipeId"] as string, recipeRevision: uint(row["recipeRevision"], "recipe revision"),
        managerGeneration: uint(row["managerGeneration"], "manager generation"), projectAssetId: row["projectAssetId"] as string,
        projectCommandId: row["projectCommandId"] as string, targetAssetId: row["targetAssetId"] as string | null,
        displayName, kind: row["kind"] as CandidateAssetImportTaskInput["kind"], mime: row["mime"] as string,
        declaredByteLength: uint(row["declaredByteLength"], "declared byte length") });
}
function requireAuthority(owner: CandidateAssetImportTaskAuthority): AuthorityState { const state = authorities.get(owner);
    if (state === undefined || state.closed || state.broker === null || !Object.isFrozen(owner))
        throw new TypeError("Asset import task authority is closed or foreign");
    return state; }
function transition(state: AuthorityState, task: TaskState, phase: CandidateAssetImportPhase): void {
    if (task.revision === 0xffff_ffff || state.generation === 0xffff_ffff) throw new RangeError("Asset import task generation is exhausted");
    task.phase = phase; task.revision++; state.generation++;
}
function receiptStableId(input: CandidateAssetImportTaskInput, serial: number): ProjectStableId {
    const tail = (BigInt(input.taskIncarnation) * 4096n + BigInt(serial)).toString(16).padStart(12, "0").slice(-12);
    return validateProjectStableId(Object.freeze({ kind: "receipt", value: `01890f72-7b2c-7cc8-98c4-${tail}` }));
}
function publishReceipt(state: AuthorityState, task: TaskState, outcome: CandidateAssetImportTaskReceipt["outcome"], reasonCode: string,
cleanupComplete: boolean | null): CandidateAssetImportTaskReceipt {
    if (task.receiptSerial >= 64) throw new RangeError("Asset import receipt chain capacity exceeded");
    const receiptId = receiptStableId(task.input, ++task.receiptSerial), receipt = Object.freeze({ format: "AXASIMPTASKRECEIPT1" as const,
        receiptId, priorReceiptId: task.receiptId, taskId: task.input.taskId, taskIncarnation: task.input.taskIncarnation,
        taskRevision: task.revision, outcome, projectPublication: task.projectPublication, managerPublication: task.managerPublication,
        reasonCode, projectBeforeRevision: task.input.projectRevision, projectResultRevision: task.projectProof?.projectResultRevision ?? null,
        managerBeforeGeneration: task.input.managerGeneration, managerResultGeneration: task.managerProof?.managerResultGeneration ?? null,
        projectAssetId: task.input.projectAssetId, sourceKeyAssetId: task.managerProof?.sourceKeyAssetId ?? null,
        sourceHash: task.managerProof?.sourceHash ?? null, artifactKey: task.managerProof?.artifactKey ?? null,
        checkpointReceiptId: task.projectProof?.checkpointReceiptId ?? null, cleanupComplete,
        limitations: Object.freeze(task.projectPublication === "published" ? ["DOES_NOT_ROLLBACK_PUBLISHED_ASSET"] : ["SOURCE_BYTES_UNCHANGED"]) });
    task.receiptId = receiptId; state.receipts.set(projectStableIdKey(receiptId), receipt); return receipt;
}
function cancellable(task: TaskState): boolean { return !task.cancellationRequested && task.projectPublication === "not-published"
    && ["reading-source", "source-ready", "checking-duplicate", "preparing-manager", "prepared", "committing-project"].includes(task.phase); }

export function candidateCreateAssetImportTaskAuthority(projectIdInput: ProjectStableId,
broker: CandidateAssetImportTaskBroker): CandidateAssetImportTaskAuthority {
    const projectId = stableId(projectIdInput, "project", "authority Project ID"), state: AuthorityState = { projectId, broker,
        tasks: new Map(), previews: new Map(), consumed: new Set(), receipts: new Map(), generation: 0, closed: false },
        owner = Object.freeze(Object.defineProperties({}, { projectId: { enumerable: true, get: () => state.projectId },
            taskCount: { enumerable: true, get: () => state.tasks.size }, generation: { enumerable: true, get: () => state.generation },
            closed: { enumerable: true, get: () => state.closed } })) as CandidateAssetImportTaskAuthority;
    authorities.set(owner, state); return owner;
}
export function candidateCreateAssetImportTask(owner: CandidateAssetImportTaskAuthority,
inputValue: CandidateAssetImportTaskInput): CandidateAssetImportTaskObservation {
    const state = requireAuthority(owner); if (state.tasks.size >= 4096) throw new RangeError("Asset import task capacity exceeded");
    const input = ownInput(inputValue, state.projectId);
    if (state.tasks.has(input.taskId) || [...state.tasks.values()].some(task => task.input.taskIncarnation === input.taskIncarnation))
        throw new Error("Asset import task identity already exists");
    candidateAssetImportBrokerAdapter(state.broker!, input.taskId);
    state.tasks.set(input.taskId, { input, revision: 0, phase: "created", projectPublication: "not-published",
        managerPublication: "not-published", cancellationRequested: false, prepared: false, running: false,
        abortController: null, sourceDigest: null, projectProof: null, managerProof: null, receiptId: null, receiptSerial: 0 });
    state.generation++; return candidateObserveAssetImportTask(owner, input.taskId, input.taskIncarnation);
}
export function candidateObserveAssetImportTask(owner: CandidateAssetImportTaskAuthority, taskId: string,
taskIncarnation: number): CandidateAssetImportTaskObservation {
    const state = requireAuthority(owner), task = state.tasks.get(taskId);
    if (task === undefined || task.input.taskIncarnation !== taskIncarnation) throw new TypeError("Asset import task is unavailable");
    const canCancel = cancellable(task), reason = canCancel ? null : task.cancellationRequested ? "CANCEL_ALREADY_REQUESTED"
        : task.projectPublication === "published" ? "ASSET_ALREADY_PUBLISHED" : "TASK_NOT_CANCELLABLE";
    return Object.freeze({ format: "AXASIMPTASKOBS1", projectId: task.input.projectId, taskId, taskIncarnation,
        taskRevision: task.revision, phase: task.phase, projectPublication: task.projectPublication,
        managerPublication: task.managerPublication, cancellationRequested: task.cancellationRequested,
        cancellable: canCancel, disabledReasonCode: reason, sourceKeyAssetId: task.managerProof?.sourceKeyAssetId ?? null,
        receiptId: task.receiptId });
}
async function cancelBeforePublication(state: AuthorityState, task: TaskState, reason: string): Promise<void> {
    let cleanup = true;
    if (task.prepared) { try { cleanup = candidateAssetImportBrokerAdapter(state.broker!, task.input.taskId).abortPrepared(); }
        catch { cleanup = false; } task.prepared = false; }
    if (cleanup && candidateAssetImportBrokerAdapter(state.broker!, task.input.taskId).observeProject() === "not-published") {
        task.projectPublication = "not-published"; transition(state, task, "cancelled-before-publication");
        publishReceipt(state, task, "cancelled-before-publication", reason, true);
    } else { task.projectPublication = cleanup ? "unknown" : task.projectPublication; transition(state, task, "unknown");
        publishReceipt(state, task, "unknown", "CANCELLATION_OUTCOME_UNKNOWN", cleanup); }
}
export async function candidateRunAssetImportTask(owner: CandidateAssetImportTaskAuthority, taskId: string,
taskIncarnation: number): Promise<CandidateAssetImportTaskObservation> {
    const state = requireAuthority(owner), task = state.tasks.get(taskId);
    if (task === undefined || task.input.taskIncarnation !== taskIncarnation || task.phase !== "created" || task.running)
        throw new Error("Asset import task cannot run");
    const adapter = candidateAssetImportBrokerAdapter(state.broker!, taskId); task.running = true;
    try {
        transition(state, task, "reading-source"); const source = await adapter.readSource();
        if (!Object.isFrozen(source) || !HASH.test(source.sourceEvidenceDigest) || source.byteLength !== task.input.declaredByteLength)
            throw new TypeError("SOURCE_EVIDENCE_INVALID");
        task.sourceDigest = source.sourceEvidenceDigest;
        if (task.cancellationRequested) {
            await cancelBeforePublication(state, task, "CANCELLED_AFTER_SOURCE_READ");
            return candidateObserveAssetImportTask(owner, taskId, taskIncarnation); }
        transition(state, task, "source-ready"); transition(state, task, "checking-duplicate"); await adapter.checkDuplicate(task.sourceDigest);
        if (task.cancellationRequested) {
            await cancelBeforePublication(state, task, "CANCELLED_AFTER_DUPLICATE_CHECK");
            return candidateObserveAssetImportTask(owner, taskId, taskIncarnation); }
        transition(state, task, "preparing-manager"); await adapter.prepareManager(); task.prepared = true;
        if (task.cancellationRequested) {
            await cancelBeforePublication(state, task, "CANCELLED_AFTER_PREPARE");
            return candidateObserveAssetImportTask(owner, taskId, taskIncarnation); }
        transition(state, task, "prepared"); await adapter.awaitProjectCommitPermission();
        if (task.cancellationRequested) {
            await cancelBeforePublication(state, task, "PREPARED_IMPORT_DISCARDED");
            return candidateObserveAssetImportTask(owner, taskId, taskIncarnation); }
        transition(state, task, "committing-project"); task.abortController = new AbortController();
        try { task.projectProof = ownProjectProof(await adapter.commitProject(task.abortController.signal)); task.projectPublication = "published"; }
        catch {
            const evidence = adapter.observeProject();
            if (evidence === "published") task.projectPublication = "published";
            else if (evidence === "not-published") { task.projectPublication = "not-published"; await cancelBeforePublication(state, task,
                task.cancellationRequested ? "PROJECT_CANCELLED" : "PROJECT_COMMIT_FAILED");
            return candidateObserveAssetImportTask(owner, taskId, taskIncarnation); }
            else { task.projectPublication = "unknown"; transition(state, task, "unknown"); publishReceipt(state, task, "unknown",
                "PROJECT_COMMIT_UNKNOWN", null); return candidateObserveAssetImportTask(owner, taskId, taskIncarnation); }
        }
        transition(state, task, "project-committed"); publishReceipt(state, task, "project-published", "PROJECT_PUBLISHED", null);
        transition(state, task, "committing-manager");
        try { task.managerProof = ownManagerProof(adapter.commitManager()); task.prepared = false; task.managerPublication = "published"; }
        catch { task.prepared = false; task.managerPublication = "rebuild-required"; transition(state, task, "published-manager-rebuild-required");
            publishReceipt(state, task, "failed-after-publication", "MANAGER_REBUILD_REQUIRED", null);
            return candidateObserveAssetImportTask(owner, taskId, taskIncarnation); }
        transition(state, task, "manager-committed"); publishReceipt(state, task, "manager-published", "MANAGER_PUBLISHED", null);
        transition(state, task, "activating");
        try { const activation = await adapter.activate(); if (!Object.isFrozen(activation) || !Number.isInteger(activation.productCount)
                || activation.productCount < 0 || activation.productCount > 4096) throw new TypeError("ACTIVATION_PROOF_INVALID"); }
        catch { transition(state, task, "preparation-failed"); publishReceipt(state, task, "failed-after-publication",
            "PREPARATION_FAILED", null); return candidateObserveAssetImportTask(owner, taskId, taskIncarnation); }
        transition(state, task, "succeeded"); publishReceipt(state, task, "succeeded", "IMPORT_SUCCEEDED", true);
        return candidateObserveAssetImportTask(owner, taskId, taskIncarnation);
    } catch {
        if (task.projectPublication === "published") { task.managerPublication = task.managerPublication === "published" ? "published" : "rebuild-required";
            transition(state, task, task.managerPublication === "published" ? "preparation-failed" : "published-manager-rebuild-required");
            publishReceipt(state, task, "failed-after-publication", "PRIVATE_STAGE_FAILED_AFTER_PUBLICATION", null); }
        else { let cleanup = true;
            if (task.prepared) { try { cleanup = adapter.abortPrepared(); } catch { cleanup = false; } task.prepared = false; }
            const evidence = adapter.observeProject();
            if (cleanup && evidence === "not-published") { task.projectPublication = "not-published";
                transition(state, task, "failed-before-publication");
                publishReceipt(state, task, "failed-before-publication", "PRIVATE_STAGE_FAILED", true); }
            else { task.projectPublication = evidence; transition(state, task, "unknown");
                publishReceipt(state, task, "unknown", "PRIVATE_STAGE_OUTCOME_UNKNOWN", cleanup); } }
        return candidateObserveAssetImportTask(owner, taskId, taskIncarnation);
    } finally { task.running = false; task.abortController = null; }
}
export function candidatePreviewAssetImportCancellation(owner: CandidateAssetImportTaskAuthority, taskId: string,
taskIncarnation: number): CandidateAssetImportCancellationPreview {
    const state = requireAuthority(owner), task = state.tasks.get(taskId);
    if (task === undefined || task.input.taskIncarnation !== taskIncarnation || !cancellable(task)) throw new Error("Asset import task is not cancellable");
    if (state.previews.size >= 1024) throw new RangeError("Asset import cancellation preview capacity exceeded");
    const preview = Object.freeze({ format: "AXASIMPCANCELPREVIEW1" as const,
        previewId: `${taskId}:cancel:${task.revision}`, taskId, taskIncarnation, taskRevision: task.revision, phase: task.phase });
    state.previews.set(preview.previewId, preview); previews.set(preview, owner); return preview;
}
export function candidateCancelAssetImportTask(owner: CandidateAssetImportTaskAuthority,
preview: CandidateAssetImportCancellationPreview): CandidateAssetImportTaskObservation {
    const state = requireAuthority(owner);
    if (previews.get(preview) !== owner || state.previews.get(preview.previewId) !== preview || state.consumed.has(preview.previewId))
        throw new TypeError("Asset import cancellation preview is foreign or consumed");
    state.previews.delete(preview.previewId); state.consumed.add(preview.previewId);
    const task = state.tasks.get(preview.taskId);
    if (task === undefined || task.input.taskIncarnation !== preview.taskIncarnation || task.revision !== preview.taskRevision
        || task.phase !== preview.phase || !cancellable(task)) return task === undefined
            ? (() => { throw new Error("Asset import cancellation target is unavailable"); })()
            : candidateObserveAssetImportTask(owner, task.input.taskId, task.input.taskIncarnation);
    task.cancellationRequested = true; transition(state, task, task.phase);
    if (task.phase === "committing-project") task.abortController?.abort();
    return candidateObserveAssetImportTask(owner, task.input.taskId, task.input.taskIncarnation);
}
export function candidateReconcileAssetImportTask(owner: CandidateAssetImportTaskAuthority, taskId: string,
taskIncarnation: number, expectedTaskRevision: number): CandidateAssetImportTaskObservation {
    const state = requireAuthority(owner), task = state.tasks.get(taskId);
    if (task === undefined || task.input.taskIncarnation !== taskIncarnation || task.revision !== expectedTaskRevision)
        throw new Error("Asset import reconciliation target is stale");
    if (task.phase !== "unknown") return candidateObserveAssetImportTask(owner, taskId, taskIncarnation);
    const evidence = candidateAssetImportBrokerAdapter(state.broker!, taskId).observeProject();
    if (evidence === "published") { task.projectPublication = "published"; task.managerPublication = "rebuild-required";
        transition(state, task, "published-manager-rebuild-required");
        publishReceipt(state, task, "failed-after-publication", "RECONCILED_PROJECT_PUBLISHED", null); }
    else {
        if (task.receiptSerial >= 64) throw new RangeError("Asset import receipt chain capacity exceeded");
        task.projectPublication = evidence; transition(state, task, "unknown");
        publishReceipt(state, task, "unknown", evidence === "not-published" ? "RECONCILE_ABORT_PROOF_MISSING" : "RECONCILE_UNRESOLVED", null);
    }
    return candidateObserveAssetImportTask(owner, taskId, taskIncarnation);
}
export function candidateReadAssetImportTaskReceipt(owner: CandidateAssetImportTaskAuthority,
receiptIdInput: ProjectStableId): CandidateAssetImportTaskReceipt | null {
    const state = requireAuthority(owner), receiptId = stableId(receiptIdInput, "receipt", "Asset import receipt ID");
    return state.receipts.get(projectStableIdKey(receiptId)) ?? null;
}
export function candidateDestroyAssetImportTaskAuthority(owner: CandidateAssetImportTaskAuthority): void {
    const state = authorities.get(owner); if (state === undefined || !Object.isFrozen(owner)) throw new TypeError("Asset import task authority is foreign");
    if (state.closed) return; state.previews.clear(); state.consumed.clear(); state.broker = null; state.closed = true;
}
