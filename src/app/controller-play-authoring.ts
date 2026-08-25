import type { ControllerIntentMapping } from "../input/controller-intent.ts";
import type { PlayControllerSnapshot } from "../editor/play-controller-owner.ts";
export interface ControllerAuthoringConfig {
    readonly mapping: ControllerIntentMapping;
    readonly yaw: number;
    readonly pitch: number;
    readonly gravity: number;
    readonly jumpSpeed: number;
    readonly pitchLimit: number;
}
export interface PlayLifecycleStatus {
    readonly state: "edit" | "paused" | "playing";
    readonly canPlay: boolean;
    readonly canPause: boolean;
    readonly canStep: boolean;
    readonly canStop: boolean;
    readonly status: string;
}
function numeric(root: Document, id: string): number {
    const element = root.getElementById(id);
    if (!(element instanceof HTMLInputElement) || !element.isConnected || element.type !== "number" || !element.checkValidity())
        throw new RangeError(`Controller authoring control is invalid: ${id}`);
    const value = element.valueAsNumber;
    if (!Number.isFinite(value))
        throw new RangeError(`Controller authoring value is invalid: ${id}`);
    return value;
}
/** AX-APP-190 */
export function readControllerAuthoringConfig(root: Document): ControllerAuthoringConfig {
    const moveSpeed = numeric(root, "controller-move-speed"), lookSensitivity
    = numeric(root, "controller-look-sensitivity"), gravity = numeric(root, "controller-gravity"), jumpSpeed = numeric(root, "controller-jump-speed"),
    pitchLimit = numeric(root, "controller-pitch-limit"), yaw = numeric(root, "camera-yaw"), pitch = numeric(root, "camera-pitch");
    if (moveSpeed <= 0 || moveSpeed > 100 || lookSensitivity <= 0 || lookSensitivity > 20 || gravity < 0 || gravity > 100
        || jumpSpeed < 0 || jumpSpeed > 100 || pitchLimit <= 0 || pitchLimit >= Math.PI / 2 || Math.abs(pitch) > pitchLimit)
        throw new RangeError("Controller authoring configuration is invalid");
    return Object.freeze({ mapping: Object.freeze({ moveOffset: 0, lookOffset: 2, jumpOffset: 4, interactOffset: 5,
            moveSpeed, lookSensitivity }), yaw, pitch, gravity, jumpSpeed, pitchLimit });
}
/** AX-APP-191 */
export function projectPlayLifecycleStatus(state: "edit" | "paused" | "playing", snapshot: PlayControllerSnapshot | null, dirty: boolean): PlayLifecycleStatus {
    if (state !== "edit" && state !== "paused" && state !== "playing" || typeof dirty !== "boolean" || state === "edit" && snapshot !== null
        || state !== "edit" && snapshot === null)
        throw new TypeError("Play lifecycle status input is invalid");
    if (state === "edit")
        return Object.freeze({ state, canPlay: true, canPause: false, canStep: false, canStop: false,
            status: `Edit mode · authored state ${dirty ? "has unsaved changes" : "clean"}` });
    return Object.freeze({ state, canPlay: false, canPause: state === "playing", canStep: state === "paused", canStop: true,
        status: `${state === "playing" ? "Playing" : "Paused"} · tick ${snapshot!.tick} · runtime changes isolated and discarded on Stop` });
}
