import { compileDerivedValueGraph, copyDerivedValueDefinitions,
destroyDerivedValueGraph, type DerivedValueDefinition, type DerivedValueGraph } from "../game-data/derived-value-graph.ts";
import { decodeDerivedValueDefinitions, encodeDerivedValueDefinitions } from "../game-data/derived-value-persistence.ts";
export interface DerivedValueEditorUi {
    readonly closed: boolean;
}
interface State {
    editor: HTMLTextAreaElement;
    save: HTMLButtonElement;
    status: HTMLOutputElement;
    graph: DerivedValueGraph | null;
    publish: ((definitions: readonly DerivedValueDefinition[]) => void) | null;
    listener: () => void;
    closed: boolean;
}
const states = new WeakMap<DerivedValueEditorUi, State>();
function requireUi(owner: DerivedValueEditorUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)
        || state.graph === null) {
        throw new TypeError("derived editor is closed or foreign");
    }
    return state;
}
function candidate(text: string): {
    graph: DerivedValueGraph;
    definitions: readonly DerivedValueDefinition[];
} {
    if (text.length < 2 || text.length > 1048576)
        throw new RangeError("derived editor text is invalid");
    const definitions = decodeDerivedValueDefinitions(new TextEncoder().encode(text));
    return { graph: compileDerivedValueGraph(definitions), definitions };
}
/** AX-DEX-001 */
export function initializeDerivedValueEditorUi(root: HTMLElement,
definitions: readonly DerivedValueDefinition[], publish?: (definitions: readonly DerivedValueDefinition[]) => void): DerivedValueEditorUi {
    if (publish !== undefined && typeof publish !== "function")
        throw new TypeError("derived editor publisher is invalid");
    const graph = compileDerivedValueGraph(definitions),
    editor = document.createElement("textarea"), save = document.createElement("button"), status = document.createElement("output");
    editor.value = new TextDecoder().decode(encodeDerivedValueDefinitions(definitions));
    save.type = "button";
    save.textContent = "Validate and save";
    root.replaceChildren(editor, save, status);
    const state = {} as State;
    const listener = () => {
        try {
            const next = candidate(editor.value), previous = state.graph!;
            state.graph = next.graph;
            state.publish?.(next.definitions);
            destroyDerivedValueGraph(previous);
            status.textContent = `${next.definitions.length} derived values valid`;
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Derived values are invalid";
        }
    };
    Object.assign(state, { editor, save, status, graph, publish: publish ?? null, listener, closed: false });
    save.addEventListener("click", listener);
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as DerivedValueEditorUi;
    states.set(facade, state);
    return facade;
}
/** AX-DEX-002 */
export function replaceDerivedValueEditorDefinitions(owner: DerivedValueEditorUi, definitions: readonly DerivedValueDefinition[]): void {
    const state = requireUi(owner), next = compileDerivedValueGraph(definitions), previous = state.graph!;
    state.editor.value = new TextDecoder().decode(encodeDerivedValueDefinitions(definitions));
    state.graph = next;
    destroyDerivedValueGraph(previous);
}
/** AX-DEX-003 */
export function readDerivedValueEditorDefinitions(owner: DerivedValueEditorUi): readonly DerivedValueDefinition[] {
    return copyDerivedValueDefinitions(requireUi(owner).graph!);
}
/** AX-DEX-004 */
export function destroyDerivedValueEditorUi(owner: DerivedValueEditorUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("derived editor is foreign");
    if (state.closed)
        return;
    state.save.removeEventListener("click", state.listener);
    destroyDerivedValueGraph(state.graph!);
    state.graph = null;
    state.publish = null;
    state.closed = true;
}
