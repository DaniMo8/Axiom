import { advanceGameAiCoordinator,
readGameAiCoordinatorSnapshot, setGameAiCoordinatorSchedulingBudget, type GameAiCoordinator, type GameAiEvent } from "./game-ai-coordinator.ts";
export interface GameAiUi {
    readonly closed: boolean;
}
interface State {
    coordinator: GameAiCoordinator | null;
    stateOutput: HTMLOutputElement | null;
    details: HTMLOutputElement | null;
    buttons: HTMLButtonElement[] | null;
    budget: HTMLInputElement | null;
    listeners: EventListener[] | null;
    closed: boolean;
}
const states = new WeakMap<GameAiUi, State>();
function requireUi(owner: GameAiUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.coordinator === null || state.stateOutput === null || state.details === null || state.budget === null
        || state.buttons === null || state.listeners === null || !Object.isFrozen(owner))
        throw new TypeError("game AI UI is closed or foreign");
    return state;
}
function render(state: State): void {
    const snapshot = readGameAiCoordinatorSnapshot(state.coordinator!);
    state.stateOutput!.textContent = snapshot.state;
    state.details!.textContent = `Tick ${snapshot.tick} · waypoint ${snapshot.patrolWaypoint + 1}/4 · ${snapshot.pathStatus} `
        + `${snapshot.corridorCount} nodes · ${snapshot.perceptionRequests} perception request · budget ${snapshot.schedulingBudget} · `
        + `task ${snapshot.activeTask} · ${Object.entries(snapshot.blackboard).map(([key, value]) => `${key}=${value}`).join(", ")} · `
        + `${(snapshot.ownedBytes / 1024).toFixed(1)} KiB`;
}
/** AX-APP-103 */
export function initializeGameAiUi(root: Document, coordinator: GameAiCoordinator): GameAiUi {
    const stateOutput = root.querySelector("#game-ai-state"),
    details = root.querySelector("#game-ai-status"), selectors = ["#game-ai-advance", "#game-ai-alert", "#game-ai-calm", "#game-ai-defeated",
        "#game-ai-budget-apply"], buttons = selectors.map(selector => root.querySelector(selector)), budget = root.querySelector("#game-ai-budget");
    if (!(stateOutput instanceof HTMLOutputElement) || !(details instanceof HTMLOutputElement)
        || buttons.some(button => !(button instanceof HTMLButtonElement)) || !(budget instanceof HTMLInputElement))
        throw new TypeError("game AI UI elements are missing");
    let state: State;
    const events: GameAiEvent[] = ["none", "alert", "calm", "defeated"], listeners = events.map(event => (() => {
        try {
            advanceGameAiCoordinator(coordinator, event, coordinator.tick + 1);
            render(state);
        }
        catch (error) {
            details.textContent = `AI update failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }) as EventListener);
    listeners.push(() => {
        try {
            setGameAiCoordinatorSchedulingBudget(coordinator, budget.valueAsNumber);
            render(state);
        }
        catch (error) {
            details.textContent = `AI budget failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    });
    state = { coordinator, stateOutput, details, buttons: buttons as HTMLButtonElement[], budget, listeners, closed: false };
    for (let index = 0; index < buttons.length; index += 1)
        buttons[index]!.addEventListener("click", listeners[index]!);
    const facade = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as GameAiUi;
    states.set(facade, state);
    render(state);
    return facade;
}
/** AX-APP-104 */
export function refreshGameAiUi(owner: GameAiUi): void { render(requireUi(owner)); }
/** AX-APP-105 */
export function destroyGameAiUi(owner: GameAiUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("game AI UI is foreign");
    if (!state.closed) {
        for (let index = 0; index < state.buttons!.length; index += 1)
            state.buttons![index]!.removeEventListener("click", state.listeners![index]!);
        state.coordinator = null;
        state.stateOutput = null;
        state.details = null;
        state.buttons = null;
        state.budget = null;
        state.listeners = null;
        state.closed = true;
    }
}
