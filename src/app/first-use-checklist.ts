import { compileWorkbenchActionCatalog, type WorkbenchAction } from "./workbench-action-catalog.ts";
export interface FirstUseSnapshot {
    readonly projectName: string;
    readonly worldEntityCount: number;
    readonly hasImportedAsset: boolean;
    readonly eventNodeCount: number;
}
export interface FirstUseStep {
    readonly id: string;
    readonly label: string;
    readonly complete: boolean;
    readonly help: string;
    readonly actionId: string;
}
export interface FirstUseChecklistUi {
    readonly closed: boolean;
}
export type FirstUseSnapshotReader = () => FirstUseSnapshot;
interface PreferenceStore {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}
interface State {
    root: Document | null;
    details: HTMLDetailsElement | null;
    list: HTMLElement | null;
    dismiss: HTMLButtonElement | null;
    actions: readonly WorkbenchAction[];
    reader: FirstUseSnapshotReader | null;
    store: PreferenceStore | null;
    listener: EventListener | null;
    closed: boolean;
}
const states = new WeakMap<FirstUseChecklistUi, State>(), preferenceKey = "axiom.editor.first-use.v1.dismissed";
function requireUi(ui: FirstUseChecklistUi): State {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("First-use UI is closed or foreign");
    return state;
}
/** AX-APP-286 */
export function composeFirstUseChecklist(snapshot: FirstUseSnapshot): readonly FirstUseStep[] {
    if (typeof snapshot !== "object" || snapshot === null || !Object.isFrozen(snapshot)
        || Reflect.ownKeys(snapshot).length !== 4 || typeof snapshot.projectName !== "string" || snapshot.projectName.trim().length < 1
        || snapshot.projectName.length > 256 || !Number.isInteger(snapshot.worldEntityCount) || snapshot.worldEntityCount < 0
        || snapshot.worldEntityCount > 65535 || typeof snapshot.hasImportedAsset !== "boolean"
        || !Number.isInteger(snapshot.eventNodeCount) || snapshot.eventNodeCount < 0 || snapshot.eventNodeCount > 16384)
        throw new RangeError("First-use snapshot is invalid");
    return Object.freeze([
        Object.freeze({ id: "project", label: "Name and save the project", complete: snapshot.projectName !== "Untitled Project",
            help: "Give the project a durable name and create its first recovery checkpoint.", actionId: "project.save" }),
        Object.freeze({ id: "world", label: "Build the scene", complete: snapshot.worldEntityCount > 1,
            help: "Add or generate at least one scene entity.", actionId: "workspace.world" }),
        Object.freeze({ id: "assets", label: "Import an asset", complete: snapshot.hasImportedAsset,
            help: "Import and inspect a reusable project asset.", actionId: "workspace.assets" }),
        Object.freeze({ id: "game", label: "Author gameplay", complete: snapshot.eventNodeCount > 1,
            help: "Create a typed Event beyond the initial entry node.", actionId: "workspace.game" }),
    ]);
}
function render(state: State): void {
    const steps = composeFirstUseChecklist(state.reader!()), fragment = state.root!.createDocumentFragment();
    for (const step of steps) {
        const item = state.root!.createElement("li"), button = state.root!.createElement("button");
        item.textContent = `${step.complete ? "✓" : "○"} ${step.label} — ${step.help} `;
        button.type = "button";
        button.textContent = step.complete ? "Review" : "Go";
        button.dataset["firstUseAction"] = step.actionId;
        item.append(button);
        fragment.append(item);
    }
    state.list!.replaceChildren(fragment);
}
/** AX-APP-287 */
export function initializeFirstUseChecklistUi(root:
Document, actions: readonly WorkbenchAction[], reader: FirstUseSnapshotReader, store: PreferenceStore): FirstUseChecklistUi {
    const details = root.getElementById("first-use-checklist"),
    list = root.getElementById("first-use-checklist-list"), dismiss = root.getElementById("first-use-checklist-dismiss");
    if (!(details instanceof HTMLDetailsElement) || !(list instanceof HTMLElement) || !(dismiss instanceof HTMLButtonElement)
        || typeof reader !== "function" || typeof store?.getItem !== "function" || typeof store.setItem !== "function")
        throw new TypeError("First-use UI initialization is invalid");
    const state: State = { root, details, list, dismiss, actions: compileWorkbenchActionCatalog(actions), reader, store,
        listener: null, closed:
        false }, facade = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as FirstUseChecklistUi;
    details.hidden = store.getItem(preferenceKey) === "1";
    const listener = ((event: Event) => {
        const target = event.target;
        if (!(target instanceof Element))
            return;
        if (target === dismiss) {
            store.setItem(preferenceKey, "1");
            details.hidden = true;
            return;
        }
        const id = target.closest<HTMLElement>("[data-first-use-action]")?.dataset["firstUseAction"];
        const action = state.actions.find(candidate => candidate.id === id);
        if (action !== undefined)
            void Promise.resolve(action.run());
    }) as EventListener;
    state.listener = listener;
    details.addEventListener("click", listener);
    states.set(facade, state);
    render(state);
    return facade;
}
/** AX-APP-288 */
export function refreshFirstUseChecklistUi(ui: FirstUseChecklistUi): void { render(requireUi(ui)); }
/** AX-APP-289 */
export function destroyFirstUseChecklistUi(ui: FirstUseChecklistUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("First-use UI is foreign");
    if (state.closed)
        return;
    state.details!.removeEventListener("click", state.listener!);
    state.root = null;
    state.details = null;
    state.list = null;
    state.dismiss = null;
    state.actions = Object.freeze([]);
    state.reader = null;
    state.store = null;
    state.listener = null;
    state.closed = true;
}
