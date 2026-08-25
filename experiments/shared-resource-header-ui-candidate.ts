import type { CandidateHeaderAction, CandidateResourceHeader } from "./shared-resource-header-candidate.ts";

export interface CandidateResourceHeaderUi {
    readonly closed: boolean;
}
export type CandidateHeaderInvoker = (action: CandidateHeaderAction) => void;
interface UiState {
    root: HTMLElement | null;
    buttons: HTMLButtonElement[];
    listeners: Array<readonly [HTMLButtonElement, EventListener]>;
    closed: boolean;
}
const states = new WeakMap<CandidateResourceHeaderUi, UiState>();
function requireUi(value: CandidateResourceHeaderUi): UiState {
    const state = states.get(value);
    if (state === undefined || !Object.isFrozen(value) || state.closed) throw new TypeError("resource header UI is closed or foreign");
    return state;
}
function validHeader(value: CandidateResourceHeader): void {
    if (!Object.isFrozen(value) || !Object.isFrozen(value.id) || !Object.isFrozen(value.actions) || value.actions.length !== 4
        || value.actions.some(action => !Object.isFrozen(action))) throw new TypeError("resource header projection is invalid");
}

/** Isolated R3 DOM candidate. It is not production-importable or approved. */
export function candidateMountProjectResourceHeader(root: HTMLElement, header: CandidateResourceHeader,
invoker: CandidateHeaderInvoker): CandidateResourceHeaderUi {
    if (root === null || typeof root !== "object" || root.ownerDocument === null || !root.isConnected || typeof root.replaceChildren !== "function")
        throw new TypeError("resource header root is invalid");
    if (typeof invoker !== "function") throw new TypeError("resource header invoker is invalid");
    validHeader(header);
    const documentValue = root.ownerDocument, title = documentValue.createElement("h2"), id = documentValue.createElement("code"),
        validation = documentValue.createElement("span"), actions = documentValue.createElement("div"), status = documentValue.createElement("output"),
        buttons: HTMLButtonElement[] = [], listeners: Array<readonly [HTMLButtonElement, EventListener]> = [];
    title.textContent = header.name;
    id.textContent = header.canonicalId;
    id.setAttribute("aria-label", `Resource ID ${header.canonicalId}`);
    validation.textContent = header.validation;
    validation.setAttribute("aria-label", `Validation ${header.validation}`);
    actions.setAttribute("role", "group");
    actions.setAttribute("aria-label", `Actions for ${header.name}`);
    status.setAttribute("role", "status");
    for (let index = 0; index < header.actions.length; index += 1) {
        const projected = header.actions[index]!, button = documentValue.createElement("button");
        button.type = "button";
        button.textContent = projected.label;
        button.setAttribute("aria-label", projected.accessibleName);
        button.dataset["actionKind"] = projected.kind;
        button.disabled = !projected.enabled;
        if (!projected.enabled) {
            const reason = documentValue.createElement("span"), reasonId = `resource-action-reason-${index}`;
            reason.id = reasonId;
            reason.textContent = projected.disabledReason!;
            reason.dataset["disabledReason"] = projected.kind;
            button.setAttribute("aria-describedby", reasonId);
            actions.append(button, reason);
        } else {
            const onClick = (() => {
                try { invoker(projected); status.textContent = `${projected.label} requested.`; }
                catch (error) { status.textContent = `${projected.label} failed: ${error instanceof Error ? error.message : "unknown error"}`; }
            }) as EventListener;
            button.addEventListener("click", onClick);
            listeners.push([button, onClick]);
            actions.append(button);
        }
        buttons.push(button);
    }
    root.replaceChildren(title, id, validation, actions, status);
    const state: UiState = { root, buttons, listeners, closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        closed: { enumerable: true, get: () => state.closed }
    })) as CandidateResourceHeaderUi;
    states.set(facade, state);
    return facade;
}

/** Isolated R3 DOM candidate teardown. */
export function candidateDestroyProjectResourceHeader(ui: CandidateResourceHeaderUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui)) throw new TypeError("resource header UI is foreign");
    if (state.closed) return;
    state.closed = true;
    for (const [button, listener] of state.listeners) button.removeEventListener("click", listener);
    state.listeners.length = 0;
    state.buttons.length = 0;
    state.root?.replaceChildren();
    state.root = null;
}

/** Isolated R3 DOM candidate lifecycle assertion. */
export function candidateAssertProjectResourceHeaderOpen(ui: CandidateResourceHeaderUi): void { requireUi(ui); }
