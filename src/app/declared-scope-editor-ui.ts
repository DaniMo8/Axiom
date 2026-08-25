import { compileDeclaredScopes, copyDeclaredScopes, decodeDeclaredScopes,
destroyDeclaredScopes, encodeDeclaredScopes, type DeclaredScopeAuthority, type DeclaredScopeDefinition } from "../game-data/declared-scope.ts";
export interface DeclaredScopeEditorUi {
    readonly closed: boolean;
}
interface State {
    editor: HTMLTextAreaElement;
    save: HTMLButtonElement;
    status: HTMLOutputElement;
    authority: DeclaredScopeAuthority | null;
    publish: ((definitions: readonly DeclaredScopeDefinition[]) => void) | null;
    listener: () => void;
    closed: boolean;
}
const states = new WeakMap<DeclaredScopeEditorUi, State>();
function requireUi(owner: DeclaredScopeEditorUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.authority === null
        || !Object.isFrozen(owner)) {
        throw new TypeError("scope editor is closed or foreign");
    }
    return state;
}
function candidate(text: string): DeclaredScopeAuthority {
    if (text.length < 2 || text.length > 1048576)
        throw new RangeError("scope editor text is invalid");
    return decodeDeclaredScopes(new TextEncoder().encode(text));
}
/** AX-SCE-001 */
export function initializeDeclaredScopeEditorUi(root: HTMLElement,
definitions: readonly DeclaredScopeDefinition[], publish?: (definitions: readonly DeclaredScopeDefinition[]) => void): DeclaredScopeEditorUi {
    const authority = compileDeclaredScopes(definitions),
    editor = document.createElement("textarea"), save = document.createElement("button"), status = document.createElement("output");
    editor.value = new TextDecoder().decode(encodeDeclaredScopes(authority));
    save.type = "button";
    save.textContent = "Validate scopes";
    root.replaceChildren(editor, save, status);
    const state = {} as State;
    const listener = () => {
        try {
            const next = candidate(editor.value), previous = state.authority!;
            state.authority = next;
            state.publish?.(copyDeclaredScopes(next));
            destroyDeclaredScopes(previous);
            status.textContent = `${next.count} scopes valid`;
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Scopes are invalid";
        }
    };
    Object.assign(state, { editor, save, status, authority, publish: publish ?? null, listener, closed: false });
    save.addEventListener("click", listener);
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as DeclaredScopeEditorUi;
    states.set(facade, state);
    return facade;
}
/** AX-SCE-002 */
export function replaceDeclaredScopeEditorDefinitions(owner: DeclaredScopeEditorUi, definitions: readonly DeclaredScopeDefinition[]): void {
    const state = requireUi(owner), next = compileDeclaredScopes(definitions), previous = state.authority!;
    state.editor.value = new TextDecoder().decode(encodeDeclaredScopes(next));
    state.authority = next;
    destroyDeclaredScopes(previous);
}
/** AX-SCE-003 */
export function readDeclaredScopeEditorDefinitions(owner: DeclaredScopeEditorUi): readonly DeclaredScopeDefinition[] {
    return copyDeclaredScopes(requireUi(owner).authority!);
}
/** AX-SCE-004 */
export function destroyDeclaredScopeEditorUi(owner: DeclaredScopeEditorUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("scope editor is foreign");
    if (state.closed)
        return;
    state.save.removeEventListener("click", state.listener);
    destroyDeclaredScopes(state.authority!);
    state.authority = null;
    state.publish = null;
    state.closed = true;
}
