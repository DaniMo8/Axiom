import { compileTypedDataBindings, copyTypedDataBindingDefinitions,
destroyTypedDataBindings, type TypedDataBindingDefinition, type TypedDataBindings } from "../game-data/data-presentation.ts";
export interface TypedDataBindingEditorUi {
    readonly closed: boolean;
}
interface State {
    editor: HTMLTextAreaElement;
    apply: HTMLButtonElement;
    status: HTMLOutputElement;
    bindings: TypedDataBindings | null;
    publish: ((definitions: readonly TypedDataBindingDefinition[]) => void) | null;
    listener: () => void;
    closed: boolean;
}
const states = new WeakMap<TypedDataBindingEditorUi, State>();
function requireUi(owner: TypedDataBindingEditorUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.bindings === null)
        throw new TypeError("typed binding editor is closed or foreign");
    return state;
}
/** AX-TBU-001 */
export function initializeTypedDataBindingEditorUi(root: HTMLElement,
definitions: readonly TypedDataBindingDefinition[], publish: (definitions: readonly TypedDataBindingDefinition[]) => void): TypedDataBindingEditorUi {
    const bindings = compileTypedDataBindings(definitions), editor
    = document.createElement("textarea"), apply = document.createElement("button"), status = document.createElement("output"), state = {} as State;
    editor.value = JSON.stringify(copyTypedDataBindingDefinitions(bindings));
    apply.textContent = "Validate and save bindings";
    const listener = () => {
        try {
            const values = JSON.parse(editor.value) as TypedDataBindingDefinition[], frozen
            = Object.freeze(values.map(value => Object.freeze({ ...value }))), candidate = compileTypedDataBindings(frozen), prior = state.bindings!;
            state.bindings = candidate;
            destroyTypedDataBindings(prior);
            state.publish?.(copyTypedDataBindingDefinitions(candidate));
            status.textContent = `${candidate.count} bindings valid`;
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Bindings are invalid";
        }
    };
    Object.assign(state, { editor, apply, status, bindings, publish, listener, closed: false });
    root.replaceChildren(editor, apply, status);
    apply.addEventListener("click", listener);
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true,
        get: () => state.closed })) as TypedDataBindingEditorUi;
    states.set(owner, state);
    return owner;
}
/** AX-TBU-002 */
export function readTypedDataBindingEditorDefinitions(owner: TypedDataBindingEditorUi): readonly TypedDataBindingDefinition[] {
    return copyTypedDataBindingDefinitions(requireUi(owner).bindings!);
}
/** AX-TBU-003 */
export function replaceTypedDataBindingEditorDefinitions(owner: TypedDataBindingEditorUi, definitions: readonly TypedDataBindingDefinition[]): void {
    const state = requireUi(owner), next = compileTypedDataBindings(definitions), prior = state.bindings!;
    state.bindings = next;
    state.editor.value = JSON.stringify(copyTypedDataBindingDefinitions(next));
    destroyTypedDataBindings(prior);
}
/** AX-TBU-004 */
export function destroyTypedDataBindingEditorUi(owner: TypedDataBindingEditorUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("typed binding editor is foreign");
    if (state.closed)
        return;
    state.apply.removeEventListener("click", state.listener);
    destroyTypedDataBindings(state.bindings!);
    state.bindings = null;
    state.publish = null;
    state.closed = true;
}
