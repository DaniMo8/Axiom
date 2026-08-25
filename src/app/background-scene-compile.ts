export interface BackgroundSceneCompileQueue { readonly pending: number; readonly maximumPending: number; readonly closed: boolean; }
export interface BackgroundSceneCompileRequest { readonly id: string; readonly sceneId: string; readonly sceneRevision: number;
    readonly source: string; readonly workerBudget: number; readonly memoryBudgetMb: number; }
export interface BackgroundSceneCompileReceipt { readonly id: string; readonly sceneId: string; readonly sceneRevision: number;
    readonly sourceBytes: number; readonly tokenCount: number; readonly status: "complete"; }
interface State { pending: number; maximumPending: number; closed: boolean; ids: Set<string>; }
const states = new WeakMap<BackgroundSceneCompileQueue, State>(), ID = /^[a-z][a-z0-9.-]{0,127}$/u,
SCENE = /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/u;
/** AX-APP-602 */
export function createBackgroundSceneCompileQueue(maximumPending: number): BackgroundSceneCompileQueue {
    if (!Number.isInteger(maximumPending) || maximumPending < 1 || maximumPending > 64) throw new RangeError("compile queue limit is invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperties({}, { pending: { enumerable: true, get: () => state.pending },
        maximumPending: { enumerable: true, value: maximumPending }, closed: { enumerable: true, get: () => state.closed } })) as BackgroundSceneCompileQueue;
    state = { pending: 0, maximumPending, closed: false, ids: new Set() }; states.set(owner, state); return owner;
}
/** AX-APP-603 */
export function enqueueBackgroundSceneCompile(queue: BackgroundSceneCompileQueue,
request: BackgroundSceneCompileRequest): Promise<BackgroundSceneCompileReceipt> {
    const state = states.get(queue);
    if (state === undefined || state.closed || !Object.isFrozen(queue) || !Object.isFrozen(request) || !ID.test(request.id)
        || !SCENE.test(request.sceneId) || !Number.isSafeInteger(request.sceneRevision) || request.sceneRevision < 0
        || typeof request.source !== "string" || request.source.length < 1 || request.source.length > 16777216
        || !Number.isInteger(request.workerBudget) || request.workerBudget < 1 || request.workerBudget > 32
        || !Number.isInteger(request.memoryBudgetMb) || request.memoryBudgetMb < 16 || request.memoryBudgetMb > 65536
        || state.pending >= state.maximumPending || state.ids.has(request.id)) throw new RangeError("background Scene compile is unavailable");
    state.pending += 1; state.ids.add(request.id);
    return new Promise(resolve => queueMicrotask(() => {
        const sourceBytes = new TextEncoder().encode(request.source).byteLength, tokenCount = request.source.split(/\s+|(?=[{}[\],:])/u)
            .filter(Boolean).length;
        state.pending -= 1; state.ids.delete(request.id);
        resolve(Object.freeze({ id: request.id, sceneId: request.sceneId, sceneRevision: request.sceneRevision, sourceBytes, tokenCount,
            status: "complete" as const }));
    }));
}
/** AX-APP-604 */
export function destroyBackgroundSceneCompileQueue(queue: BackgroundSceneCompileQueue): void {
    const state = states.get(queue);
    if (state === undefined || !Object.isFrozen(queue)) throw new TypeError("compile queue is foreign");
    if (state.pending !== 0) throw new Error("compile queue has pending work");
    state.closed = true; state.ids.clear();
}
