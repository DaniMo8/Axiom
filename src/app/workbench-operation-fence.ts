export interface WorkbenchOperationLease {
    readonly operation: number;
    readonly id: string;
}
export interface WorkbenchOperationReceipt extends WorkbenchOperationLease {
    readonly outcome: "complete" | "failed";
}
export interface WorkbenchOperationSnapshot {
    readonly busy: boolean;
    readonly operation: number;
    readonly id: string | null;
}
export interface WorkbenchOperationFence {
    readonly busy: boolean;
    readonly closed: boolean;
}
interface State {
    operation: number;
    active: WorkbenchOperationLease | null;
    listeners: Set<(value: WorkbenchOperationSnapshot) => void>;
    closed: boolean;
}
const states = new WeakMap<WorkbenchOperationFence, State>(), id = /^[a-z][a-z0-9.-]{0,63}$/u;
function requireFence(fence: WorkbenchOperationFence): State {
    const state = states.get(fence);
    if (state === undefined || state.closed || !Object.isFrozen(fence))
        throw new TypeError("Operation fence is closed or foreign");
    return state;
}
function publish(state: State): void {
    const snapshot = Object.freeze({ busy: state.active !== null, operation: state.operation,
        id: state.active?.id ?? null });
    for (const listener of state.listeners)
        listener(snapshot);
}
/** AX-APP-308 */
export function createWorkbenchOperationFence(): WorkbenchOperationFence {
    const state: State = { operation: 0, active: null,
        listeners: new Set(), closed: false }, facade = Object.freeze(Object.defineProperties({}, { busy: { enumerable: true,
            get: () => state.active !== null }, closed: { enumerable: true, get: () => state.closed } })) as WorkbenchOperationFence;
    states.set(facade, state);
    return facade;
}
/** AX-APP-309 */
export function acquireWorkbenchOperation(fence: WorkbenchOperationFence, operationId: string): WorkbenchOperationLease | null {
    const state = requireFence(fence);
    if (!id.test(operationId))
        throw new RangeError("Operation ID is invalid");
    if (state.active !== null)
        return null;
    if (state.operation === Number.MAX_SAFE_INTEGER)
        throw new RangeError("Operation sequence is exhausted");
    const lease = Object.freeze({ operation: ++state.operation, id: operationId });
    state.active = lease;
    publish(state);
    return lease;
}
/** AX-APP-310 */
export function releaseWorkbenchOperation(fence:
WorkbenchOperationFence, lease: WorkbenchOperationLease, outcome: "complete" | "failed"): WorkbenchOperationReceipt {
    const state = requireFence(fence);
    if (state.active !== lease || !Object.isFrozen(lease)
        || outcome !== "complete" && outcome !== "failed")
        throw new TypeError("Operation lease is stale or foreign");
    state.active = null;
    const receipt = Object.freeze({ ...lease, outcome });
    publish(state);
    return receipt;
}
/** AX-APP-311 */
export function subscribeWorkbenchOperationFence(fence: WorkbenchOperationFence, listener: (value: WorkbenchOperationSnapshot) => void): () => void {
    const state = requireFence(fence);
    if (typeof listener !== "function")
        throw new TypeError("Operation listener is invalid");
    state.listeners.add(listener);
    listener(Object.freeze({ busy: state.active !== null, operation: state.operation,
        id: state.active?.id ?? null }));
    let active = true;
    return () => {
        if (active) {
            state.listeners.delete(listener);
            active = false;
        }
    };
}
/** AX-APP-312 */
export function destroyWorkbenchOperationFence(fence: WorkbenchOperationFence): void {
    const state = states.get(fence);
    if (state === undefined || !Object.isFrozen(fence))
        throw new TypeError("Operation fence is foreign");
    if (state.closed)
        return;
    if (state.active !== null)
        throw new RangeError("Busy operation fence cannot close");
    state.listeners.clear();
    state.closed = true;
}
