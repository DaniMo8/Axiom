import { createProjectIdGenerator } from "../project/project-identity.ts";
import { closeIndexedDbProjectStore, openIndexedDbProjectStore, type IndexedDbProjectStore } from "../platform/indexeddb-project-store.ts";
import { closeProjectWorkspace, createProjectWorkspace, exportWorkspaceProject,
newWorkspaceProject, openWorkspaceProject, saveWorkspaceProjectV2, type ProjectWorkspace } from "../project/project-workspace.ts";
export interface ProjectUi {
    readonly workspace: ProjectWorkspace;
    readonly closed: boolean;
}
export interface ProjectUiChange {
    readonly kind: "new" | "open";
    readonly projectId: string;
    readonly revision: number;
}
export interface ProjectUiOperationReceipt {
    readonly operation: number;
    readonly kind: "new" | "open" | "save";
    readonly outcome: "complete" | "failed";
    readonly projectId: string;
    readonly revision: number;
    readonly message: string | null;
}
export type ProjectUiChangePublisher = (change: ProjectUiChange) => Promise<void>;
export type ProjectUiSavePublisher = () => Promise<void>;
interface ProjectUiState {
    readonly root: Document;
    readonly name: HTMLInputElement;
    readonly newButton: HTMLButtonElement;
    readonly openButton: HTMLButtonElement;
    readonly saveButton: HTMLButtonElement;
    readonly saveAsButton: HTMLButtonElement;
    readonly recent: HTMLSelectElement;
    readonly openRecentButton: HTMLButtonElement;
    readonly fileInput: HTMLInputElement;
    readonly status: HTMLOutputElement;
    readonly listeners: Array<readonly [
        EventTarget,
        string,
        EventListener
    ]>;
    workspace: ProjectWorkspace;
    store: IndexedDbProjectStore | null;
    publisher: ProjectUiChangePublisher | null;
    savePublisher: ProjectUiSavePublisher | null;
    busy: boolean;
    externalBusy: boolean;
    operation: number;
    receipt: ProjectUiOperationReceipt | null;
    pending: Promise<ProjectUiOperationReceipt> | null;
    requestNew: ((name: string) => Promise<ProjectUiOperationReceipt>) | null;
    requestOpen: ((bytes: Uint8Array) => Promise<ProjectUiOperationReceipt>) | null;
    requestSave: ((chooseLocation: boolean) => Promise<ProjectUiOperationReceipt>) | null;
    saveHandle: ProjectUiFileHandle | null;
    closed: boolean;
}
interface ProjectUiFileHandle {
    createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void>; abort?(reason?: unknown): Promise<void> }>;
}
const projectUis = new WeakMap<ProjectUi, ProjectUiState>(), ACTIVE_KEY = "axiom.activeProjectId.v1";
const OWNER_KEY = "axiom.writerOwner.v1", OWNER_TOKEN = /^[0-9a-f]{32}$/u;
function projectUiElement<T extends Element>(root: Document, selector: string, constructor: {
    new (...args: never[]): T;
}): T {
    const element = root.querySelector(selector);
    if (!(element instanceof constructor))
        throw new TypeError(`project UI is missing ${selector}`);
    return element;
}
function projectUiRandomHex(byteCount: 16): string {
    if (typeof crypto?.getRandomValues !== "function")
        throw new TypeError("cryptographic entropy is unavailable");
    const bytes = new Uint8Array(byteCount);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}
function projectUiNow(): number {
    const value = Math.floor(performance.timeOrigin + performance.now());
    if (!Number.isSafeInteger(value) || value < 0 || value > 281474976710655)
        throw new RangeError("project UI clock is invalid");
    return value;
}
function projectUiSync(state: ProjectUiState, message?: string): void {
    state.name.value = state.workspace.projectName;
    state.newButton.disabled = state.busy || state.externalBusy;
    state.openButton.disabled = state.busy || state.externalBusy;
    state.saveButton.disabled = state.busy || state.externalBusy;
    state.saveAsButton.disabled = state.busy || state.externalBusy;
    state.openRecentButton.disabled = state.busy || state.externalBusy || state.recent.value.length === 0;
    state.fileInput.disabled = state.busy || state.externalBusy;
    const mode = state.workspace.autosaveState === "saved" ? "Autosaved" : state.workspace.autosaveState === "read-only"
        ? "Read-only — another tab owns autosave" : "Autosave unavailable — portable Save still works";
    state.status.textContent = message ?? `${state.workspace.projectName} · ${mode}`;
}
async function projectUiSavePortable(bytes: Uint8Array, fileName: string, root: Document, current: ProjectUiFileHandle | null,
chooseLocation: boolean): Promise<readonly ["chosen-location" | "downloads", ProjectUiFileHandle | null]> {
    const picker = (globalThis as typeof globalThis & {
        showSaveFilePicker?: (options: Readonly<Record<string, unknown>>) => Promise<ProjectUiFileHandle>;
    }).showSaveFilePicker;
    const blob = new Blob([bytes.slice().buffer], { type: "application/vnd.axiom.project-v2" });
    if (current !== null || typeof picker === "function") {
        const handle = current !== null && !chooseLocation ? current : await picker!.call(globalThis, Object.freeze({
            id: "axiom-project", suggestedName: fileName,
            types: Object.freeze([Object.freeze({ description: "Axiom project", accept: Object.freeze({
                "application/vnd.axiom.project-v2": Object.freeze([".axiom2"])
            }) })])
        }));
        const writable = await handle.createWritable();
        try {
            await writable.write(blob);
            await writable.close();
        }
        catch (error) {
            try {
                await writable.abort?.(error);
            }
            catch (_failure) { /* original write failure remains authoritative */ }
            throw error;
        }
        return Object.freeze(["chosen-location", handle] as const);
    }
    const url = URL.createObjectURL(blob);
    const anchor = root.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.hidden = true;
    root.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    return Object.freeze(["downloads", null] as const);
}
function projectUiRemember(projectId: string, projectName: string): void {
    try {
        globalThis.localStorage?.setItem(ACTIVE_KEY, projectId);
        const key = "axiom.recentProjects.v1", parsed: unknown = JSON.parse(globalThis.localStorage?.getItem(key) ?? "[]");
        const recent = (Array.isArray(parsed) ? parsed : []).filter(value => typeof value === "object" && value !== null
            && (value as { projectId?: unknown }).projectId !== projectId).slice(0, 7);
        recent.unshift({ projectId, projectName: projectName.slice(0, 128) });
        globalThis.localStorage?.setItem(key, JSON.stringify(recent));
    }
    catch (_failure) { /* locator is advisory */ }
}
function projectUiOwnerToken(): string {
    try {
        const existing = globalThis.sessionStorage?.getItem(OWNER_KEY);
        if (existing !== null && existing !== undefined && OWNER_TOKEN.test(existing))
            return existing;
        const created = projectUiRandomHex(16);
        globalThis.sessionStorage?.setItem(OWNER_KEY, created);
        return created;
    }
    catch (_failure) {
        return projectUiRandomHex(16);
    }
}
async function publishProjectUiChange(state: ProjectUiState, kind: "new" | "open"): Promise<void> {
    const publisher = state.publisher;
    if (publisher === null)
        return;
    const project = state.workspace.project;
    await publisher(Object.freeze({ kind, projectId: project.projectId, revision: project.revision }));
}
/** AX-APP-023 */
export async function initializeProjectUi(root: Document): Promise<ProjectUi> {
    const name = projectUiElement(root, "#project-name", HTMLInputElement);
    const newButton = projectUiElement(root, "#new-project", HTMLButtonElement);
    const openButton = projectUiElement(root, "#open-project", HTMLButtonElement);
    const saveButton = projectUiElement(root, "#save-project", HTMLButtonElement);
    const saveAsButton = projectUiElement(root, "#save-project-as", HTMLButtonElement);
    const recent = projectUiElement(root, "#recent-project", HTMLSelectElement);
    const openRecentButton = projectUiElement(root, "#open-recent-project", HTMLButtonElement);
    const fileInput = projectUiElement(root, "#project-open-input", HTMLInputElement);
    const status = projectUiElement(root, "#project-status", HTMLOutputElement);
    const ownerToken = projectUiOwnerToken(), generator = createProjectIdGenerator();
    const entropy = (output: Uint8Array) => crypto.getRandomValues(output);
    const sha = async (bytes: Uint8Array) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
    let store: IndexedDbProjectStore | null = null, activeProjectId: string | null = null, workspace: ProjectWorkspace;
    let recoveryMessage: string | undefined;
    try {
        if (globalThis.indexedDB !== undefined)
            store = await openIndexedDbProjectStore(globalThis.indexedDB, "axiom-projects", 1);
        try {
            activeProjectId = globalThis.localStorage?.getItem(ACTIVE_KEY) ?? null;
        }
        catch (_failure) {
            activeProjectId = null;
        }
        workspace = await createProjectWorkspace(store, activeProjectId, ownerToken, projectUiNow(), 15000, sha, generator, entropy, "Untitled Project");
    }
    catch (_failure) {
        if (store !== null && !store.closed)
            closeIndexedDbProjectStore(store);
        store = null;
        workspace = await createProjectWorkspace(null, null, ownerToken, projectUiNow(), 15000, sha, generator, entropy, "Untitled Project");
        recoveryMessage = activeProjectId === null ? "Autosave storage is unavailable — portable Save still works"
            : "The previous project could not be restored. A safe blank project was opened; stored data was not changed.";
    }
    try {
        const parsed: unknown = JSON.parse(globalThis.localStorage?.getItem("axiom.recentProjects.v1") ?? "[]");
        if (Array.isArray(parsed))
            recent.replaceChildren(...parsed.slice(0, 8).flatMap(value => typeof value === "object" && value !== null
                && typeof (value as { projectId?: unknown }).projectId === "string"
                && typeof (value as { projectName?: unknown }).projectName === "string"
                ? [new Option((value as { projectName: string }).projectName, (value as { projectId: string }).projectId)] : []));
    }
    catch (_failure) { recent.replaceChildren(); }
    const state: ProjectUiState = { root, name, newButton, openButton, saveButton, saveAsButton, recent, openRecentButton,
        fileInput, status, listeners: [],
        workspace, store, publisher: null, savePublisher: null, busy: false, externalBusy: false,
        operation: 0, receipt: null, pending: null, requestNew: null, saveHandle: null,
        requestOpen: null, requestSave: null, closed: false };
    const publishReceipt = (receipt: ProjectUiOperationReceipt): ProjectUiOperationReceipt => {
        state.receipt = receipt;
        return receipt;
    };
    const operation = async (work: () => Promise<void>, success: () => string, kind: "new" | "open"): Promise<ProjectUiOperationReceipt> => {
        if (state.busy || state.externalBusy || state.closed)
            throw new Error("project operation is unavailable");
        const operationId = ++state.operation;
        state.busy = true;
        projectUiSync(state, "Working…");
        let projectPublished = false;
        const rollback = exportWorkspaceProject(state.workspace).bytes;
        try {
            await work();
            projectPublished = true;
            projectUiRemember(state.workspace.projectId, state.workspace.projectName);
            await publishProjectUiChange(state, kind);
            state.busy = false;
            if (!state.closed)
                projectUiSync(state, success());
            return publishReceipt(Object.freeze({ operation: operationId, kind, outcome: "complete", projectId: state.workspace.projectId,
                revision: state.workspace.project.revision, message: null }));
        }
        catch (error) {
            let rollbackFailure: unknown = null;
            if (projectPublished)
                try {
                    await openWorkspaceProject(state.workspace, rollback, projectUiNow());
                    projectUiRemember(state.workspace.projectId, state.workspace.projectName);
                    await publishProjectUiChange(state, "open");
                }
                catch (failure) {
                    rollbackFailure = failure;
                }
            state.busy = false;
            if (!state.closed) {
                const message = error instanceof Error ? error.message : "unknown error";
                const openFailure = "Project not opened. It may be damaged or from a newer Axiom version. "
                    + "Your current project was kept; choose another file or create a new project.";
                projectUiSync(state, !projectPublished && kind === "open"
                    ? openFailure
                    : projectPublished ? rollbackFailure === null
                    ? `Project synchronization failed and was rolled back: ${message}`
                    : `Project synchronization failed: ${message}; rollback failed: ${rollbackFailure instanceof Error
                        ? rollbackFailure.message : "unknown error"}` : `Project operation failed: ${message}`);
            }
            return publishReceipt(Object.freeze({ operation: operationId, kind, outcome: "failed", projectId: state.workspace.projectId,
                revision: state.workspace.project.revision, message: error instanceof Error ? error.message : "unknown error" }));
        }
    };
    const begin = (work: Promise<ProjectUiOperationReceipt>): Promise<ProjectUiOperationReceipt> => {
        state.pending = work.finally(() => { state.pending = null; });
        return state.pending;
    };
    state.requestNew = name => begin(operation(async () => {
        await newWorkspaceProject(state.workspace, name, projectUiNow());
        state.saveHandle = null;
    }, () => "New project created", "new"));
    state.requestOpen = bytes => begin(operation(async () => {
        if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > 67108864)
            throw new RangeError("project file size is invalid");
        await openWorkspaceProject(state.workspace, bytes, projectUiNow());
        state.saveHandle = null;
    }, () => "Project opened", "open"));
    state.requestSave = chooseLocation => begin((async () => {
        if (state.busy || state.externalBusy || state.closed)
            throw new Error("project Save request is unavailable");
        state.busy = true;
        const operationId = ++state.operation;
        projectUiSync(state, "Saving…");
        try {
            await state.savePublisher?.();
            const exported = await saveWorkspaceProjectV2(state.workspace);
            const [destination, handle] = await projectUiSavePortable(exported.bytes, exported.fileName, state.root,
                state.saveHandle, chooseLocation);
            state.saveHandle = handle;
            state.busy = false;
            projectUiSync(state, destination === "chosen-location"
                ? "Portable project saved to chosen location" : "Portable project saved to Downloads");
            return publishReceipt(Object.freeze({ operation: operationId, kind: "save", outcome: "complete",
                projectId: state.workspace.projectId, revision: state.workspace.project.revision, message: null }));
        }
        catch (error) {
            state.busy = false;
            const message = error instanceof Error ? error.message : "unknown error";
            projectUiSync(state, `Save failed: ${message}`);
            return publishReceipt(Object.freeze({ operation: operationId, kind: "save", outcome: "failed",
                projectId: state.workspace.projectId, revision: state.workspace.project.revision, message }));
        }
    })());
    const onNew = (() => {
        const requested = state.name.value.trim() || "Untitled Project";
        void state.requestNew?.(requested);
    }) as EventListener;
    const onOpen = (() => {
        if (!state.busy)
            state.fileInput.click();
    }) as EventListener;
    const onFile = (() => {
        const file = state.fileInput.files?.[0];
        if (file === undefined)
            return;
        void begin(operation(async () => {
            if (file.size < 2 || file.size > 67108864)
                throw new RangeError("project file size is invalid");
            await openWorkspaceProject(state.workspace, new Uint8Array(await file.arrayBuffer()), projectUiNow());
        }, () => "Project opened", "open")).finally(() => { state.fileInput.value = ""; });
    }) as EventListener;
    const onSave = (() => {
        void state.requestSave?.(false);
    }) as EventListener;
    const onSaveAs = (() => {
        void state.requestSave?.(true);
    }) as EventListener;
    const onRecent = (() => {
        if (!state.busy && state.recent.value) {
            globalThis.localStorage?.setItem(ACTIVE_KEY, state.recent.value);
            state.root.defaultView?.location.reload();
        }
    }) as EventListener;
    for (const [target, type, listener] of [[newButton, "click", onNew], [openButton, "click", onOpen],
        [fileInput, "change", onFile], [saveButton, "click", onSave], [saveAsButton, "click", onSaveAs],
        [recent, "change", (() => projectUiSync(state)) as EventListener], [openRecentButton, "click", onRecent]] as const) {
        target.addEventListener(type, listener);
        state.listeners.push([target, type, listener]);
    }
    projectUiRemember(workspace.projectId, workspace.projectName);
    projectUiSync(state, recoveryMessage);
    const facade = Object.freeze(Object.defineProperties({}, { workspace: { enumerable: true, get: () => state.workspace },
        closed: { enumerable: true, get: () => state.closed } })) as ProjectUi;
    projectUis.set(facade, state);
    return facade;
}
/** AX-APP-024 */
export function destroyProjectUi(ui: ProjectUi): void {
    const state = projectUis.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("project UI is foreign");
    if (!state.closed) {
        state.closed = true;
        for (const [target, type, listener] of state.listeners)
            target.removeEventListener(type, listener);
        state.publisher = null;
        state.savePublisher = null;
        closeProjectWorkspace(state.workspace);
        if (state.store !== null && !state.store.closed)
            closeIndexedDbProjectStore(state.store);
    }
}
/** AX-APP-069 */
export function setProjectUiChangePublisher(ui: ProjectUi, publisher: ProjectUiChangePublisher | null): void {
    const state = projectUis.get(ui);
    if (state === undefined || !Object.isFrozen(ui) || state.closed)
        throw new TypeError("project UI is closed or foreign");
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("project UI publisher is invalid");
    if (state.busy)
        throw new Error("project UI operation is already in progress");
    state.publisher = publisher;
}
/** AX-APP-081 */
export function setProjectUiSavePublisher(ui: ProjectUi, publisher: ProjectUiSavePublisher | null): void {
    const state = projectUis.get(ui);
    if (state === undefined || !Object.isFrozen(ui) || state.closed)
        throw new TypeError("project UI is closed or foreign");
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("project UI Save publisher is invalid");
    if (state.busy)
        throw new Error("project UI operation is already in progress");
    state.savePublisher = publisher;
}
/** AX-APP-313 */
export function setProjectUiExternalBusy(ui: ProjectUi, busy: boolean): void {
    const state = projectUis.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || typeof busy !== "boolean")
        throw new TypeError("project UI external busy state is invalid");
    state.externalBusy = busy;
    projectUiSync(state);
}
/** AX-APP-318 */
export function copyProjectUiOperationReceipt(ui: ProjectUi): ProjectUiOperationReceipt | null {
    const state = projectUis.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("project UI is closed or foreign");
    return state.receipt === null ? null : Object.freeze({ ...state.receipt });
}
/** AX-APP-319 */
export function requestProjectUiSave(ui: ProjectUi): Promise<ProjectUiOperationReceipt> {
    const state = projectUis.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || state.busy || state.externalBusy)
        return Promise.reject(new TypeError("project Save request is unavailable"));
    if (state.requestSave === null)
        return Promise.reject(new Error("project Save request is not initialized"));
    return state.requestSave(false);
}
/** AX-APP-320 */
export function requestProjectUiNew(ui: ProjectUi, name: string): Promise<ProjectUiOperationReceipt> {
    const state = projectUis.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || state.busy || state.externalBusy
        || typeof name !== "string" || name.trim().length < 1 || name.length > 128 || state.requestNew === null)
        return Promise.reject(new TypeError("project New request is unavailable"));
    return state.requestNew(name.trim());
}
/** AX-APP-321 */
export function requestProjectUiOpen(ui: ProjectUi, bytes: Uint8Array): Promise<ProjectUiOperationReceipt> {
    const state = projectUis.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || state.busy || state.externalBusy
        || !(bytes instanceof Uint8Array) || state.requestOpen === null)
        return Promise.reject(new TypeError("project Open request is unavailable"));
    return state.requestOpen(bytes.slice());
}
/** AX-APP-322 */
export function awaitProjectUiOperation(ui: ProjectUi): Promise<ProjectUiOperationReceipt | null> {
    const state = projectUis.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        return Promise.reject(new TypeError("project UI is closed or foreign"));
    return state.pending ?? Promise.resolve(copyProjectUiOperationReceipt(ui));
}
/** AX-APP-175 */
export async function materializeProjectUiProject(ui: ProjectUi, name: string, materialize: () => Promise<void>): Promise<void> {
    const state = projectUis.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || state.busy || typeof materialize !== "function")
        throw new TypeError("project UI materialization input is invalid");
    const rollback = exportWorkspaceProject(state.workspace).bytes;
    state.busy = true;
    projectUiSync(state, "Creating template project…");
    try {
        await newWorkspaceProject(state.workspace, name, projectUiNow());
        await publishProjectUiChange(state, "new");
        await materialize();
        projectUiRemember(state.workspace.projectId, state.workspace.projectName);
        state.busy = false;
        projectUiSync(state, "Template project created");
    }
    catch (error) {
        await openWorkspaceProject(state.workspace, rollback, projectUiNow());
        await publishProjectUiChange(state, "open");
        state.busy = false;
        projectUiSync(state, `Template creation rolled back: ${error instanceof Error ? error.message : "unknown error"}`);
        throw error;
    }
}
/** AX-APP-176 */
export async function persistProjectUiMaterialization(ui: ProjectUi): Promise<void> {
    const state = projectUis.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || state.savePublisher === null)
        throw new TypeError("project UI materialization persistence is unavailable");
    await state.savePublisher();
}
