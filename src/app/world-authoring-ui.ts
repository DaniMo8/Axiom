import { setSceneCameraProjection, setSceneLightDirection, setSceneOrbitCamera, type SceneEngine } from "./scene-engine.ts";
export interface WorldAuthoringUi {
    readonly closed: boolean;
}
export interface WorldAuthoringReceipt {
    readonly command: "projection" | "orbit" | "light";
    readonly values: readonly number[];
}
interface WorldUiState {
    readonly engine: () => SceneEngine;
    readonly projection: readonly [
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement
    ];
    readonly orbit: readonly [
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement
    ];
    readonly light: readonly [
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement
    ];
    readonly status: HTMLOutputElement;
    readonly onProjection: () => void;
    readonly onOrbit: () => void;
    readonly onLight: () => void;
    closed: boolean;
}
const worldUiStates = new WeakMap<WorldAuthoringUi, WorldUiState>();
function requireWorldAuthoringUi(ui: WorldAuthoringUi): WorldUiState {
    const state = worldUiStates.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("world authoring UI is foreign");
    return state;
}
function syncWorldAuthoringInputs(state: WorldUiState, engine: SceneEngine): void {
    state.projection[0].value = String(engine.verticalFov * 180 / Math.PI);
    state.projection[1].value = String(engine.nearPlane);
    state.projection[2].value = String(engine.farPlane);
    state.orbit[0].value = String(engine.yaw);
    state.orbit[1].value = String(engine.pitch);
    state.orbit[2].value = String(engine.distance);
    state.orbit[3].value = String(engine.cameraTarget[0]);
    state.orbit[4].value = String(engine.cameraTarget[1]);
    state.orbit[5].value = String(engine.cameraTarget[2]);
    state.light[0].value = String(engine.lightDirection[0]);
    state.light[1].value = String(engine.lightDirection[1]);
    state.light[2].value = String(engine.lightDirection[2]);
}
/** AX-APP-040 */
export function initializeWorldAuthoringUi(root: Document, engine: () => SceneEngine): WorldAuthoringUi {
    if (!(root instanceof Document) || typeof engine !== "function")
        throw new TypeError("world authoring UI input is invalid");
    const ids = ["camera-fov", "camera-near", "camera-far", "camera-yaw", "camera-pitch", "camera-distance", "camera-target-x",
        "camera-target-y", "camera-target-z", "light-direction-x", "light-direction-y", "light-direction-z"], inputs = ids.map(id => root
        .getElementById(id));
    if (inputs.some(input => !(input instanceof HTMLInputElement)))
        throw new Error("world authoring controls are missing");
    const status = root.querySelector<HTMLOutputElement>("#world-authoring-status");
    if (status === null)
        throw new Error("world authoring status is missing");
    let facade: WorldAuthoringUi;
    const projection = inputs.slice(0, 3) as unknown as WorldUiState["projection"], orbit = inputs.slice(3, 9) as unknown as WorldUiState["orbit"],
    light = inputs.slice(9, 12) as unknown as WorldUiState["light"], state: WorldUiState = { engine, projection, orbit, light, status, closed: false,
        onProjection: () => {
            const values = projection.map(input => input.valueAsNumber);
            if (values.some(value => !Number.isFinite(value))) {
                status.textContent = "Camera projection requires finite values";
                return;
            }
            try {
                requestWorldCameraProjection(facade, values[0]!, values[1]!, values[2]!);
                status.textContent = "Camera projection updated";
            }
            catch (error) {
                status.textContent = `Camera projection failed: ${error instanceof Error ? error.message : "unknown error"}`;
            }
        }, onOrbit: () => {
            const values = orbit.map(input => input.valueAsNumber);
            if (values.some(value => !Number.isFinite(value))) {
                status.textContent = "Orbit camera requires finite values";
                return;
            }
            try {
                requestWorldOrbitCamera(facade, values[0]!, values[1]!, values[2]!, values[3]!, values[4]!, values[5]!);
                status.textContent = "Orbit camera updated";
            }
            catch (error) {
                status.textContent = `Orbit camera failed: ${error instanceof Error ? error.message : "unknown error"}`;
            }
        }, onLight: () => {
            const values = light.map(input => input.valueAsNumber);
            if (values.some(value => !Number.isFinite(value))) {
                status.textContent = "Sun direction requires finite values";
                return;
            }
            try {
                const current = engine();
                requestWorldLightDirection(facade, values[0]!, values[1]!, values[2]!);
                syncWorldAuthoringInputs(state, current);
                status.textContent = "Sun direction normalized and updated";
            }
            catch (error) {
                status.textContent = `Sun direction failed: ${error instanceof Error ? error.message : "unknown error"}`;
            }
        } };
    syncWorldAuthoringInputs(state, engine());
    facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as WorldAuthoringUi;
    worldUiStates.set(facade, state);
    for (const input of projection)
        input.addEventListener("change", state.onProjection);
    for (const input of orbit)
        input.addEventListener("change", state.onOrbit);
    for (const input of light)
        input.addEventListener("change", state.onLight);
    return facade;
}
/** AX-APP-405 */
export function requestWorldCameraProjection(ui: WorldAuthoringUi, fovDegrees: number, near: number, far: number): WorldAuthoringReceipt {
    const state = requireWorldAuthoringUi(ui);
    if (state.closed)
        throw new TypeError("World projection command is unavailable");
    const engine = state.engine();
    setSceneCameraProjection(engine, fovDegrees, near, far);
    return Object.freeze({ command: "projection", values: Object.freeze([
            engine.verticalFov * 180 / Math.PI, engine.nearPlane, engine.farPlane
        ]) });
}
/** AX-APP-406 */
export function requestWorldOrbitCamera(ui:
WorldAuthoringUi, yaw: number, pitch: number, distance: number, targetX: number, targetY: number, targetZ: number): WorldAuthoringReceipt {
    const state = requireWorldAuthoringUi(ui);
    if (state.closed)
        throw new TypeError("World orbit command is unavailable");
    const engine = state.engine();
    setSceneOrbitCamera(engine, yaw, pitch, distance, targetX, targetY, targetZ);
    return Object.freeze({ command: "orbit", values: Object.freeze([engine.yaw, engine.pitch, engine.distance,
            engine.cameraTarget[0]!, engine.cameraTarget[1]!, engine.cameraTarget[2]!]) });
}
/** AX-APP-407 */
export function requestWorldLightDirection(ui: WorldAuthoringUi, x: number, y: number, z: number): WorldAuthoringReceipt {
    const state = requireWorldAuthoringUi(ui);
    if (state.closed)
        throw new TypeError("World light command is unavailable");
    const engine = state.engine();
    setSceneLightDirection(engine, x, y, z);
    return Object.freeze({ command: "light", values: Object.freeze([
            engine.lightDirection[0]!, engine.lightDirection[1]!, engine.lightDirection[2]!
        ]) });
}
/** AX-APP-041 */
export function destroyWorldAuthoringUi(ui: WorldAuthoringUi): void {
    const state = requireWorldAuthoringUi(ui);
    if (state.closed)
        return;
    for (const input of state.projection)
        input.removeEventListener("change", state.onProjection);
    for (const input of state.orbit)
        input.removeEventListener("change", state.onOrbit);
    for (const input of state.light)
        input.removeEventListener("change", state.onLight);
    state.closed = true;
}
