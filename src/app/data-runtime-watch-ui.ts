import { projectDataBinding, queryRuntimeWatch, type DataBindingDefinition, type RuntimeWatch, } from "../game-data/data-presentation.ts";
type DataValue = boolean | number | string | null;
export interface DataRuntimeWatchUi {
    readonly closed: boolean;
}
interface UiState {
    root: HTMLElement;
    bindings: readonly DataBindingDefinition[];
    values: (() => Readonly<Record<string, DataValue>>) | null;
    watch: RuntimeWatch | null;
    source: HTMLInputElement;
    key: HTMLInputElement;
    previews: HTMLElement;
    history: HTMLElement;
    status: HTMLOutputElement;
    capture: HTMLButtonElement;
    exportButton: HTMLButtonElement;
    captured: string;
    listeners: readonly (() => void)[];
    closed: boolean;
}
const uiStates = new WeakMap<DataRuntimeWatchUi, UiState>();
function requireUi(owner: DataRuntimeWatchUi): UiState {
    const state = uiStates.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)) {
        throw new TypeError("Data Runtime Watch UI is closed or foreign");
    }
    return state;
}
function render(state: UiState): void {
    const values = state.values!();
    const previewRows = state.bindings.map(binding => {
        const row = document.createElement("div");
        const label = document.createElement("b");
        const output = document.createElement("output");
        const presentation = projectDataBinding(binding, values[binding.id] ?? null);
        label.textContent = binding.id;
        output.textContent = presentation.text;
        output.hidden = !presentation.visible;
        if (presentation.progress !== null) {
            output.dataset["progress"] = String(presentation.progress);
        }
        row.append(label, output);
        return row;
    });
    state.previews.replaceChildren(...previewRows);
    const source = state.source.value.trim() || null;
    const key = state.key.value.trim() || null;
    let records;
    try {
        records = queryRuntimeWatch(state.watch!, source, key, Math.min(100, state.watch!.capacity));
    }
    catch {
        records = Object.freeze([]);
    }
    const historyRows = records.map(record => {
        const row = document.createElement("li");
        row.textContent = `${record.tick} · ${record.source}.${record.key}: `
            + `${String(record.oldValue)} → ${String(record.newValue)}`;
        return row;
    });
    state.history.replaceChildren(...historyRows);
}
/** AX-DUI-001 */
export function initializeDataRuntimeWatchUi(root:
HTMLElement, bindings: readonly DataBindingDefinition[], values: () => Readonly<Record<string, DataValue>>, watch: RuntimeWatch): DataRuntimeWatchUi {
    if (!Object.isFrozen(bindings) || bindings.length > 512
        || typeof values !== "function" || watch.closed) {
        throw new TypeError("Data Runtime Watch UI input is invalid");
    }
    bindings.forEach(binding => projectDataBinding(binding, binding.kind === "progress" ? 0 : binding.kind === "visibility" ? false : null));
    const source = document.createElement("input");
    const key = document.createElement("input");
    const previews = document.createElement("section");
    const history = document.createElement("ol");
    const status = document.createElement("output");
    const captureButton = document.createElement("button"), exportButton = document.createElement("button");
    source.placeholder = "Filter source";
    key.placeholder = "Filter key";
    status.textContent = "Inspection only · authored Data cannot be changed here.";
    captureButton.type = exportButton.type = "button";
    captureButton.textContent = "Capture filtered records";
    exportButton.textContent = "Export capture";
    exportButton.disabled = true;
    root.replaceChildren(source, key, captureButton, exportButton, status, previews, history);
    const state: UiState = {
        root, bindings, values, watch, source, key, status, previews, history, capture: captureButton, exportButton, captured: "",
        listeners: [], closed: false,
    };
    const listeners = [() => render(state), () => render(state), () => {
        const sourceFilter = state.source.value.trim() || null, keyFilter = state.key.value.trim() || null;
        try {
            const records = queryRuntimeWatch(state.watch!, sourceFilter, keyFilter, Math.min(100, state.watch!.capacity));
            state.captured = JSON.stringify(Object.freeze({ format: "AXRUNTIMEWATCH1", source: sourceFilter,
                key: keyFilter, generation: state.watch!.generation, records }));
            const suffix = records.length === 1 ? "" : "s";
            state.status.textContent = `Captured ${records.length} filtered Runtime Watch record${suffix} (${state.captured.length} bytes).`;
            state.exportButton.disabled = false;
        }
        catch (error) {
            state.status.textContent = error instanceof Error ? error.message : "Runtime Watch capture failed";
        }
    }, () => {
        if (state.captured.length === 0) {
            state.status.textContent = "Capture filtered Runtime Watch records before export.";
            return;
        }
        const anchor = document.createElement("a");
        anchor.download = "axiom-runtime-watch.json";
        anchor.href = URL.createObjectURL(new Blob([state.captured], { type: "application/json" }));
        anchor.click();
        URL.revokeObjectURL(anchor.href);
        state.status.textContent = `Exported bounded Runtime Watch capture (${state.captured.length} bytes).`;
    }] as const;
    state.listeners = listeners;
    source.addEventListener("input", listeners[0]);
    key.addEventListener("input", listeners[1]);
    captureButton.addEventListener("click", listeners[2]);
    exportButton.addEventListener("click", listeners[3]);
    render(state);
    const facade = Object.freeze(Object.defineProperties({}, {
        closed: { enumerable: true, get: () => state.closed },
    })) as DataRuntimeWatchUi;
    uiStates.set(facade, state);
    return facade;
}
/** AX-DUI-002 */
export function refreshDataRuntimeWatchUi(owner: DataRuntimeWatchUi): void {
    render(requireUi(owner));
}
/** AX-DUI-003 */
export function destroyDataRuntimeWatchUi(owner: DataRuntimeWatchUi): void {
    const state = uiStates.get(owner);
    if (state === undefined || !Object.isFrozen(owner)) {
        throw new TypeError("Data Runtime Watch UI is foreign");
    }
    if (state.closed)
        return;
    state.source.removeEventListener("input", state.listeners[0]!);
    state.key.removeEventListener("input", state.listeners[1]!);
    state.capture.removeEventListener("click", state.listeners[2]!);
    state.exportButton.removeEventListener("click", state.listeners[3]!);
    state.values = null;
    state.watch = null;
    state.captured = "";
    state.closed = true;
}
