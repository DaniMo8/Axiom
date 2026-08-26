export type BlenderQueueStatus = "queued" | "leased" | "cancel-requested" | "succeeded" | "failed" | "timed-out";
export interface BlenderQueueRecord { readonly taskId: string; readonly assetId: string; readonly generation: number;
    readonly attempt: number; readonly status: BlenderQueueStatus; readonly leaseOwner: string | null; readonly leaseExpiresAt: number | null;
    readonly message: string; }
export interface BlenderAuthoringQueue { readonly revision: number; readonly closed: boolean; }
type State = { revision: number; closed: boolean; records: BlenderQueueRecord[] };
const states = new WeakMap<BlenderAuthoringQueue, State>(), ID = /^[0-9a-f]{32}$/u, TOKEN = /^[A-Za-z0-9._-]{8,128}$/u;
function requireQueue(owner: BlenderAuthoringQueue): State {
    const state = states.get(owner);
    if (!Object.isFrozen(owner) || state === undefined || state.closed) throw new TypeError("Blender queue is closed or foreign");
    return state;
}
function ownRecord(value: BlenderQueueRecord): BlenderQueueRecord {
    if (!Object.isFrozen(value) || !TOKEN.test(value.taskId) || !ID.test(value.assetId) || !Number.isSafeInteger(value.generation)
        || value.generation < 0 || !Number.isSafeInteger(value.attempt) || value.attempt < 1 || value.attempt > 100
        || !["queued", "leased", "cancel-requested", "succeeded", "failed", "timed-out"].includes(value.status)
        || value.leaseOwner !== null && !TOKEN.test(value.leaseOwner) || value.leaseExpiresAt !== null
            && (!Number.isSafeInteger(value.leaseExpiresAt) || value.leaseExpiresAt < 0)
        || typeof value.message !== "string" || value.message.length > 1024) throw new RangeError("Blender queue record is invalid");
    if ((value.status === "leased" || value.status === "cancel-requested") !== (value.leaseOwner !== null && value.leaseExpiresAt !== null))
        throw new RangeError("Blender queue lease state is inconsistent");
    return Object.freeze({ ...value });
}
/** AX-AST-174 */
export function createDurableBlenderQueue(records: readonly BlenderQueueRecord[] = Object.freeze([])): BlenderAuthoringQueue {
    if (!Object.isFrozen(records) || records.length > 10_000) throw new RangeError("Blender queue snapshot is invalid");
    const owned = records.map(ownRecord), ids = new Set(owned.map(value => value.taskId));
    if (ids.size !== owned.length) throw new RangeError("Blender queue task identity is duplicated");
    const state: State = { revision: 0, closed: false, records: owned }, owner = Object.freeze(Object.defineProperties({}, {
        revision: { enumerable: true, get: () => state.closed ? 0 : state.revision }, closed: { enumerable: true, get: () => state.closed }
    })) as BlenderAuthoringQueue; states.set(owner, state); return owner;
}
/** AX-AST-175 */
export function enqueueDurableBlenderTask(owner: BlenderAuthoringQueue, expectedRevision: number,
record: Readonly<{ taskId: string; assetId: string; generation: number }>): number {
    const state = requireQueue(owner); if (state.revision !== expectedRevision || !Object.isFrozen(record)
        || state.records.some(value => value.taskId === record.taskId)) throw new RangeError("Blender queue enqueue is stale or duplicate");
    state.records.push(ownRecord(Object.freeze({ ...record, attempt: 1, status: "queued", leaseOwner: null,
        leaseExpiresAt: null, message: "Waiting for a Blender worker." }))); return ++state.revision;
}
/** AX-AST-176 */
export function leaseDurableBlenderTask(owner: BlenderAuthoringQueue, expectedRevision: number, workerId: string,
now: number, leaseMilliseconds: number): BlenderQueueRecord | null {
    const state = requireQueue(owner); if (state.revision !== expectedRevision || !TOKEN.test(workerId) || !Number.isSafeInteger(now)
        || !Number.isSafeInteger(leaseMilliseconds) || leaseMilliseconds < 1_000 || leaseMilliseconds > 900_000)
        throw new RangeError("Blender queue lease request is invalid");
    const index = state.records.findIndex(value => value.status === "queued"); if (index < 0) return null;
    state.records[index] = ownRecord(Object.freeze({ ...state.records[index]!, status: "leased", leaseOwner: workerId,
        leaseExpiresAt: now + leaseMilliseconds, message: "Running in a private Blender worker." })); state.revision += 1;
    return state.records[index]!;
}
/** AX-AST-177 */
export function requestDurableBlenderCancellation(owner: BlenderAuthoringQueue, expectedRevision: number, taskId: string): number {
    const state = requireQueue(owner), index = state.records.findIndex(value => value.taskId === taskId);
    if (state.revision !== expectedRevision || index < 0 || !["queued", "leased"].includes(state.records[index]!.status))
        throw new RangeError("Blender cancellation is stale or unavailable");
    const prior = state.records[index]!; state.records[index] = ownRecord(prior.status === "queued"
        ? Object.freeze({ ...prior, status: "failed", message: "Canceled before worker lease." })
        : Object.freeze({ ...prior, status: "cancel-requested", message: "Cancellation requested; awaiting worker acknowledgement." }));
    return ++state.revision;
}
/** AX-AST-178 */
export function settleDurableBlenderTask(owner: BlenderAuthoringQueue, expectedRevision: number, taskId: string,
workerId: string, outcome: "succeeded" | "failed", message: string): number {
    const state = requireQueue(owner), index = state.records.findIndex(value => value.taskId === taskId), prior = state.records[index]!;
    if (state.revision !== expectedRevision || index < 0 || !["leased", "cancel-requested"].includes(prior.status)
        || prior.leaseOwner !== workerId || typeof message !== "string" || message.length < 1 || message.length > 1024)
        throw new RangeError("Blender queue settlement is invalid");
    const status = prior.status === "cancel-requested" ? "failed" : outcome;
    state.records[index] = ownRecord(Object.freeze({ ...prior, status, leaseOwner: null, leaseExpiresAt: null, message }));
    return ++state.revision;
}
/** AX-AST-179 */
export function recoverDurableBlenderQueue(owner: BlenderAuthoringQueue, expectedRevision: number, now: number): number {
    const state = requireQueue(owner);
    if (state.revision !== expectedRevision || !Number.isSafeInteger(now)) throw new RangeError("Blender recovery is invalid");
    let changed = false; state.records = state.records.map(value => {
        if (!["leased", "cancel-requested"].includes(value.status) || value.leaseExpiresAt! > now) return value;
        changed = true; return ownRecord(Object.freeze({ ...value, status: "timed-out", leaseOwner: null, leaseExpiresAt: null,
            message: "Worker lease expired; review before retry." }));
    }); if (changed) state.revision += 1; return state.revision;
}
/** AX-AST-180 */
export function retryDurableBlenderTask(owner: BlenderAuthoringQueue, expectedRevision: number, taskId: string, reviewed: true): number {
    const state = requireQueue(owner), index = state.records.findIndex(value => value.taskId === taskId), prior = state.records[index]!;
    if (state.revision !== expectedRevision || index < 0 || reviewed !== true || !["failed", "timed-out"].includes(prior.status))
        throw new RangeError("Blender retry requires reviewed terminal work");
    state.records[index] = ownRecord(Object.freeze({ ...prior, attempt: prior.attempt + 1, status: "queued", leaseOwner: null,
        leaseExpiresAt: null, message: "Reviewed retry waiting for a Blender worker." })); return ++state.revision;
}
/** AX-AST-181 */
export function copyDurableBlenderQueue(owner: BlenderAuthoringQueue): readonly BlenderQueueRecord[] {
    return Object.freeze(requireQueue(owner).records.map(value => Object.freeze({ ...value })));
}
