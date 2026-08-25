import { writeAuthoredCameraRig, type AuthoredCameraRigKind } from "../scene/authored-camera-rig.ts";
import { compileCameraShots, destroyCameraShotAuthority,
sampleCameraShot, copyCameraShotDefinitions, type CameraShotAuthority, type CameraShotDefinition } from "../scene/camera-shot-authority.ts";
export interface CameraRigUi {
    readonly closed: boolean;
}
export interface CameraRigPreviewReceipt {
    readonly position: readonly [
        number,
        number,
        number
    ];
    readonly target: readonly [
        number,
        number,
        number
    ];
    readonly yaw: number;
    readonly pitch: number;
    readonly distance: number;
    readonly verticalFovRadians: number;
    readonly safeFrame: number;
}
export type CameraRigPublisher = (yaw: number, pitch: number, distance: number, targetX: number, targetY: number, targetZ: number) => void;
interface State {
    root: Document;
    kind: HTMLSelectElement;
    height: HTMLInputElement;
    clearance: HTMLInputElement;
    obstruction: HTMLInputElement;
    button: HTMLButtonElement;
    status: HTMLOutputElement;
    output: Float64Array;
    shot: CameraShotAuthority | null;
    publisher: CameraRigPublisher | null;
    shotPublisher: ((shots: readonly CameraShotDefinition[]) => Promise<void>) | null;
    click: () => void;
    timer: number;
    live: boolean;
    closed: boolean;
}
const states = new WeakMap<CameraRigUi, State>();
function number(state: State, id: string): number {
    const value = state.root.getElementById(id);
    if (!(value instanceof HTMLInputElement) || !value.checkValidity() || !Number.isFinite(value.valueAsNumber))
        throw new RangeError(`${id} is invalid`);
    return value.valueAsNumber;
}
function publishRigPose(state: State): void {
    writeAuthoredCameraRig(Object.freeze({ kind: state.kind.value as AuthoredCameraRigKind,
        distance: number(state, "camera-distance"), height: state.height.valueAsNumber, pitch: number(state, "camera-pitch"),
        clearance: state.clearance.valueAsNumber }), number(state, "camera-target-x"), number(state,
        "camera-target-y"), number(state, "camera-target-z"), number(state, "camera-yaw"), state.obstruction.valueAsNumber, state.output);
    state.publisher?.(state.output[6]!, state.output[7]!, Math.max(.05, state.output[8]!), state.output[3]!, state.output[4]!, state.output[5]!);
}
function preview(state: State): CameraRigPreviewReceipt {
    publishRigPose(state);
    state.live = true;
    const transition = state.root.querySelector<HTMLSelectElement>("#camera-shot-transition")!,
    focal = number(state, "camera-shot-focal"), safeFrame = number(state, "camera-shot-safe-frame"), exposureEv = number(state,
    "camera-shot-exposure"), shot = compileCameraShots(Object.freeze([Object.freeze({ id: "10000000000000000000000000000000", name: "Preview",
            lens: Object.freeze({ focalLengthMm: focal, sensorWidthMm: 36, aperture: number(state, "camera-shot-aperture"),
                focusDistance: Math.max(.01, state.output[8]!), exposureEv, safeFrame }),
            transition: Object.freeze({ kind: transition.value as "cut" | "linear" | "ease",
                durationSeconds: transition.value === "cut" ? 0 : 1 }),
            shake: Object.freeze({ translationAmplitude: 0, rotationAmplitude: 0, frequencyHz: 0 }),
            rail: Object.freeze([Object.freeze([state.output[0]!, state.output[1]!, state.output[2]!] as const),
                Object.freeze([state.output[3]!, state.output[4]!, state
                        .output[5]!] as const)]) })])), sample = sampleCameraShot(shot, "10000000000000000000000000000000", number(state, "camera-shot-time"));
    if (state.shot !== null)
        destroyCameraShotAuthority(state.shot);
    state.shot = shot;
    const overlay = state.root.getElementById("camera-safe-frame-overlay");
    if (overlay instanceof HTMLElement) {
        const inset = (1 - sample.safeFrame) * 50;
        overlay.style.inset = `${inset}%`;
        overlay.style.border = "2px dashed #67e8f9";
        overlay.style.pointerEvents = "none";
        overlay.style.position = "absolute";
    }
    if (state.shotPublisher !== null)
        void state.shotPublisher(copyCameraShotDefinitions(shot));
    const position = `${state.output[0]!.toFixed(2)}, ${state.output[1]!.toFixed(2)}, ${state.output[2]!.toFixed(2)}`;
    state.status.textContent = `Rig ready · camera ${position} · distance ${state.output[8]!.toFixed(2)} m`
        + ` · FOV ${(sample.verticalFovRadians * 180 / Math.PI).toFixed(1)}° · safe ${(sample.safeFrame * 100).toFixed(0)}%`;
    return Object.freeze({ position: Object.freeze([state.output[0]!, state.output[1]!, state.output[2]!] as const),
        target: Object.freeze([state.output[3]!, state.output[4]!, state.output[5]!] as const), yaw: state.output[6]!,
        pitch: state.output[7]!, distance: state.output[8]!, verticalFovRadians: sample.verticalFovRadians, safeFrame: sample.safeFrame });
}
/** AX-APP-232 */
export function initializeCameraRigUi(root: Document): CameraRigUi {
    const kind = root.getElementById("camera-rig-kind"),
    height = root.getElementById("camera-rig-height"), clearance = root.getElementById("camera-rig-clearance"), obstruction = root
        .getElementById("camera-rig-obstruction"), button = root.getElementById("camera-rig-preview"), status = root.getElementById("camera-rig-status");
    if (!(kind instanceof HTMLSelectElement) || !(height instanceof HTMLInputElement) || !(clearance instanceof HTMLInputElement)
        || !(obstruction instanceof HTMLInputElement) || !(button instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement))
        throw new TypeError("camera rig UI ports are invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as CameraRigUi, click = () => {
        try {
            requestCameraRigPreview(owner);
        }
        catch (error) {
            status.textContent = `Rig failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    state = { root, kind, height, clearance, obstruction, button, status,
        output: new Float64Array(9), shot: null, publisher: null, shotPublisher: null, click, timer: 0, live: false, closed: false };
    states.set(owner, state);
    button.addEventListener("click", click);
    state.timer = window.setInterval(() => {
        if (!state.live || state.closed)
            return;
        try {
            publishRigPose(state);
        }
        catch (error) {
            state.live = false;
            state.status.textContent = `Live rig stopped: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }, 1000 / 60);
    return owner;
}
/** AX-APP-431 */
export function requestCameraRigPreview(ui: CameraRigUi): CameraRigPreviewReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Camera rig preview is unavailable");
    return preview(state);
}
/** AX-APP-386 */
export function setCameraRigPublisher(ui: CameraRigUi, publisher: CameraRigPublisher | null): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || publisher !== null && typeof publisher !== "function")
        throw new TypeError("camera rig publisher is invalid");
    state.publisher = publisher;
}
/** AX-APP-449 */
export function setCameraShotPublisher(ui: CameraRigUi, publisher: ((shots: readonly CameraShotDefinition[]) => Promise<void>) | null): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || publisher !== null && typeof publisher !== "function")
        throw new TypeError("camera shot publisher is invalid");
    state.shotPublisher = publisher;
}
/** AX-APP-233 */
export function destroyCameraRigUi(ui: CameraRigUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("camera rig UI is foreign");
    if (!state.closed) {
        state.button.removeEventListener("click", state.click);
        if (state.shot !== null)
            destroyCameraShotAuthority(state.shot);
        state.shot = null;
        clearInterval(state.timer);
        state.timer = 0;
        state.live = false;
        state.publisher = null;
        state.shotPublisher = null;
        state.output.fill(0);
        state.closed = true;
    }
}
