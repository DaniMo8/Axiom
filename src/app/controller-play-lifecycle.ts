import { projectPlayLifecycleStatus, readControllerAuthoringConfig } from "./controller-play-authoring.ts";
import { readPlayControllerSnapshot, stepPlayControllerOwner, type PlayControllerOwner, type PlayControllerSnapshot } from "../editor/play-controller-owner.ts";
export interface PlayControllerBinding {
    readonly owner: PlayControllerOwner;
    readonly nextTick: () => number;
    readonly destroy: () => void;
}
export type PlayControllerFactory = (config: ReturnType<typeof readControllerAuthoringConfig>) => PlayControllerBinding;
export interface ControllerPlayLifecycle {
    readonly mode: "edit" | "paused" | "playing";
    readonly closed: boolean;
}
interface State {
    root: Document;
    play: HTMLButtonElement;
    pause: HTMLButtonElement;
    stop: HTMLButtonElement;
    status: HTMLOutputElement;
    factory: PlayControllerFactory;
    binding: PlayControllerBinding | null;
    mode: "edit" | "paused" | "playing";
    dirty: boolean;
    applicationTick: number;
    closed: boolean;
}
const states = new WeakMap<ControllerPlayLifecycle, State>();
function requireLifecycle(value: ControllerPlayLifecycle): State {
    const state = states.get(value);
    if (state === undefined || state.closed)
        throw new TypeError("controller Play lifecycle is closed or foreign");
    return state;
}
function publish(state: State, snapshot: PlayControllerSnapshot | null): void {
    const view = projectPlayLifecycleStatus(state.mode, snapshot, state.dirty);
    state.play.disabled = !view.canPlay;
    state.pause.disabled = !view.canPause;
    state.stop.disabled = !view.canStop;
    state.status.textContent = view.status;
}
/** AX-APP-192 */
export function createControllerPlayLifecycle(root: Document, factory: PlayControllerFactory): ControllerPlayLifecycle {
    const play = root.getElementById("editor-play"),
    pause = root.getElementById("editor-pause"), stop = root.getElementById("editor-stop"), status = root.getElementById("controller-play-status");
    if (!(play instanceof HTMLButtonElement) || !(pause instanceof HTMLButtonElement) || !(stop instanceof HTMLButtonElement)
        || !(status instanceof HTMLOutputElement) || !Object.isFrozen(factory))
        throw new TypeError("controller Play lifecycle ports are invalid");
    const state: State = { root, play, pause, stop, status, factory, binding: null, mode: "edit", dirty: false,
        applicationTick: -1, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { mode: { enumerable: true, get: () => state.mode },
        closed: { enumerable: true, get: () => state.closed } })) as ControllerPlayLifecycle;
    states.set(facade, state);
    publish(state, null);
    return facade;
}
/** AX-APP-193 */
export function setControllerPlayLifecycleMode(value: ControllerPlayLifecycle, mode: "edit" | "paused" | "playing", dirty: boolean): void {
    const state = requireLifecycle(value);
    if (typeof dirty !== "boolean" || state.mode === "edit" && mode === "paused")
        throw new RangeError("controller Play transition is invalid");
    if (mode === "edit") {
        if (state.binding !== null)
            state.binding.destroy();
        state.binding = null;
        state.mode = "edit";
        state.dirty = dirty;
        publish(state, null);
        return;
    }
    if (state.binding === null) {
        try {
            state.binding = state.factory(readControllerAuthoringConfig(state.root));
        }
        catch (error) {
            state.status.textContent = `Play failed: ${error instanceof Error ? error.message : "unknown error"}`;
            throw error;
        }
    }
    state.mode = mode;
    state.dirty = dirty;
    publish(state, readPlayControllerSnapshot(state.binding.owner));
}
/** AX-APP-194 */
export function stepControllerPlayLifecycle(value:
ControllerPlayLifecycle, tick: number, deltaSeconds: number, obstacles: Float64Array, obstacleCount: number): PlayControllerSnapshot {
    const state = requireLifecycle(value);
    if (state.binding === null || state.mode === "edit")
        throw new TypeError("controller Play runtime is inactive");
    if (!Number.isSafeInteger(tick) || tick <= state.applicationTick)
        throw new RangeError("controller Play application tick is invalid");
    const snapshot = stepPlayControllerOwner(state.binding.owner, state.binding.nextTick(), deltaSeconds, obstacles, obstacleCount, state.mode === "paused");
    state.applicationTick = tick;
    publish(state, snapshot);
    return snapshot;
}
/** AX-APP-195 */
export function destroyControllerPlayLifecycle(value: ControllerPlayLifecycle): void {
    const state = states.get(value);
    if (state === undefined || !Object.isFrozen(value))
        throw new TypeError("controller Play lifecycle is foreign");
    if (state.closed)
        return;
    if (state.binding !== null)
        state.binding.destroy();
    state.binding = null;
    state.mode = "edit";
    state.dirty = false;
    publish(state, null);
    state.closed = true;
}
