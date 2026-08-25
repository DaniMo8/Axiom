import type { SceneEngine } from "./scene-engine.ts";
import { pickSceneNode } from "./scene-engine.ts";
import type { EditorShell } from "./editor-shell.ts";
import { selectEditorShellSourceNode } from "./editor-shell.ts";
export interface ViewportSelectionBinding {
    readonly closed: boolean;
}
export type ViewportWorldPointPublisher = (x: number, y: number, z: number) => void;
interface BindingState {
    readonly canvas: HTMLCanvasElement;
    readonly shell: EditorShell;
    readonly engine: () => SceneEngine;
    readonly thresholdSquared: number;
    readonly origin: Float32Array;
    readonly direction: Float32Array;
    readonly result: Float64Array;
    readonly worldPoint: Float64Array;
    publisher: ViewportWorldPointPublisher | null;
    pointer: number;
    startX: number;
    startY: number;
    moved: boolean;
    closed: boolean;
    readonly down: (event: PointerEvent) => void;
    readonly move: (event: PointerEvent) => void;
    readonly up: (event: PointerEvent) => void;
    readonly cancel: (event: PointerEvent) => void;
}
const bindingStates = new WeakMap<ViewportSelectionBinding, BindingState>();
function requireViewportSelectionBinding(binding: ViewportSelectionBinding): BindingState {
    const state = bindingStates.get(binding);
    if (state === undefined || !Object.isFrozen(binding))
        throw new TypeError("viewport selection binding is foreign");
    return state;
}
/** AX-APP-258 */
export function projectViewportGroundPoint(origin: Float32Array, direction: Float32Array, output: Float64Array): boolean {
    if (origin.length < 3 || direction.length < 3 || output.length < 3)
        throw new RangeError("Viewport ground projection buffers are invalid");
    const denominator = direction[1]!;
    if (!Number.isFinite(denominator) || Math.abs(denominator) < 1e-8)
        return false;
    const distance = -origin[1]! / denominator;
    if (!Number.isFinite(distance) || distance < 0)
        return false;
    output[0] = origin[0]! + direction[0]! * distance;
    output[1] = 0;
    output[2] = origin[2]! + direction[2]! * distance;
    return Number.isFinite(output[0]) && Number.isFinite(output[2]);
}
/** AX-APP-035 */
export function bindViewportSelection(canvas:
HTMLCanvasElement, shell: EditorShell, engine: () => SceneEngine, movementThreshold: number): ViewportSelectionBinding {
    if (!(canvas instanceof HTMLCanvasElement) || typeof engine !== "function" || !Number.isFinite(movementThreshold)
        || movementThreshold < 0 || movementThreshold > 32 || shell.closed)
        throw new TypeError("viewport selection binding inputs are invalid");
    let facade: ViewportSelectionBinding;
    const state: BindingState = { canvas, shell, engine, thresholdSquared: movementThreshold * movementThreshold,
        origin: new Float32Array(3), direction: new Float32Array(3), result: new Float64Array(2),
        worldPoint: new Float64Array(3), publisher: null,
        pointer: -1, startX: 0, startY: 0, moved: false, closed: false,
        down: (event: PointerEvent) => {
            if (state.pointer >= 0 || !event.isPrimary || event.button !== 0)
                return;
            state.pointer = event.pointerId;
            state.startX = event.clientX;
            state.startY = event.clientY;
            state.moved = false;
        },
        move: (event: PointerEvent) => {
            if (event.pointerId !== state.pointer || state.moved)
                return;
            const x = event.clientX - state.startX, y = event.clientY - state.startY;
            state.moved = x * x + y * y > state.thresholdSquared;
        },
        up: (event: PointerEvent) => {
            if (event.pointerId !== state.pointer)
                return;
            const x = event.clientX - state.startX, y = event.clientY - state.startY, isClick = !state.moved && x * x + y * y <= state.thresholdSquared;
            state.pointer = -1;
            if (!isClick || state.closed)
                return;
            const rectangle = state.canvas.getBoundingClientRect();
            if (!(rectangle.width > 0) || !(rectangle.height > 0))
                return;
            const ndcX = (event.clientX - rectangle.left) / rectangle.width * 2 - 1, ndcY = 1 - (event.clientY - rectangle.top) / rectangle.height * 2;
            if (ndcX < -1 || ndcX > 1 || ndcY < -1 || ndcY > 1)
                return;
            try {
                const node = pickSceneNode(state.engine(), ndcX, ndcY, state.origin, state.direction, state.result);
                if (node >= 0)
                    selectEditorShellSourceNode(state.shell, node);
                if (state.publisher !== null && projectViewportGroundPoint(state.origin, state.direction, state.worldPoint))
                    state.publisher(state.worldPoint[0]!, state.worldPoint[1]!, state.worldPoint[2]!);
            }
            catch { /* Input races with asset/context replacement are intentionally inert. */ }
        },
        cancel: (event: PointerEvent) => {
            if (event.pointerId === state.pointer)
                state.pointer = -1;
        },
    };
    facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as ViewportSelectionBinding;
    bindingStates.set(facade, state);
    canvas.addEventListener("pointerdown", state.down);
    canvas.addEventListener("pointermove", state.move);
    canvas.addEventListener("pointerup", state.up);
    canvas.addEventListener("pointercancel", state.cancel);
    canvas.addEventListener("lostpointercapture", state.cancel);
    return facade;
}
/** AX-APP-259 */
export function setViewportWorldPointPublisher(binding: ViewportSelectionBinding, publisher: ViewportWorldPointPublisher | null): void {
    const state = requireViewportSelectionBinding(binding);
    if (state.closed || publisher !== null && !Object.isFrozen(publisher))
        throw new TypeError("Viewport world-point publisher is invalid");
    state.publisher = publisher;
}
/** AX-APP-036 */
export function destroyViewportSelection(binding: ViewportSelectionBinding): void {
    const state = requireViewportSelectionBinding(binding);
    if (state.closed)
        return;
    state.canvas.removeEventListener("pointerdown", state.down);
    state.canvas.removeEventListener("pointermove", state.move);
    state.canvas.removeEventListener("pointerup", state.up);
    state.canvas.removeEventListener("pointercancel", state.cancel);
    state.canvas.removeEventListener("lostpointercapture", state.cancel);
    state.pointer = -1;
    state.publisher = null;
    state.closed = true;
}
