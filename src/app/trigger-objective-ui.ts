import { drainGameTriggerCoordinatorIntents,
readGameTriggerCoordinatorSnapshot, resetGameTriggerCoordinatorActive, type GameTriggerCoordinator } from "./game-trigger-coordinator.ts";
export interface TriggerObjectiveUi {
    readonly closed: boolean;
}
interface State {
    coordinator: GameTriggerCoordinator | null;
    objectives: HTMLElement | null;
    intents: HTMLElement | null;
    status: HTMLOutputElement | null;
    drain: HTMLButtonElement | null;
    reset: HTMLButtonElement | null;
    onDrain: EventListener;
    onReset: EventListener;
    closed: boolean;
}
const states = new WeakMap<TriggerObjectiveUi, State>();
function requireUi(ui: TriggerObjectiveUi): State {
    const state = states.get(ui);
    if (state === undefined || state.closed || state.coordinator === null || state.objectives === null || state.intents === null
        || state.status === null || state.drain === null || state.reset === null || !Object.isFrozen(ui))
        throw new TypeError("trigger objective UI is closed or foreign");
    return state;
}
function render(state: State): void {
    const snapshot = readGameTriggerCoordinatorSnapshot(state
        .coordinator!), root = state.objectives!.ownerDocument, objectives: HTMLElement[] = [], intents: HTMLElement[] = [];
    for (const objective of snapshot.runtime.objectives) {
        const row = root.createElement("p");
        row.setAttribute("role", "listitem");
        row.textContent = `${objective.id.slice(-4)} · ${objective.state}`;
        objectives.push(row);
    }
    for (const intent of snapshot.runtime.pendingIntents) {
        const row = root.createElement("p");
        row.setAttribute("role", "listitem");
        row.textContent = `${intent.kind} · ${intent.id.slice(-4)}`;
        intents.push(row);
    }
    state.objectives!.replaceChildren(...objectives);
    state.intents!.replaceChildren(...intents);
    state.drain!.disabled = intents.length === 0;
    const label = snapshot.mode === "edit" ? "Authoring" : snapshot.mode === "play" ? "Play" : "Play paused";
    state.status!.textContent = `${label} · ${snapshot.causal.records.length} causal records · ${snapshot.causal.lostTrees} lost trees`;
}
/** AX-APP-085 */
export function initializeTriggerObjectiveUi(root: Document, coordinator: GameTriggerCoordinator): TriggerObjectiveUi {
    const objectives = root.querySelector("#trigger-objective-list"), intents = root.querySelector("#trigger-intent-list"),
    status = root.querySelector("#trigger-status"), drain = root.querySelector("#trigger-drain"), reset = root.querySelector("#trigger-reset");
    if (!(objectives instanceof HTMLElement) || !(intents instanceof HTMLElement) || !(status instanceof HTMLOutputElement)
        || !(drain instanceof HTMLButtonElement) || !(reset instanceof HTMLButtonElement))
        throw new TypeError("trigger objective UI elements are missing");
    let state: State;
    const onDrain = (() => {
        try {
            drainGameTriggerCoordinatorIntents(coordinator);
            render(state);
        }
        catch (error) {
            status.textContent = `Intent handoff failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }) as EventListener, onReset = (() => {
        try {
            resetGameTriggerCoordinatorActive(coordinator, "all");
            render(state);
        }
        catch (error) {
            status.textContent = `Trigger reset failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }) as EventListener;
    state = { coordinator, objectives, intents, status, drain, reset, onDrain, onReset, closed: false };
    drain.addEventListener("click", onDrain);
    reset.addEventListener("click", onReset);
    const facade = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as TriggerObjectiveUi;
    states.set(facade, state);
    render(state);
    return facade;
}
/** AX-APP-097 */
export function refreshTriggerObjectiveUi(ui: TriggerObjectiveUi): void { render(requireUi(ui)); }
/** AX-APP-086 */
export function destroyTriggerObjectiveUi(ui: TriggerObjectiveUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("trigger objective UI is foreign");
    if (!state.closed) {
        state.drain!.removeEventListener("click", state.onDrain);
        state.reset!.removeEventListener("click", state.onReset);
        state.coordinator = null;
        state.objectives = null;
        state.intents = null;
        state.status = null;
        state.drain = null;
        state.reset = null;
        state.closed = true;
    }
}
