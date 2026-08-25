import { activateNextGameFlowIntent,
decideGameFlowIntent, readGameFlowInboxSnapshot, type GameFlowDecisionReceipt, type GameFlowInbox } from "../scene-flow/game-flow-inbox.ts";
import { resolveGameFlowRoute, type GameFlowRouteCatalog, type GameFlowRouteDefinition } from "../scene-flow/game-flow-routes.ts";
export interface GameFlowUi {
    readonly closed: boolean;
}
export type GameFlowDecisionPublisher = (receipt: GameFlowDecisionReceipt) => void | Promise<void>;
interface State {
    inbox: GameFlowInbox | null;
    routes: GameFlowRouteCatalog | null;
    dialog: HTMLDialogElement | null;
    title: HTMLElement | null;
    message: HTMLElement | null;
    status: HTMLOutputElement | null;
    continueButton: HTMLButtonElement | null;
    dismissButton: HTMLButtonElement | null;
    publisher: GameFlowDecisionPublisher | null;
    onContinue: EventListener;
    onDismiss: EventListener;
    onCancel: EventListener;
    operation: number;
    pending: boolean;
    closed: boolean;
}
const states = new WeakMap<GameFlowUi, State>();
function requireGameFlowUi(owner: GameFlowUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.inbox === null
        || state.routes === null || state.dialog === null || !Object.isFrozen(owner))
        throw new TypeError("game flow UI is closed or foreign");
    return state;
}
function present(state: State): void {
    const snapshot = readGameFlowInboxSnapshot(state.inbox!);
    if (snapshot.active !== null) {
        const route = resolveGameFlowRoute(state.routes!, snapshot.active);
        if (route === null) {
            state.status!.textContent =
                `Game flow ${snapshot.active.id.slice(-4)} has no authored route.`;
            state.continueButton!.disabled = true;
            state.dismissButton!.disabled = true;
            return;
        }
        state.title!.textContent = route.title;
        state.message!.textContent = route.message;
        state.continueButton!.disabled = false;
        state.dismissButton!.disabled = !route.allowDismiss;
        if (!state.dialog!.open)
            state.dialog!.showModal();
        return;
    }
    let next = activateNextGameFlowIntent(state.inbox!);
    while (next !== null && next.kind === "event") {
        state.status!.textContent = `Game event ${next.id.slice(-4)} acknowledged.`;
        next = activateNextGameFlowIntent(state.inbox!);
    }
    if (next !== null)
        present(state);
}
async function publishUiDecision(state: State, action: "dismiss" | "continue"): Promise<void> {
    if (state.pending || state.closed)
        return;
    const active = readGameFlowInboxSnapshot(state.inbox!).active, route: Readonly<GameFlowRouteDefinition> | null = active === null ? null :
        resolveGameFlowRoute(state.routes!, active);
    if (active === null || route === null || (action === "dismiss" && !route.allowDismiss))
        return;
    const generation = state.inbox!.generation, operation = ++state.operation;
    state.pending = true;
    state.continueButton!.disabled = true;
    const finalAction = action === "continue" && route.targetSceneId !== null ? "scene" : action;
    state.dismissButton!.disabled = true;
    try {
        const receipt = decideGameFlowIntent(state.inbox!, Object.freeze({ action: finalAction,
            expectedGeneration: generation, targetSceneId: finalAction === "scene" ? route.targetSceneId : null, flags: route.flags }));
        await state.publisher!(receipt);
        if (state.closed || operation !== state.operation)
            return;
        state.dialog!.close();
        state.status!.textContent = action === "continue" ? "Ending acknowledged; play may continue." : "Ending dismissed.";
    }
    catch (error) {
        if (!state.closed && operation === state.operation)
            state.status!.textContent = `Ending action failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
    finally {
        if (!state.closed && operation === state.operation) {
            state.pending = false;
            present(state);
        }
    }
}
/** AX-APP-115 */
export function initializeGameFlowUi(root: Document, inbox: GameFlowInbox, routes: GameFlowRouteCatalog, publisher: GameFlowDecisionPublisher): GameFlowUi {
    const dialog = root.querySelector("#game-flow-dialog"), title
    = root.querySelector("#game-flow-title"), message = root.querySelector("#game-flow-message"), status = root.querySelector("#game-flow-status"),
    continueButton = root.querySelector("#game-flow-continue"), dismissButton = root.querySelector("#game-flow-dismiss");
    if (!(dialog instanceof HTMLDialogElement) || !(title instanceof HTMLElement)
        || !(message instanceof HTMLElement) || !(status instanceof HTMLOutputElement) || !(continueButton instanceof HTMLButtonElement)
        || !(dismissButton instanceof HTMLButtonElement) || typeof publisher !== "function" || inbox.closed || routes.closed)
        throw new TypeError("game flow UI input is invalid");
    let state: State;
    const onContinue = (() => {
        void publishUiDecision(state, "continue");
    }) as EventListener, onDismiss = (() => { void publishUiDecision(state, "dismiss"); }) as EventListener, onCancel = ((event: Event) => {
        event.preventDefault();
        void publishUiDecision(state, "dismiss");
    }) as EventListener;
    state = { inbox, routes, dialog, title, message, status, continueButton, dismissButton, publisher,
        onContinue, onDismiss, onCancel, operation: 0, pending: false, closed: false };
    continueButton.addEventListener("click", onContinue);
    dismissButton.addEventListener("click", onDismiss);
    dialog.addEventListener("cancel", onCancel);
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as GameFlowUi;
    states.set(owner, state);
    present(state);
    return owner;
}
/** AX-APP-116 */
export function refreshGameFlowUi(owner: GameFlowUi): void { present(requireGameFlowUi(owner)); }
/** AX-APP-117 */
export function destroyGameFlowUi(owner: GameFlowUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("game flow UI is foreign");
    if (state.closed)
        return;
    state.operation += 1;
    state.continueButton!.removeEventListener("click", state.onContinue);
    state.dismissButton!.removeEventListener("click", state.onDismiss);
    state.dialog!.removeEventListener("cancel", state.onCancel);
    if (state.dialog!.open)
        state.dialog!.close();
    state.inbox = null;
    state.routes = null;
    state.dialog = null;
    state.title = null;
    state.message = null;
    state.status = null;
    state.continueButton = null;
    state.dismissButton = null;
    state.publisher = null;
    state.pending = false;
    state.closed = true;
}
