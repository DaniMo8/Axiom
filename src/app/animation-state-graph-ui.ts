import { decodeAnimationStateGraph, encodeAnimationStateGraph } from "../animation/state-graph-persistence.ts";
export interface AnimationStateGraphUi {
    readonly closed: boolean;
}
interface State {
    textarea: HTMLTextAreaElement;
    status: HTMLElement;
    validate: HTMLButtonElement;
    save: HTMLButtonElement;
    publish: ((bytes: Uint8Array) => Promise<void>) | null;
    onValidate: () => void;
    onSave: () => void;
    closed: boolean;
}
const states = new WeakMap<AnimationStateGraphUi, State>();
function requireUi(owner: AnimationStateGraphUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("animation graph UI is closed or foreign");
    return state;
}
function candidate(state: State): Uint8Array {
    const bytes = new TextEncoder().encode(state.textarea.value), definition = decodeAnimationStateGraph(bytes);
    return encodeAnimationStateGraph(definition);
}
/** AX-AGU-001 */
export function initializeAnimationStateGraphUi(root:
HTMLElement, initialBytes: Uint8Array, publish: (bytes: Uint8Array) => Promise<void>): AnimationStateGraphUi {
    const textarea = root.querySelector<HTMLTextAreaElement>("[data-animation-graph-source]");
    const status = root.querySelector<HTMLElement>("[data-animation-graph-status]");
    const validate = root.querySelector<HTMLButtonElement>("[data-animation-graph-validate]");
    const save = root.querySelector<HTMLButtonElement>("[data-animation-graph-save]");
    if (textarea === null || status === null || validate === null || save === null || typeof publish !== "function")
        throw new TypeError("animation graph UI ports are missing");
    const state = {} as State;
    Object.assign(state, { textarea, status, validate, save, publish, closed: false });
    state.onValidate = () => {
        try {
            candidate(state);
            status.textContent = "Graph is valid";
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Graph is invalid";
        }
    };
    state.onSave = () => {
        let bytes: Uint8Array;
        try {
            bytes = candidate(state);
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Graph is invalid";
            return;
        }
        save.disabled = true;
        void state.publish!(bytes).then(() => { status.textContent = "Graph saved"; }).catch(error => {
            status.textContent = error instanceof Error ? error.message : "Graph save failed";
        }).finally(() => {
            if (!state.closed)
                save.disabled = false;
        });
    };
    textarea.value = new TextDecoder().decode(initialBytes);
    validate.addEventListener("click", state.onValidate);
    save.addEventListener("click", state.onSave);
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as AnimationStateGraphUi;
    states.set(facade, state);
    return facade;
}
/** AX-AGU-002 */
export function replaceAnimationStateGraphUiDraft(owner: AnimationStateGraphUi, bytes: Uint8Array): void {
    const state = requireUi(owner), definition = decodeAnimationStateGraph(bytes);
    state.textarea.value = new TextDecoder().decode(encodeAnimationStateGraph(definition));
    state.status.textContent = "Graph loaded";
}
/** AX-AGU-003 */
export function destroyAnimationStateGraphUi(owner: AnimationStateGraphUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("animation graph UI is foreign");
    if (state.closed)
        return;
    state.validate.removeEventListener("click", state.onValidate);
    state.save.removeEventListener("click", state.onSave);
    state.publish = null;
    state.closed = true;
}
