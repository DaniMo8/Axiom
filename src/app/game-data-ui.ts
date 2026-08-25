import { readGameDataCoordinatorSnapshot,
writeGameDataCoordinatorStat, type GameDataCoordinator, type GameDataCoordinatorStat } from "./game-data-coordinator.ts";
export interface GameDataUi {
    readonly closed: boolean;
}
export type GameDataUiChangePublisher = (stat: GameDataCoordinatorStat, canonicalValue: number) => void;
interface State {
    coordinator: GameDataCoordinator | null;
    inputs: readonly HTMLInputElement[];
    status: HTMLOutputElement | null;
    listeners: readonly EventListener[];
    publisher: GameDataUiChangePublisher | null;
    closed: boolean;
}
const uiStates = new WeakMap<GameDataUi, State>(), names = Object.freeze(["health", "mana", "ammo", "armor"] as const);
function requireGameDataUi(ui: GameDataUi): State {
    const state = uiStates.get(ui);
    if (state === undefined || state.closed || state.coordinator === null || state.status === null || !Object.isFrozen(ui))
        throw new TypeError("game-data UI is closed or foreign");
    return state;
}
function gameDataUiElements(root: Document): readonly [
    readonly HTMLInputElement[],
    HTMLOutputElement
] {
    const inputs = names.map(name => root.querySelector(`#stat-${name}`));
    const status = root.querySelector("#game-data-status");
    if (inputs.some(input => !(input instanceof HTMLInputElement)) || !(status instanceof HTMLOutputElement))
        throw new TypeError("game-data UI elements are missing");
    return [inputs as HTMLInputElement[], status];
}
function syncGameDataUi(state: State): void {
    const snapshot = readGameDataCoordinatorSnapshot(state.coordinator!);
    for (let index = 0; index < names.length; index += 1)
        state.inputs[index]!.value = String(snapshot[names[index]!]);
    const label = snapshot.mode === "edit" ? "Authoring" : snapshot.mode === "play" ? "Play" : "Play paused";
    state.status!.textContent = `${label} data · generation ${snapshot.generation}`;
}
/** AX-APP-082 */
export function initializeGameDataUi(root: Document, coordinator: GameDataCoordinator): GameDataUi {
    const [inputs, status] = gameDataUiElements(root), listeners: EventListener[] = [];
    const state: State = { coordinator, inputs, status, listeners, publisher: null, closed: false };
    for (let index = 0; index < names.length; index += 1) {
        const listener = (() => {
            try {
                const input = inputs[index]!, value = writeGameDataCoordinatorStat(coordinator, names[index]!, input.valueAsNumber);
                input.value = String(value);
                state.publisher?.(names[index]!, value);
                syncGameDataUi(state);
            }
            catch (error) {
                syncGameDataUi(state);
                status.textContent = `Stat update failed: ${error instanceof Error ? error.message : "unknown error"}`;
            }
        }) as EventListener;
        inputs[index]!.addEventListener("change", listener);
        listeners.push(listener);
    }
    const facade = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as GameDataUi;
    uiStates.set(facade, state);
    syncGameDataUi(state);
    return facade;
}
/** AX-APP-083 */
export function refreshGameDataUi(ui: GameDataUi): void { syncGameDataUi(requireGameDataUi(ui)); }
/** AX-APP-088 */
export function setGameDataUiChangePublisher(ui: GameDataUi, publisher: GameDataUiChangePublisher | null): void {
    const state = requireGameDataUi(ui);
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("game-data UI publisher is invalid");
    state.publisher = publisher;
}
/** AX-APP-084 */
export function destroyGameDataUi(ui: GameDataUi): void {
    const state = uiStates.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("game-data UI is foreign");
    if (!state.closed) {
        for (let index = 0; index < state.inputs.length; index += 1)
            state.inputs[index]!.removeEventListener("change", state.listeners[index]!);
        state.coordinator = null;
        state.status = null;
        state.publisher = null;
        state.closed = true;
    }
}
