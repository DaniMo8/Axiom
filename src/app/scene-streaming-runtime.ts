import type { SceneStreamingPlan } from "../project/scene-dependency-analysis.ts";
export interface SceneStreamingResource {
    readonly byteLength: number;
    readonly release: () => void;
}
export type SceneStreamingLoader = (assetEntryId: string) => Promise<SceneStreamingResource>;
export interface SceneStreamingRuntime {
    readonly assetCount: number;
    readonly retainedBytes: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface SceneStreamingReceipt {
    readonly generation: number;
    readonly acquired: readonly string[];
    readonly released: readonly string[];
    readonly retainedBytes: number;
}
interface State {
    loader: SceneStreamingLoader | null;
    assets: Map<string, SceneStreamingResource>;
    bytes: number;
    generation: number;
    busy: boolean;
    closed: boolean;
}
const states = new WeakMap<SceneStreamingRuntime, State>(), uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
function requireRuntime(owner: SceneStreamingRuntime): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("scene streaming runtime is unavailable");
    return state;
}
/** AX-STR-001 */
export function createSceneStreamingRuntime(loader: SceneStreamingLoader): SceneStreamingRuntime {
    if (typeof loader !== "function")
        throw new TypeError("scene streaming loader is invalid");
    const state: State = { loader, assets: new Map(), bytes: 0, generation: 0, busy: false, closed: false }, owner = Object.freeze(Object.defineProperties({}, {
        assetCount: { enumerable: true, get: () => state.closed ? 0 : state.assets.size },
        retainedBytes: { enumerable: true, get: () => state.closed ? 0 : state.bytes },
        generation: { enumerable: true, get: () => state.closed ? 0 : state.generation },
        closed: { enumerable: true, get: () => state.closed }
    })) as SceneStreamingRuntime;
    states.set(owner, state);
    return owner;
}
/** AX-STR-002 */
export async function applySceneStreamingPlan(owner: SceneStreamingRuntime, plan: SceneStreamingPlan): Promise<SceneStreamingReceipt> {
    const state = requireRuntime(owner);
    if (state.busy || !Object.isFrozen(plan) || !Object.isFrozen(plan.assetEntryIds)
        || plan.assetEntryIds.some(id => !uuid.test(id)) || new Set(plan.assetEntryIds).size !== plan.assetEntryIds.length
        || state.generation >= Number.MAX_SAFE_INTEGER)
        throw new RangeError("scene streaming plan application is invalid");
    state.busy = true;
    const desired = new Set(plan.assetEntryIds), acquired = new Map<string, SceneStreamingResource>();
    try {
        for (const entryId of plan.assetEntryIds)
            if (!state.assets.has(entryId)) {
                const resource = await state.loader!(entryId);
                if (state.closed || !Object.isFrozen(resource) || !Number.isSafeInteger(resource.byteLength)
                    || resource.byteLength < 0 || resource.byteLength > 1073741824 || typeof resource.release !== "function")
                    throw new TypeError("scene streaming resource is invalid");
                acquired.set(entryId, resource);
            }
        let bytes = state.bytes + [...acquired.values()].reduce((sum, resource) => sum + resource.byteLength, 0);
        if (!Number.isSafeInteger(bytes) || bytes > 1073741824)
            throw new RangeError("scene streaming byte budget is exceeded");
        const released = [...state.assets.keys()].filter(entryId => !desired.has(entryId)).sort();
        for (const [entryId, resource] of acquired)
            state.assets.set(entryId, resource);
        for (const entryId of released) {
            const resource = state.assets.get(entryId)!;
            state.assets.delete(entryId);
            bytes -= resource.byteLength;
            try {
                resource.release();
            }
            catch { /* Published residency remains coherent. */ }
        }
        state.bytes = bytes;
        state.generation += 1;
        return Object.freeze({ generation: state.generation, acquired: Object.freeze([...acquired.keys()]),
            released: Object.freeze(released), retainedBytes: bytes });
    }
    catch (error) {
        for (const resource of [...acquired.values()].reverse())
            try {
                resource.release();
            }
            catch { /* Keep original failure. */ }
        throw error;
    }
    finally {
        state.busy = false;
    }
}
/** AX-STR-003 */
export function destroySceneStreamingRuntime(owner: SceneStreamingRuntime): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner) || state.busy)
        throw new TypeError("scene streaming runtime is busy or foreign");
    if (state.closed)
        return;
    for (const resource of [...state.assets.values()].reverse())
        try {
            resource.release();
        }
        catch { /* Continue. */ }
    state.assets.clear();
    state.loader = null;
    state.bytes = 0;
    state.generation = 0;
    state.closed = true;
}
