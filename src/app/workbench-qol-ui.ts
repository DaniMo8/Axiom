import type { ProjectWorkspace } from "../project/project-workspace.ts";
import type { WorldSceneSession } from "../world/world-scene-session.ts";
import { redoWorldSceneSession, undoWorldSceneSession } from "../world/world-scene-session.ts";
import { compileWorkbenchActionCatalog, queryWorkbenchActionCatalog, type WorkbenchAction } from "./workbench-action-catalog.ts";
export type WorkbenchCommand = WorkbenchAction;
export interface WorkbenchQolUi {
    readonly commandCount: number;
    readonly dirty: boolean;
    readonly closed: boolean;
}
export interface WorkbenchAuthorityStatus {
    readonly domain: string;
    readonly dirty: boolean;
    readonly undoCount: number;
    readonly redoCount: number;
    readonly recovery: string | null;
}
export interface WorkbenchAuthorityStatusSnapshot {
    readonly dirty: boolean;
    readonly worldUndoCount: number;
    readonly worldRedoCount: number;
    readonly autosaveState: ProjectWorkspace["autosaveState"];
    readonly checkpointGeneration: number;
    readonly authorities: readonly WorkbenchAuthorityStatus[];
}
export interface WorkbenchRecoveryReceipt {
    readonly action: "undo" | "redo" | "checkpoint";
    readonly outcome: "complete" | "unavailable" | "failed";
    readonly revision: number;
    readonly message: string;
}
export type WorkbenchCheckpointPublisher = () => Promise<void>;
export interface WorkbenchCapabilitySearchMatch {
    readonly id: string;
    readonly name: string;
    readonly domain: string;
    readonly capability: string;
    readonly boundary: string | null;
    readonly classification: "explicit" | "legacy-inferred";
}
export interface WorkbenchCapabilitySearchReceipt {
    readonly format: "AXCAPSEARCH1";
    readonly query: string;
    readonly domain: string;
    readonly catalogHash: string;
    readonly totalMatches: number;
    readonly matches: readonly WorkbenchCapabilitySearchMatch[];
}
export type WorkbenchCapabilitySearcher
= (query: string, domain: "all" | "game" | "scene" | "asset" | "data", limit: number) => Promise<WorkbenchCapabilitySearchReceipt>;
export type WorkbenchCapabilityActionPublisher = (identity: string, action: "open" | "copy-id" | "request") => void;
interface State {
    root: Document | null;
    workspace: ProjectWorkspace | null;
    world: WorldSceneSession | null;
    input: HTMLInputElement | null;
    results: HTMLElement | null;
    status: HTMLOutputElement | null;
    commands: WorkbenchCommand[];
    listeners: Array<readonly [
        EventTarget,
        string,
        EventListener
    ]>;
    timer: ReturnType<typeof setInterval> | null;
    savedWorldRevision: number;
    checkpointGeneration: number;
    dirty: boolean;
    authorities: readonly WorkbenchAuthorityStatus[];
    history: HTMLElement | null;
    undo: HTMLButtonElement | null;
    redo: HTMLButtonElement | null;
    checkpoint: HTMLButtonElement | null;
    checkpointPublisher: WorkbenchCheckpointPublisher | null;
    receipts: WorkbenchRecoveryReceipt[];
    capabilitySearcher: WorkbenchCapabilitySearcher | null;
    capabilityPublisher: WorkbenchCapabilityActionPublisher | null;
    capabilityDomain: "all" | "game" | "scene" | "asset" | "data";
    searchGeneration: number;
    closed: boolean;
}
const states = new WeakMap<WorkbenchQolUi, State>();
function requireUi(ui: WorkbenchQolUi): State {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Workbench QoL UI is closed or foreign");
    return state;
}
function publishStatus(state: State): void {
    const workspace = state.workspace!, world = state.world!, checkpoint = workspace.lastCheckpoint;
    const generation = checkpoint?.generation ?? 0;
    if (generation !== state.checkpointGeneration && checkpoint?.revision === workspace.project.revision) {
        state.savedWorldRevision = world.revision;
        state.checkpointGeneration = generation;
    }
    const projectDirty = checkpoint === null || checkpoint.revision !== workspace.project.revision;
    state.dirty = projectDirty || world.revision !== state.savedWorldRevision;
    const autosave = workspace.autosaveState === "saved" ? "Autosave ready" : workspace.autosaveState === "read-only"
        ? "Autosave read-only" : "Portable Save only";
    const recovery = checkpoint === null ? "no recovery checkpoint" : `recovery generation ${checkpoint.generation}`;
    state.status!.textContent = `${state.dirty ? "Unsaved changes" : "Saved"} · undo ${world.undoCount} · redo ${world.redoCount}`
        + ` · ${autosave} · ${recovery}` + (state.authorities.length === 0 ? ""
        : ` · ${state.authorities.filter(value => value.dirty).length}/${state.authorities.length} authorities dirty`);
    state.undo!.disabled = world.undoCount === 0;
    state.redo!.disabled = world.redoCount === 0;
    state.checkpoint!.disabled = state.checkpointPublisher === null;
    state.history!.replaceChildren(...state.receipts.slice(-16).reverse().map(receipt => {
        const item = state.root!.createElement("li");
        item.textContent = `${receipt.action} · ${receipt.outcome} · r${receipt.revision} · ${receipt.message}`;
        return item;
    }));
}
function renderSearch(state: State): void {
    state.searchGeneration += 1;
    const query = state.input!.value.trim().toLocaleLowerCase(), fragment = state.root!.createDocumentFragment();
    if (query.length === 0) {
        state.results!.hidden = true;
        state.results!.replaceChildren();
        return;
    }
    const matches = queryWorkbenchActionCatalog(state.commands, query, 8);
    for (const command of matches) {
        const button = state.root!.createElement("button");
        button.type = "button";
        button.dataset["commandId"] = command.id;
        button.setAttribute("role", "option");
        const label = state.root!.createElement("b"), context = state.root!.createElement("span");
        label.textContent = command.label;
        context.textContent = `${command.category}${command.shortcut === undefined ? "" : ` · ${command.shortcut}`}`;
        button.title = command.help;
        button.setAttribute("aria-label", `${command.label}. ${command.help}`);
        button.append(label, context);
        fragment.append(button);
    }
    state.results!.replaceChildren(fragment);
    state.results!.hidden = matches.length === 0;
    const generation = state.searchGeneration, searcher = state.capabilitySearcher;
    if (searcher !== null && query.length >= 2)
        void searcher(query, state.capabilityDomain, 8).then(receipt => {
            if (state.closed || generation !== state.searchGeneration)
                return;
            if (receipt.format !== "AXCAPSEARCH1" || receipt.query.toLocaleLowerCase() !== query
                || !/^[a-f0-9]{64}$/u.test(receipt.catalogHash) || !Array.isArray(receipt.matches))
                throw new RangeError("Capability search receipt is invalid");
            const capabilityFragment = state.root!.createDocumentFragment();
            for (const match of receipt.matches) {
                if (!/^AX-(?:[A-Z]+-)+\d+$/u.test(match.id) || typeof match.name !== "string" || match.name.length < 1)
                    throw new RangeError("Capability search match is invalid");
                const button = state.root!.createElement("button"), label = state.root!.createElement("b"), context = state.root!.createElement("span");
                button.type = "button";
                button.dataset["capabilityId"] = match.id;
                button.setAttribute("role", "option");
                label.textContent = match.name;
                context.textContent = `${match.id} · ${match.domain} · ${match.capability}`;
                button.setAttribute("aria-label", `${match.name}. Capability ${match.id}. ${match.domain}.`);
                button.append(label, context);
                capabilityFragment.append(button);
            }
            if (receipt.totalMatches === 0) {
                const request = state.root!.createElement("button");
                request.type = "button";
                request.dataset["capabilityRequest"] = query;
                request.setAttribute("role", "option");
                request.textContent = `Request new Axiom capability for “${query}”`;
                capabilityFragment.append(request);
            }
            state.results!.append(capabilityFragment);
            state.results!.hidden = state.results!.childElementCount === 0;
        }).catch(error => {
            if (!state.closed && generation === state.searchGeneration)
                state.status!.textContent = `Capability search failed · ${error instanceof Error ? error.message : "unknown error"}`;
        });
}
/** AX-APP-185 */
export function initializeWorkbenchQolUi(root:
Document, workspace: ProjectWorkspace, world: WorldSceneSession, commands: readonly WorkbenchCommand[], refreshIntervalMs = 1000): WorkbenchQolUi {
    if (root === null || typeof root !== "object" || !Number.isInteger(refreshIntervalMs) || refreshIntervalMs < 250
        || refreshIntervalMs > 60000 || workspace.closed || world.closed)
        throw new RangeError("Workbench QoL initialization is invalid");
    const input = root.getElementById("workbench-command-search"),
    results = root.getElementById("workbench-command-results"), status = root.getElementById("workbench-authority-status"),
    history = root.getElementById("workbench-authority-history"), undo = root.getElementById("workbench-history-undo"),
    redo = root.getElementById("workbench-history-redo"), checkpoint = root.getElementById("workbench-recovery-checkpoint");
    if (!(input instanceof HTMLInputElement) || !(results instanceof HTMLElement) || !(status instanceof HTMLOutputElement)
        || !(history instanceof HTMLElement) || !(undo instanceof HTMLButtonElement) || !(redo instanceof HTMLButtonElement)
        || !(checkpoint instanceof HTMLButtonElement) || !input.isConnected || !results.isConnected || !status.isConnected)
        throw new Error("Workbench QoL ports are invalid");
    const owned = [...compileWorkbenchActionCatalog(commands)], state: State = { root, workspace, world, input, results, status, commands: owned, listeners: [],
        timer: null, savedWorldRevision: world.revision, checkpointGeneration: workspace.lastCheckpoint?.generation ?? 0,
        dirty: false, authorities: Object.freeze([]), history, undo, redo, checkpoint,
        checkpointPublisher: null, receipts: [], capabilitySearcher: null, capabilityPublisher: null,
        capabilityDomain: "all", searchGeneration: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { commandCount: { enumerable: true, get: () => state.commands.length },
        dirty: { enumerable: true, get: () => state.dirty }, closed: { enumerable: true, get: () => state.closed } })) as WorkbenchQolUi;
    states.set(facade, state);
    const onInput = (() => renderSearch(state)) as EventListener;
    const onClick = ((event: Event) => {
        const target = event.target;
        if (!(target instanceof Element))
            return;
        const capability = target.closest<HTMLElement>("[data-capability-id]")?.dataset["capabilityId"];
        if (capability !== undefined) {
            state.capabilityPublisher?.(capability, "open");
            return;
        }
        const requested = target.closest<HTMLElement>("[data-capability-request]")?.dataset["capabilityRequest"];
        if (requested !== undefined) {
            state.capabilityPublisher?.(requested, "request");
            return;
        }
        const id = target.closest<HTMLElement>("[data-command-id]")?.dataset["commandId"], command = owned.find(value => value.id === id);
        if (command === undefined)
            return;
        state.results!.hidden = true;
        state.input!.value = "";
        Promise.resolve().then(command.run).catch(error => {
            state.status!.textContent = `Command failed · ${error instanceof Error ? error.message : "unknown error"}`;
        });
    }) as EventListener;
    const onKey = ((event: Event) => {
        const keyboard = event as KeyboardEvent;
        if ((keyboard.ctrlKey || keyboard.metaKey) && keyboard.key.toLocaleLowerCase() === "k") {
            keyboard.preventDefault();
            state.input!.focus();
            state.input!.select();
        }
        else if (keyboard.key === "Escape" && state.root!.activeElement === state.input) {
            state.input!.value = "";
            renderSearch(state);
            state.input!.blur();
        }
        else if (keyboard.key === "Enter" && state.root!.activeElement === state.input)
            state.results!.querySelector<HTMLButtonElement>("[data-command-id]")?.click();
    }) as EventListener;
    const record = (action: "undo" | "redo", changed: boolean) => {
        state.receipts.push(Object.freeze({ action,
            outcome: changed ? "complete" as const : "unavailable" as const, revision: state.world!.revision,
            message: changed ? `${action} applied` : `nothing to ${action}` }));
        publishStatus(state);
    };
    const onUndo = (() => record("undo", undoWorldSceneSession(state.world!))) as EventListener;
    const onRedo = (() => record("redo", redoWorldSceneSession(state.world!))) as EventListener;
    const onCheckpoint = (() => { void requestWorkbenchRecoveryCheckpoint(facade); }) as EventListener;
    for (const [port, eventType, listener] of [[input, "input", onInput], [results, "click", onClick],
        [root, "keydown", onKey], [undo, "click", onUndo], [redo, "click", onRedo],
        [checkpoint, "click", onCheckpoint]] as const) {
        port.addEventListener(eventType, listener);
        state.listeners.push([port, eventType, listener]);
    }
    state.timer = setInterval(() => publishStatus(state), refreshIntervalMs);
    publishStatus(state);
    return facade;
}
/** AX-APP-186 */
export function refreshWorkbenchQolUi(ui: WorkbenchQolUi): void { publishStatus(requireUi(ui)); }
/** AX-APP-327 */
export function replaceWorkbenchAuthorityStatuses(ui: WorkbenchQolUi, statuses: readonly WorkbenchAuthorityStatus[]): void {
    const state = requireUi(ui), domain = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
    if (!Array.isArray(statuses) || !Object.isFrozen(statuses) || statuses.length > 64)
        throw new RangeError("Workbench authority statuses are invalid");
    const seen = new Set<string>(), owned = statuses.map(value => {
        if (typeof value !== "object" || value === null || !Object.isFrozen(value) || !domain.test(value.domain)
            || value.domain.length > 64 || seen.has(value.domain) || typeof value.dirty !== "boolean"
            || !Number.isInteger(value.undoCount) || value.undoCount < 0 || value.undoCount > 4096
            || !Number.isInteger(value.redoCount) || value.redoCount < 0 || value.redoCount > 4096
            || value.recovery !== null && (typeof value.recovery !== "string"
                || value.recovery.length < 1 || value.recovery.length > 128))
            throw new RangeError("Workbench authority status is invalid");
        seen.add(value.domain);
        return Object.freeze({ ...value });
    });
    state.authorities = Object.freeze(owned);
    publishStatus(state);
}
/** AX-APP-328 */
export function copyWorkbenchAuthorityStatus(ui: WorkbenchQolUi): WorkbenchAuthorityStatusSnapshot {
    const state = requireUi(ui), workspace = state.workspace!, world = state.world!;
    publishStatus(state);
    return Object.freeze({ dirty: state.dirty, worldUndoCount: world.undoCount, worldRedoCount: world.redoCount,
        autosaveState: workspace.autosaveState, checkpointGeneration: workspace.lastCheckpoint?.generation ?? 0,
        authorities: Object.freeze(state.authorities.map(value => Object.freeze({ ...value }))) });
}
/** AX-APP-338 */
export function setWorkbenchCheckpointPublisher(ui: WorkbenchQolUi, publisher: WorkbenchCheckpointPublisher | null): void {
    const state = requireUi(ui);
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("Workbench checkpoint publisher is invalid");
    state.checkpointPublisher = publisher;
    publishStatus(state);
}
/** AX-APP-339 */
export async function requestWorkbenchRecoveryCheckpoint(ui: WorkbenchQolUi): Promise<WorkbenchRecoveryReceipt> {
    const state = requireUi(ui), publisher = state.checkpointPublisher;
    if (publisher === null)
        throw new Error("Workbench checkpoint is unavailable");
    let receipt: WorkbenchRecoveryReceipt;
    try {
        await publisher();
        receipt = Object.freeze({ action: "checkpoint", outcome: "complete", revision: state.workspace!.project.revision,
            message: "recovery checkpoint created" });
    }
    catch (error) {
        receipt = Object.freeze({ action: "checkpoint", outcome: "failed", revision: state.workspace!.project.revision,
            message: error instanceof Error ? error.message : "unknown error" });
    }
    state.receipts.push(receipt);
    publishStatus(state);
    return receipt;
}
/** AX-APP-340 */
export function copyWorkbenchRecoveryHistory(ui: WorkbenchQolUi): readonly WorkbenchRecoveryReceipt[] {
    const state = requireUi(ui);
    return Object.freeze(state.receipts.map(value => Object.freeze({ ...value })));
}
/** AX-APP-509 */
export function setWorkbenchCapabilitySearch(ui: WorkbenchQolUi, searcher: WorkbenchCapabilitySearcher
| null, publisher: WorkbenchCapabilityActionPublisher | null, domain: "all" | "game" | "scene" | "asset" | "data" = "all"): void {
    if (searcher !== null && typeof searcher !== "function" || publisher !== null && typeof publisher !== "function"
        || !["all", "game", "scene", "asset", "data"].includes(domain))
        throw new TypeError("Workbench capability search binding is invalid");
    const state = requireUi(ui);
    state.capabilitySearcher = searcher;
    state.capabilityPublisher = publisher;
    state.capabilityDomain = domain;
    renderSearch(state);
}
/** AX-APP-187 */
export function destroyWorkbenchQolUi(ui: WorkbenchQolUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Workbench QoL UI is foreign");
    if (state.closed)
        return;
    for (const [port, eventType, listener] of state.listeners)
        port.removeEventListener(eventType, listener);
    if (state.timer !== null)
        clearInterval(state.timer);
    state.listeners.length = 0;
    state.commands.length = 0;
    state.authorities = Object.freeze([]);
    state.receipts.length = 0;
    state.capabilitySearcher = null;
    state.capabilityPublisher = null;
    state.searchGeneration += 1;
    state.checkpointPublisher = null;
    state.timer = null;
    state.root = null;
    state.workspace = null;
    state.world = null;
    state.input = null;
    state.results = null;
    state.status = null;
    state.history = null;
    state.undo = null;
    state.redo = null;
    state.checkpoint = null;
    state.closed = true;
}
