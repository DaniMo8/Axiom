export type WorldWorkspaceDocument = "scene" | "settings" | "terrain" | "generators";
export interface WorldWorkspace {
    readonly document: WorldWorkspaceDocument;
    readonly closed: boolean;
}
interface State {
    root: HTMLElement | null;
    status: HTMLOutputElement | null;
    buttons: HTMLButtonElement[];
    listeners: Array<readonly [
        HTMLButtonElement,
        string,
        EventListener
    ]>;
    document: WorldWorkspaceDocument;
    closed: boolean;
}
const documents = Object.freeze(["scene", "settings", "terrain", "generators"] as const);
const states = new WeakMap<WorldWorkspace, State>();
function requireWorkspace(workspace: WorldWorkspace): State {
    const state = states.get(workspace);
    if (state === undefined || !Object.isFrozen(workspace) || state.closed)
        throw new TypeError("World workspace is closed or foreign");
    return state;
}
function publish(state: State, documentId: WorldWorkspaceDocument, focus: boolean): void {
    const index = documents.indexOf(documentId);
    if (index < 0)
        throw new RangeError("World document is invalid");
    state.root!.dataset["worldDocument"] = documentId;
    state.document = documentId;
    for (let buttonIndex = 0; buttonIndex < state.buttons.length; buttonIndex += 1) {
        const selected = buttonIndex === index, button = state.buttons[buttonIndex]!;
        button.setAttribute("aria-selected", String(selected));
        button.tabIndex = selected ? 0 : -1;
    }
    const label = documentId === "scene" ? "Scene" : documentId === "settings" ? "World Settings"
        : documentId === "terrain" ? "Terrain" : "Generators";
    state.status!.textContent = `${label} document`;
    if (focus)
        state.buttons[index]!.focus();
}
/** AX-APP-152 */
export function initializeWorldWorkspace(documentValue: Document): WorldWorkspace {
    if (documentValue === null || typeof documentValue !== "object" || typeof documentValue.querySelectorAll !== "function")
        throw new TypeError("World workspace document is invalid");
    const root
    = documentValue.querySelector<HTMLElement>("#axiom-app"), status = documentValue.querySelector<HTMLOutputElement>("#world-document-status"),
    buttons = [...documentValue.querySelectorAll<HTMLButtonElement>("[data-world-document-target]")];
    if (root === null || status === null || !root.isConnected || !status.isConnected || buttons.length !== documents.length
        || buttons.some(button => !button.isConnected || button.getAttribute("role") !== "tab")
        || new Set([root, status, ...buttons]).size !== buttons.length + 2)
        throw new Error("World workspace ports are invalid");
    const declared = buttons.map(button => button.dataset["worldDocumentTarget"]);
    if (declared.some((value, index) => value !== documents[index]) || new Set(declared).size !== documents.length)
        throw new Error("World workspace documents are invalid");
    const state: State = { root, status, buttons, listeners: [], document: "scene", closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { document: { enumerable: true, get: () => state.document },
        closed: { enumerable: true, get: () => state.closed } })) as WorldWorkspace;
    states.set(facade, state);
    for (let index = 0; index < buttons.length; index += 1) {
        const button = buttons[index]!, click = (() => selectWorldWorkspaceDocument(facade, documents[index]!, false)) as EventListener;
        const key = ((event: Event) => {
            const keyboard = event as KeyboardEvent;
            let target = index;
            if (keyboard.key === "ArrowDown" || keyboard.key === "ArrowRight")
                target = (index + 1) % documents.length;
            else if (keyboard.key === "ArrowUp" || keyboard.key === "ArrowLeft")
                target = (index + documents.length - 1) % documents.length;
            else if (keyboard.key === "Home")
                target = 0;
            else if (keyboard.key === "End")
                target = documents.length - 1;
            else
                return;
            keyboard.preventDefault();
            selectWorldWorkspaceDocument(facade, documents[target]!, true);
        }) as EventListener;
        for (const [type, listener] of [["click", click], ["keydown", key]] as const) {
            button.addEventListener(type, listener);
            state.listeners.push([button, type, listener]);
        }
    }
    publish(state, "scene", false);
    return facade;
}
/** AX-APP-153 */
export function selectWorldWorkspaceDocument(workspace: WorldWorkspace, documentId: WorldWorkspaceDocument, focus = false): void {
    const state = requireWorkspace(workspace);
    if (typeof focus !== "boolean")
        throw new TypeError("World workspace focus policy is invalid");
    publish(state, documentId, focus);
}
/** AX-APP-154 */
export function destroyWorldWorkspace(workspace: WorldWorkspace): void {
    const state = states.get(workspace);
    if (state === undefined || !Object.isFrozen(workspace))
        throw new TypeError("World workspace is foreign");
    if (state.closed)
        return;
    state.closed = true;
    for (const [button, type, listener] of state.listeners)
        button.removeEventListener(type, listener);
    state.listeners.length = 0;
    state.buttons.length = 0;
    state.root = null;
    state.status = null;
}
