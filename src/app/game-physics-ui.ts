import { advanceGamePhysicsCoordinator,
readGamePhysicsCoordinatorSnapshot, type GamePhysicsAction, type GamePhysicsCoordinator } from "./game-physics-coordinator.ts";
export interface GamePhysicsUi {
    readonly closed: boolean;
}
interface State {
    coordinator: GamePhysicsCoordinator | null;
    position: HTMLOutputElement | null;
    status: HTMLOutputElement | null;
    buttons: HTMLButtonElement[] | null;
    listeners: EventListener[] | null;
    closed: boolean;
}
const states = new WeakMap<GamePhysicsUi, State>();
function requireUi(owner: GamePhysicsUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.coordinator === null || state.position === null || state.status === null
        || state.buttons === null || state.listeners === null || !Object.isFrozen(owner))
        throw new TypeError("game physics UI is closed or foreign");
    return state;
}
function render(state: State): void {
    const snapshot = readGamePhysicsCoordinatorSnapshot(state.coordinator!);
    state.position!.textContent = `${snapshot.positionY.toFixed(3)} m`;
    state.status!.textContent = `Tick ${snapshot.tick} · velocity ${snapshot.velocityY.toFixed(3)} m/s · ${snapshot.contacts} contacts · `
        + `${snapshot.ccdClamps} CCD clamps · ${(snapshot.ownedBytes / 1024).toFixed(1)} KiB · hash ${snapshot.stateHash}`;
}
/** AX-APP-112 */
export function initializeGamePhysicsUi(root: Document, coordinator: GamePhysicsCoordinator): GamePhysicsUi {
    const position = root.querySelector("#game-physics-position"), status = root.querySelector("#game-physics-status"),
    buttons = ["#game-physics-step", "#game-physics-impulse", "#game-physics-reset"].map(selector => root.querySelector(selector));
    if (!(position instanceof HTMLOutputElement) || !(status instanceof HTMLOutputElement)
        || buttons.some(button => !(button instanceof HTMLButtonElement)))
        throw new TypeError("game physics UI elements are missing");
    let state: State;
    const actions: GamePhysicsAction[] = ["step", "impulse", "reset"], listeners = actions.map(action => (() => {
        try {
            advanceGamePhysicsCoordinator(coordinator, action);
            render(state);
        }
        catch (error) {
            status.textContent = `Physics update failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }) as EventListener);
    state = { coordinator, position, status, buttons: buttons as HTMLButtonElement[], listeners, closed: false };
    for (let index = 0; index < buttons.length; index += 1)
        buttons[index]!.addEventListener("click", listeners[index]!);
    const facade = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as GamePhysicsUi;
    states.set(facade, state);
    render(state);
    return facade;
}
/** AX-APP-113 */
export function refreshGamePhysicsUi(owner: GamePhysicsUi): void { render(requireUi(owner)); }
/** AX-APP-114 */
export function destroyGamePhysicsUi(owner: GamePhysicsUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("game physics UI is foreign");
    if (!state.closed) {
        for (let index = 0; index < state.buttons!.length; index += 1)
            state.buttons![index]!.removeEventListener("click", state.listeners![index]!);
        state.coordinator = null;
        state.position = null;
        state.status = null;
        state.buttons = null;
        state.listeners = null;
        state.closed = true;
    }
}
