export interface ViewportThumbnailReadPlan {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly byteLength: number;
}
export interface RuntimePageLifecycle {
    readonly closed: boolean;
}
interface RuntimePageLifecycleState {
    target: EventTarget | null;
    cleanup: (() => void) | null;
    listener: EventListener | null;
    closed: boolean;
}
const lifecycleStates = new WeakMap<RuntimePageLifecycle, RuntimePageLifecycleState>();
/** AX-APP-139 */
export function createViewportThumbnailReadPlan(sourceWidth: number, sourceHeight: number, maximumEdge: number): ViewportThumbnailReadPlan {
    if (!Number.isInteger(sourceWidth) || sourceWidth < 1 || sourceWidth > 32768
        || !Number.isInteger(sourceHeight) || sourceHeight < 1 || sourceHeight > 32768
        || !Number.isInteger(maximumEdge) || maximumEdge < 1 || maximumEdge > 1024)
        throw new RangeError("thumbnail read dimensions are invalid");
    const width = Math.min(sourceWidth, maximumEdge), height = Math.min(sourceHeight, maximumEdge);
    return Object.freeze({ x: Math.floor((sourceWidth - width) / 2), y: Math.floor((sourceHeight - height) / 2),
        width, height, byteLength: width * height * 4 });
}
function closeRuntimePageLifecycle(state: RuntimePageLifecycleState, invokeCleanup: boolean): void {
    if (state.closed)
        return;
    state.closed = true;
    const target = state.target, listener = state.listener, cleanup = state.cleanup;
    state.target = null;
    state.listener = null;
    state.cleanup = null;
    if (target !== null && listener !== null)
        target.removeEventListener("pagehide", listener);
    if (invokeCleanup)
        cleanup?.();
}
/** AX-APP-140 */
export function installRuntimePageLifecycle(target: EventTarget, cleanup: () => void): RuntimePageLifecycle {
    if (target === null || typeof target !== "object" || typeof target.addEventListener !== "function"
        || typeof target.removeEventListener !== "function" || typeof cleanup !== "function")
        throw new TypeError("runtime page lifecycle inputs are invalid");
    const state: RuntimePageLifecycleState = { target, cleanup, listener: null, closed: false };
    const listener = ((event: Event) => {
        if ((event as Event & {
            readonly persisted?: unknown;
        }).persisted === true)
            return;
        closeRuntimePageLifecycle(state, true);
    }) as EventListener;
    state.listener = listener;
    target.addEventListener("pagehide", listener);
    const facade = Object.freeze(Object.defineProperties({}, {
        closed: { enumerable: true, get: () => state.closed }
    })) as RuntimePageLifecycle;
    lifecycleStates.set(facade, state);
    return facade;
}
function requireRuntimePageLifecycle(owner: RuntimePageLifecycle): RuntimePageLifecycleState {
    const state = lifecycleStates.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("runtime page lifecycle is foreign");
    return state;
}
/** AX-APP-141 */
export function destroyRuntimePageLifecycle(owner: RuntimePageLifecycle): void {
    closeRuntimePageLifecycle(requireRuntimePageLifecycle(owner), false);
}
