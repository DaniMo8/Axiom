import { commitWorkspaceMultiSceneEdit, type ProjectWorkspace } from "../project/project-workspace.ts";
import { analyzeSceneDependencies, composeSceneStreamingPlan } from "../project/scene-dependency-analysis.ts";
export interface MultiSceneUi {
    readonly activeSceneId: string;
    readonly closed: boolean;
}
export interface MultiSceneCommandReceipt {
    readonly command: string;
    readonly selectedSceneId: string;
    readonly sceneIds: readonly string[];
    readonly activeSceneId: string;
}
export interface MultiSceneActivationReceipt {
    readonly sceneId: string;
    readonly previousSceneId: string;
    readonly changed: boolean;
}
export type MultiSceneActivationPublisher = (sceneId: string) => void | Promise<void>;
interface State {
    root: Document | null;
    workspace: ProjectWorkspace | null;
    list: HTMLElement | null;
    name: HTMLInputElement | null;
    actions: HTMLElement | null;
    status: HTMLOutputElement | null;
    selected: string;
    active: string;
    busy: boolean;
    idFactory: (() => string) | null;
    activate: MultiSceneActivationPublisher | null;
    pendingDelete: Readonly<{ sceneId: string; revision: number }> | null;
    listeners: Array<readonly [
        EventTarget,
        string,
        EventListener
    ]>;
    closed: boolean;
}
const states = new WeakMap<MultiSceneUi, State>();
function requireUi(ui: MultiSceneUi): State {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("multi-scene UI is closed or foreign");
    return state;
}
function startId(state: State): string | null {
    const flow = state.workspace!.project.extensions["axiom.scene-flow"];
    return typeof flow === "object" && flow !== null && !Array.isArray(flow)
        && typeof (flow as Record<string, unknown>)["startSceneId"] === "string" ? (flow as Record<string, string>)["startSceneId"]! : null;
}
function publish(state: State, message: string): void {
    const fragment = state.root!.createDocumentFragment(),
    start = startId(state), issues = analyzeSceneDependencies(state.workspace!.project), preload = state.selected === state.active ? Object.freeze([])
        : Object.freeze([state.selected]), plan = composeSceneStreamingPlan(state.workspace!.project, state.active, preload, 65535);
    for (const scene of state.workspace!.project.scenes) {
        const button = state.root!.createElement("button");
        button.type = "button";
        button.dataset["sceneId"] = scene.id;
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", String(scene.id === state.selected));
        button.textContent = `${scene.name}${scene.id === start ? " · START" : ""}${scene.id === state.active ? " · ACTIVE" : ""}`;
        fragment.append(button);
    }
    state.list!.replaceChildren(fragment);
    state.status!.textContent = `${message} · ${plan.assetEntryIds.length} asset(s) planned`
        + (issues.length === 0 ? "" : ` · ${issues.length} broken reference(s)`);
}
/** AX-APP-202 */
export function initializeMultiSceneUi(root:
Document, workspace: ProjectWorkspace, activeSceneId: string, idFactory: () => string, activate: MultiSceneActivationPublisher): MultiSceneUi {
    const list = root.getElementById("scene-map-list"),
    name = root.getElementById("scene-map-name"), actions = root.getElementById("scene-map-actions"), status = root.getElementById("scene-map-status");
    if (!(list instanceof HTMLElement) || !(name instanceof HTMLInputElement) || !(actions instanceof HTMLElement)
        || !(status instanceof HTMLOutputElement) || workspace.closed || !workspace.project.scenes.some(scene => scene.id === activeSceneId)
        || typeof idFactory !== "function" || typeof activate !== "function")
        throw new Error("multi-scene UI inputs are invalid");
    const state: State = { root, workspace, list, name, actions, status, selected: activeSceneId, active: activeSceneId, busy: false, idFactory,
        activate, pendingDelete: null, listeners: [], closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { activeSceneId: { enumerable: true,
            get: () => state.active }, closed: { enumerable: true, get: () => state.closed } })) as MultiSceneUi;
    states.set(facade, state);
    const onList = ((event: Event) => {
        const target = event.target;
        if (!(target instanceof Element))
            return;
        const id = target.closest<HTMLElement>("[data-scene-id]")?.dataset["sceneId"];
        if (id !== undefined) {
            state.selected = id;
            state.pendingDelete = null;
            publish(state, "Scene selected");
            if (event.type === "dblclick")
                void requestMultiSceneActivation(facade, id).then(() => {
                    publish(state, "Scene activated");
                }).catch(error => {
                    state.status!.textContent = error instanceof Error ? error.message
                        : "Scene activation failed";
                });
        }
    }) as EventListener;
    const onAction = ((event: Event) => {
        const target = event.target;
        if (!(target instanceof Element) || state.busy)
            return;
        const command = target.closest<HTMLElement>("[data-scene-command]")?.dataset["sceneCommand"];
        if (command === undefined)
            return;
        if (command === "delete" && (state.pendingDelete?.sceneId !== state.selected
            || state.pendingDelete.revision !== state.workspace!.project.revision)) {
            const references = [...state.workspace!.project.scenes, ...state.workspace!.project.gameplay]
                .filter(entry => entry.id !== state.selected && JSON.stringify(entry.payload).includes(state.selected));
            state.pendingDelete = Object.freeze({ sceneId: state.selected, revision: state.workspace!.project.revision });
            state.status!.textContent = `Review delete: ${references.length} authored resource(s) reference this Scene. Choose Delete again to confirm.`;
            return;
        }
        void requestMultiSceneCommand(facade, command, state.name!.value.trim()).then(() => {
            state.pendingDelete = null;
            publish(state, "Scene project updated");
        }).catch(error => {
            state.status!.textContent = error instanceof Error ? error.message : "Scene edit failed";
        });
    }) as EventListener;
    for (const [port, type, listener] of [[list, "click", onList], [list, "dblclick", onList],
        [actions, "click", onAction]] as const) {
        port.addEventListener(type, listener);
        state.listeners.push([port, type, listener]);
    }
    publish(state, "Scene map ready");
    return facade;
}
/** AX-APP-203 */
export function refreshMultiSceneUi(ui: MultiSceneUi, activeSceneId?: string): void {
    const state = requireUi(ui);
    if (activeSceneId !== undefined) {
        if (!state.workspace!.project.scenes.some(scene => scene.id === activeSceneId))
            throw new RangeError("active scene is missing");
        state.active = activeSceneId;
    }
    publish(state, "Scene map refreshed");
}
/** AX-APP-413 */
export async function requestMultiSceneCommand(ui: MultiSceneUi, command: string, name = ""): Promise<MultiSceneCommandReceipt> {
    const state = requireUi(ui);
    if (state.busy || !["create", "rename", "duplicate", "delete", "start", "up", "down"].includes(command))
        throw new RangeError("Multi-scene command is unavailable");
    const scenes = state.workspace!.project.scenes, index = scenes.findIndex(scene => scene.id === state.selected);
    let request: Parameters<typeof commitWorkspaceMultiSceneEdit>[1];
    if (command === "create")
        request = Object.freeze({ kind: "create", sceneId: state.idFactory!(), name });
    else if (command === "rename")
        request = Object.freeze({ kind: "rename", sceneId: state.selected, name });
    else if (command === "duplicate")
        request = Object.freeze({ kind: "duplicate", sceneId: state.selected,
            newSceneId: state.idFactory!(), name });
    else if (command === "delete")
        request = Object.freeze({ kind: "delete", sceneId: state.selected });
    else if (command === "start")
        request = Object.freeze({ kind: "set-start", sceneId: state.selected });
    else {
        const destination = command === "up" ? index - 1 : index + 1, ids = scenes.map(scene => scene.id);
        if (destination < 0 || destination >= ids.length)
            throw new RangeError("Multi-scene reorder is unavailable");
        [ids[index], ids[destination]] = [ids[destination]!, ids[index]!];
        request = Object.freeze({ kind: "reorder", sceneIds: Object.freeze(ids) });
    }
    state.busy = true;
    try {
        await commitWorkspaceMultiSceneEdit(state.workspace!, request, state.idFactory!());
        if (command === "create" || command === "duplicate")
            state.selected = state.workspace!.project.scenes.at(-1)!.id;
        else if (command === "delete")
            state.selected = state.workspace!.project.scenes[0]!.id;
        return Object.freeze({ command, selectedSceneId: state.selected,
            sceneIds: Object.freeze(state.workspace!.project.scenes.map(scene => scene.id)), activeSceneId: state.active });
    }
    finally { state.busy = false; }
}
/** AX-APP-438 */
export async function requestMultiSceneActivation(ui: MultiSceneUi, sceneId: string): Promise<MultiSceneActivationReceipt> {
    const state = requireUi(ui);
    if (state.busy || !state.workspace!.project.scenes.some(scene => scene.id === sceneId))
        throw new RangeError("Scene activation target is unavailable");
    const previousSceneId = state.active;
    state.busy = true;
    try {
        await state.activate!(sceneId);
        state.active = sceneId;
        return Object.freeze({ sceneId, previousSceneId, changed: sceneId !== previousSceneId });
    }
    finally { state.busy = false; }
}
/** AX-APP-204 */
export function destroyMultiSceneUi(ui: MultiSceneUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("multi-scene UI is foreign");
    if (state.closed)
        return;
    for (const [port, type, listener] of state.listeners)
        port.removeEventListener(type, listener);
    state.listeners.length = 0;
    state.root = null;
    state.workspace = null;
    state.list = null;
    state.name = null;
    state.actions = null;
    state.status = null;
    state.idFactory = null;
    state.activate = null;
    state.closed = true;
}
