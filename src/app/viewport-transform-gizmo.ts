import { beginEditorShellTransformPreview, cancelEditorShellTransformPreview,
commitEditorShellTransformPreview, previewEditorShellTranslation, readEditorShellTranslation, type EditorShell } from "./editor-shell.ts";
import type { SceneEngine } from "./scene-engine.ts";
import { previewSceneNodeLocalMatrix } from "./scene-engine.ts";
import { constantScreenWorldSize, writeWorldPointViewport } from "../interaction/transform-gizmo.ts";
export interface ViewportTransformGizmo {
    readonly closed: boolean;
}
export interface ViewportTransformCommitRequest {
    readonly nodeIndex: number;
    readonly mode: "translate" | "rotate" | "scale";
    readonly axis: 0 | 1 | 2 | null;
    readonly values: readonly number[];
}
export interface ViewportTransformCommitReceipt {
    readonly request: ViewportTransformCommitRequest;
    readonly entityIds: readonly string[];
    readonly revision: number;
}
export type ViewportTransformCommitPublisher = (request: ViewportTransformCommitRequest) => ViewportTransformCommitReceipt;
interface GizmoState {
    readonly shell: EditorShell;
    readonly engine: () => SceneEngine;
    readonly canvas: HTMLCanvasElement;
    readonly group: HTMLElement;
    readonly buttons: readonly [
        HTMLButtonElement,
        HTMLButtonElement,
        HTMLButtonElement
    ];
    readonly snap: HTMLInputElement;
    readonly mode: HTMLSelectElement;
    readonly origin: Float64Array;
    readonly endpoint: Float64Array;
    readonly axisScreen: Float64Array;
    readonly startTranslation: Float32Array;
    readonly startMatrix: Float32Array;
    readonly previewMatrix: Float32Array;
    activeAxis: number;
    publisher: ViewportTransformCommitPublisher | null;
    pointer: number;
    startX: number;
    startY: number;
    worldPerPixel: number;
    currentDelta: number;
    frameId: number;
    closed: boolean;
    readonly frame: () => void;
    readonly down: (event: PointerEvent) => void;
    readonly move: (event: PointerEvent) => void;
    readonly finish: (event: PointerEvent) => void;
    readonly cancel: (event: PointerEvent) => void;
    readonly modeChanged: () => void;
}
const gizmoStates = new WeakMap<ViewportTransformGizmo, GizmoState>();
function requireViewportTransformGizmo(gizmo: ViewportTransformGizmo): GizmoState {
    const state = gizmoStates.get(gizmo);
    if (state === undefined || !Object.isFrozen(gizmo))
        throw new TypeError("viewport transform gizmo is foreign");
    return state;
}
/** AX-APP-046 */
export function initializeViewportTransformGizmo(root:
Document, canvas: HTMLCanvasElement, shell: EditorShell, engine: () => SceneEngine): ViewportTransformGizmo {
    if (!(root instanceof Document) || !(canvas instanceof HTMLCanvasElement) || shell.closed || typeof engine !== "function")
        throw new TypeError("viewport transform gizmo inputs are invalid");
    const group = root.querySelector<HTMLElement>("#viewport-transform-gizmo"),
    snap = root.querySelector<HTMLInputElement>("#transform-snap"), mode = root.querySelector<HTMLSelectElement>("#viewport-transform-mode"),
    queried = group === null ? [] : Array.from(group.querySelectorAll<HTMLButtonElement>("button[data-axis]"));
    if (group === null || snap === null || mode === null || queried.length !== 3
        || queried.some((button, index) => Number(button.dataset["axis"]) !== index))
        throw new Error("viewport transform gizmo controls are missing");
    const buttons = queried as unknown as GizmoState["buttons"];
    let facade: ViewportTransformGizmo;
    const state: GizmoState = { shell, engine, canvas, group, buttons, snap, mode, origin: new Float64Array(3), endpoint: new Float64Array(3),
        axisScreen: new Float64Array(6), startTranslation: new Float32Array(3), startMatrix: new Float32Array(16),
        previewMatrix: new Float32Array(16), activeAxis: -1, publisher: null,
        pointer: -1, startX: 0, startY: 0,
        worldPerPixel: 0, currentDelta: 0, frameId: 0, closed: false,
        frame: () => {
            if (state.closed)
                return;
            try {
                const current = engine(), node = shell
                    .selectedNode, rectangle = canvas.getBoundingClientRect(), width = Math.round(rectangle.width), height = Math.round(rectangle.height);
                if (shell.mode !== "edit" || node < 0 || width < 1 || height < 1 || current.contextLost || current.destroyed
                    || current.preparedPoseGeneration !== current.poseGeneration || current.preparedCameraGeneration !== current.cameraGeneration)
                    state.group.hidden = true;
                else {
                    const matrix = node * 16, x = current.graph.worldMatrices[matrix
                        + 12]!, y = current.graph.worldMatrices[matrix + 13]!, z = current.graph.worldMatrices[matrix + 14]!, depth = Math.hypot(x - current
                        .cameraPosition[0]!, y - current.cameraPosition[1]!, z - current.cameraPosition[2]!), worldSize = constantScreenWorldSize(depth, current
                        .verticalFov, height, 56), visible = writeWorldPointViewport(state.origin, current.viewProjection, x, y, z, width, height);
                    state.group.hidden = !visible || state.origin[2]! < -1 || state.origin[2]! > 1;
                    if (!state.group.hidden) {
                        state.group.style.left = `${rectangle.left + state.origin[0]!}px`;
                        state.group.style.top = `${rectangle.top + state.origin[1]!}px`;
                        for (let axis = 0; axis < 3; axis += 1) {
                            const projected = writeWorldPointViewport(state
                                .endpoint, current.viewProjection, x + (axis === 0 ? worldSize : 0), y + (axis === 1 ? worldSize :
                                0), z + (axis === 2 ? worldSize : 0), width, height), offset = axis * 2, dx = projected ? state.endpoint[0]! - state
                                .origin[0]! : 0, dy = projected ? state.endpoint[1]! - state.origin[1]! : 0, length = Math.hypot(dx, dy);
                            state.axisScreen[offset] = length > 1e-6 ? dx / length : axis === 0 ? 1 : 0;
                            state.axisScreen[offset + 1] = length > 1e-6 ? dy / length : axis === 1 ? -1 : 1;
                            state.buttons[axis]!.style.left = `${state.axisScreen[offset]! * 48}px`;
                            state.buttons[axis]!.style.top = `${state.axisScreen[offset + 1]! * 48}px`;
                        }
                        state.worldPerPixel = worldSize / 48;
                    }
                }
            }
            catch {
                state.group.hidden = true;
            }
            state.frameId = requestAnimationFrame(state.frame);
        }, down: (event: PointerEvent) => {
            const target = event.currentTarget;
            if (state.activeAxis >= 0 || !event.isPrimary || event.button !== 0 || !(target instanceof HTMLButtonElement))
                return;
            const axis = Number(target.dataset["axis"]);
            try {
                const current = engine(), offset = shell.selectedNode * 16;
                state.startMatrix.set(current.graph.localMatrices.subarray(offset, offset + 16));
                if (state.mode.value === "translate") {
                    beginEditorShellTransformPreview(shell);
                    readEditorShellTranslation(shell, shell.selectedNode, state.startTranslation);
                }
            }
            catch {
                return;
            }
            state.activeAxis = axis;
            state.pointer = event.pointerId;
            state.startX = event.clientX;
            state.startY = event.clientY;
            state.currentDelta = 0;
            target.setPointerCapture(event.pointerId);
            event.preventDefault();
            event.stopPropagation();
        }, move: (event: PointerEvent) => {
            if (event.pointerId !== state.pointer || state.activeAxis < 0)
                return;
            const offset = state.activeAxis * 2, pixels = (event.clientX - state.startX) * state.axisScreen[offset]!
                + (event.clientY - state.startY) * state.axisScreen[offset + 1]!, step = state.snap.valueAsNumber;
            try {
                if (state.mode.value === "translate") {
                    const delta = pixels * state
                        .worldPerPixel, x = state.startTranslation[0]! + (state.activeAxis === 0 ? delta : 0), y = state.startTranslation[1]!
                        + (state.activeAxis === 1 ? delta : 0), z = state.startTranslation[2]! + (state.activeAxis === 2 ? delta : 0);
                    previewEditorShellTranslation(shell, x, y, z, Number.isFinite(step) ? step : 0);
                }
                else {
                    const raw = state
                        .mode.value === "rotate" ? pixels : pixels * .01, delta = Number.isFinite(step) && step > 0 ? Math.round(raw / step) * step : raw;
                    state.currentDelta = state.mode.value === "rotate" ? Math.max(-360, Math.min(360, delta))
                        : Math.max(-.999999, Math.min(999, delta));
                    state.previewMatrix.set(state.startMatrix);
                    const axis = state.activeAxis, first = axis === 0 ? 4 : 0, second = axis === 2 ? 4 : 8;
                    if (state.mode.value === "scale")
                        for (let row = 0; row < 3; row += 1)
                            state.previewMatrix[axis * 4 + row] = Math.fround(state.startMatrix[axis * 4 + row]! * (1 + state.currentDelta));
                    else {
                        const radians = state.currentDelta * Math.PI / 180, cosine = Math.cos(radians), sine = Math.sin(radians);
                        for (let row = 0; row < 3; row += 1) {
                            const left = state.startMatrix[first + row]!, right = state.startMatrix[second + row]!;
                            state.previewMatrix[first + row] = Math.fround(left * cosine + right * sine);
                            state.previewMatrix[second + row] = Math.fround(right * cosine - left * sine);
                        }
                    }
                    previewSceneNodeLocalMatrix(engine(), shell.selectedNode, state.previewMatrix);
                }
            }
            catch {
                state.activeAxis = -1;
                state.pointer = -1;
            }
            event.preventDefault();
            event.stopPropagation();
        }, finish: (event: PointerEvent) => {
            if (event.pointerId !== state.pointer || state.activeAxis < 0)
                return;
            try {
                if (state.mode.value === "translate") {
                    const translation = new Float32Array(3);
                    readEditorShellTranslation(shell, shell.selectedNode, translation);
                    requestViewportTransformCommit(facade, Object.freeze({ nodeIndex: shell.selectedNode, mode: "translate", axis: null,
                        values: Object.freeze([translation[0]!, translation[1]!, translation[2]!]) }));
                    commitEditorShellTransformPreview(shell);
                }
                else
                    requestViewportTransformCommit(facade, Object.freeze({ nodeIndex: shell.selectedNode,
                        mode: state.mode.value as "rotate" | "scale",
                        axis: state.activeAxis as 0 | 1 | 2,
                        values: Object.freeze([state.currentDelta]) }));
            }
            catch {
                try {
                    if (state.mode.value === "translate")
                        cancelEditorShellTransformPreview(shell);
                    else
                        previewSceneNodeLocalMatrix(engine(), shell.selectedNode, state.startMatrix);
                }
                catch { /* Both authorities already rejected the candidate. */ }
            }
            state.activeAxis = -1;
            state.pointer = -1;
            event.preventDefault();
            event.stopPropagation();
        }, cancel: (event: PointerEvent) => {
            if (event.pointerId !== state.pointer || state.activeAxis < 0)
                return;
            state.activeAxis = -1;
            state.pointer = -1;
            try {
                if (state.mode.value === "translate")
                    cancelEditorShellTransformPreview(shell);
                else
                    previewSceneNodeLocalMatrix(engine(), shell.selectedNode, state.startMatrix);
            }
            catch { /* Teardown/context races are already contained. */ }
            event.preventDefault();
            event.stopPropagation();
        }, modeChanged: () => {
            const label = state.mode.value === "translate" ? "translation"
                : state.mode.value === "rotate" ? "rotation" : "scale";
            state.group.setAttribute("aria-label", `${label} gizmo`);
            for (let axis = 0; axis < 3; axis += 1)
                state.buttons[axis]!.setAttribute("aria-label", `Drag ${"XYZ"[axis]} ${label} axis`);
        } };
    facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as ViewportTransformGizmo;
    gizmoStates.set(facade, state);
    mode.addEventListener("change", state.modeChanged);
    state.modeChanged();
    for (const button of buttons) {
        button.addEventListener("pointerdown", state.down);
        button.addEventListener("pointermove", state.move);
        button.addEventListener("pointerup", state.finish);
        button.addEventListener("pointercancel", state.cancel);
        button.addEventListener("lostpointercapture", state.cancel);
    }
    state.frameId = requestAnimationFrame(state.frame);
    return facade;
}
/** AX-APP-373 */
export function setViewportTransformCommitPublisher(gizmo: ViewportTransformGizmo, publisher: ViewportTransformCommitPublisher | null): void {
    const state = requireViewportTransformGizmo(gizmo);
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("viewport transform publisher is invalid");
    state.publisher = publisher;
}
/** AX-APP-447 */
export function requestViewportTransformCommit(gizmo: ViewportTransformGizmo, request: ViewportTransformCommitRequest): ViewportTransformCommitReceipt {
    const state = requireViewportTransformGizmo(gizmo);
    if (state.closed || state.publisher === null || !Object.isFrozen(request) || !Object.isFrozen(request.values)
        || !Number.isInteger(request.nodeIndex) || request.nodeIndex < 0 || request.nodeIndex >= state.engine().asset.nodes.length
        || request.mode === "translate" && (request.axis !== null || request.values.length !== 3)
        || request.mode !== "translate" && (![0, 1, 2].includes(request.axis as number) || request.values.length !== 1)
        || request.values.some(value => !Number.isFinite(value)))
        throw new RangeError("Viewport transform command is invalid");
    return state.publisher(request);
}
/** AX-APP-047 */
export function destroyViewportTransformGizmo(gizmo: ViewportTransformGizmo): void {
    const state = requireViewportTransformGizmo(gizmo);
    if (state.closed)
        return;
    if (state.activeAxis >= 0) {
        try {
            cancelEditorShellTransformPreview(state.shell);
        }
        catch { /* Continue deterministic teardown. */ }
    }
    cancelAnimationFrame(state.frameId);
    state.mode.removeEventListener("change", state.modeChanged);
    for (const button of state.buttons) {
        button.removeEventListener("pointerdown", state.down);
        button.removeEventListener("pointermove", state.move);
        button.removeEventListener("pointerup", state.finish);
        button.removeEventListener("pointercancel", state.cancel);
        button.removeEventListener("lostpointercapture", state.cancel);
    }
    state.group.hidden = true;
    state.publisher = null;
    state.activeAxis = -1;
    state.pointer = -1;
    state.closed = true;
}
