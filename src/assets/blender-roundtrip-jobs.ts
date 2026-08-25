export type BlenderAssetOperation = "export-mesh" | "assemble-scene" | "rig" | "skin" | "animate" | "collision" | "lod" | "bake";
export interface BlenderCompatibilityLane {
    readonly available: boolean;
    readonly blenderVersion: string | null;
    readonly supportedOperations: readonly BlenderAssetOperation[];
    readonly message: string;
}
export interface BlenderRoundtripJob {
    readonly taskId: string;
    readonly assetId: string;
    readonly expectedGeneration: number;
    readonly operation: BlenderAssetOperation;
    readonly status: "queued" | "running" | "succeeded" | "failed" | "canceled";
    readonly message: string;
}
export interface BlenderRoundtripQueue { readonly revision: number; readonly jobCount: number; readonly closed: boolean; }
interface State { jobs: BlenderRoundtripJob[]; revision: number; closed: boolean; }
const states = new WeakMap<BlenderRoundtripQueue, State>(), ID = /^[0-9a-f]{32}$/u, TASK = /^[a-z0-9][a-z0-9._-]{7,63}$/u;
const operations: readonly BlenderAssetOperation[] = Object.freeze(["export-mesh", "assemble-scene", "rig", "skin", "animate",
    "collision", "lod", "bake"]);
function state(owner: BlenderRoundtripQueue): State {
    const value = states.get(owner); if (value === undefined || value.closed || !Object.isFrozen(owner))
        throw new TypeError("Blender job queue is closed or foreign"); return value;
}
/** AX-AST-149 */
export function inspectBlenderCompatibility(available: boolean, blenderVersion: string | null): BlenderCompatibilityLane {
    if (typeof available !== "boolean" || blenderVersion !== null && typeof blenderVersion !== "string")
        throw new TypeError("Blender compatibility input is invalid");
    const compatible = available && blenderVersion !== null && /^(?:4\.(?:[3-9]|\d{2,})|[5-9]\d*)\./u.test(blenderVersion);
    return Object.freeze({ available: compatible, blenderVersion, supportedOperations: compatible ? operations : Object.freeze([]),
        message: compatible ? `Blender ${blenderVersion} ready for governed Asset tasks.` : available
            ? "Blender 4.3 or newer is required; direct import and Axiom fallback editors remain available."
            : "Blender unavailable; use GLB/glTF import, blockouts, overrides, collider, rig mapping, and clip metadata." });
}
/** AX-AST-150 */
export function createBlenderRoundtripQueue(): BlenderRoundtripQueue {
    const value: State = { jobs: [], revision: 0, closed: false }, owner = Object.freeze(Object.defineProperties({}, {
        revision: { enumerable: true, get: () => value.closed ? 0 : value.revision },
        jobCount: { enumerable: true, get: () => value.closed ? 0 : value.jobs.length },
        closed: { enumerable: true, get: () => value.closed } })) as BlenderRoundtripQueue;
    states.set(owner, value); return owner;
}
/** AX-AST-151 */
export function enqueueBlenderRoundtripJobs(owner: BlenderRoundtripQueue, expectedRevision: number,
jobs: readonly Readonly<{ taskId: string; assetId: string; expectedGeneration: number; operation: BlenderAssetOperation }>[]): number {
    const value = state(owner);
    if (expectedRevision !== value.revision || !Array.isArray(jobs) || !Object.isFrozen(jobs) || jobs.length < 1 || jobs.length > 64)
        throw new RangeError("Blender batch is stale or invalid");
    const known = new Set(value.jobs.map(job => job.taskId)), additions: BlenderRoundtripJob[] = [];
    for (const job of jobs) {
        if (!Object.isFrozen(job) || !TASK.test(job.taskId) || known.has(job.taskId) || !ID.test(job.assetId)
            || !Number.isSafeInteger(job.expectedGeneration) || job.expectedGeneration < 0 || !operations.includes(job.operation))
            throw new RangeError("Blender job is invalid");
        known.add(job.taskId); additions.push(Object.freeze({ ...job, status: "queued", message: "Waiting for Blender bridge." }));
    }
    value.jobs.push(...additions); value.revision += 1; return value.revision;
}
/** AX-AST-152 */
export function transitionBlenderRoundtripJob(owner: BlenderRoundtripQueue, expectedRevision: number, taskId: string,
status: BlenderRoundtripJob["status"], message: string): number {
    const value = state(owner), index = value.jobs.findIndex(job => job.taskId === taskId);
    if (expectedRevision !== value.revision || index < 0 || !["running", "succeeded", "failed", "canceled"].includes(status)
        || typeof message !== "string" || message.length < 1 || message.length > 1024) throw new RangeError("Blender transition is invalid");
    const prior = value.jobs[index]!, allowed = prior.status === "queued" ? ["running", "failed", "canceled"]
        : prior.status === "running" ? ["succeeded", "failed", "canceled"] : [];
    if (!allowed.includes(status)) throw new RangeError("Blender transition is not allowed");
    value.jobs[index] = Object.freeze({ ...prior, status, message }); value.revision += 1; return value.revision;
}
/** AX-AST-153 */
export function copyBlenderRoundtripHistory(owner: BlenderRoundtripQueue): readonly BlenderRoundtripJob[] {
    return Object.freeze(state(owner).jobs.map(job => Object.freeze({ ...job })));
}
/** AX-AST-154 */
export function destroyBlenderRoundtripQueue(owner: BlenderRoundtripQueue): void {
    const value = states.get(owner); if (value === undefined || !Object.isFrozen(owner)) throw new TypeError("Blender job queue is foreign");
    if (value.closed) return; value.jobs.length = 0; value.closed = true;
}
