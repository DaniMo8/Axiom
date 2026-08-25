import { setSceneExposure, type SceneEngine } from "./scene-engine.ts";
import type { PresentationEffectAuthority, PresentationEffectValue } from "../gameplay/presentation-effect-lane.ts";
/** AX-APP-251 */
export function createScenePresentationEffectAuthority(engine: () => SceneEngine): PresentationEffectAuthority {
    if (!Object.isFrozen(engine))
        throw new TypeError("Scene presentation provider is invalid");
    return Object.freeze({ read: (key: string): PresentationEffectValue => {
            if (key !== "visual.exposure")
                throw new RangeError("Scene presentation key is unavailable");
            return engine().exposure;
        }, write: (key: string, value: PresentationEffectValue): void => {
            if (key !== "visual.exposure" || typeof value !== "number")
                throw new RangeError("Scene presentation value is invalid");
            setSceneExposure(engine(), value);
        } });
}
/** AX-APP-252 */
export function createUiPresentationEffectAuthority(status: HTMLOutputElement): PresentationEffectAuthority {
    if (!(status instanceof HTMLOutputElement) || !status.isConnected)
        throw new TypeError("UI presentation status is invalid");
    return Object.freeze({ read: (key: string): PresentationEffectValue => {
            if (key !== "event.status")
                throw new RangeError("UI presentation key is unavailable");
            return status.textContent ?? "";
        }, write: (key: string, value: PresentationEffectValue): void => {
            if (key !== "event.status" || typeof value !== "string")
                throw new RangeError("UI presentation value is invalid");
            status.textContent = value;
        } });
}
