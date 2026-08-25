import { commitDataTableRow, diffDataTableBytes,
exportDataTable, importDataTable, readDataTableWindow, removeDataTableRow, type DataTable, type DataTableDiff } from "../game-data/data-table.ts";
export interface DataTableEditorUi {
    readonly closed: boolean;
}
export interface DataTableEditReceipt {
    readonly generation: number;
    readonly rowId: string;
    readonly status: "upserted" | "removed";
}
interface State {
    root: HTMLElement;
    table: DataTable | null;
    offset: HTMLInputElement;
    text: HTMLTextAreaElement;
    rows: HTMLElement;
    rowId: HTMLInputElement;
    rowValues: HTMLTextAreaElement;
    status: HTMLOutputElement;
    controls: HTMLButtonElement[];
    listeners: (() => void)[];
    closed: boolean;
}
const states = new WeakMap<DataTableEditorUi, State>();
function requireUi(owner: DataTableEditorUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("data table editor is closed or foreign");
    return state;
}
function render(state: State): void {
    const offset = Math.max(0, Number.parseInt(state.offset.value || "0", 10) || 0);
    const rows = readDataTableWindow(state.table!, offset, 100)
        .map(row => { const item = document.createElement("li"); item.textContent = `${row.id} · ${JSON.stringify(row.values)}`; return item; });
    state.rows.replaceChildren(...rows);
}
/** AX-TBE-001 */
export function initializeDataTableEditorUi(root: HTMLElement, table: DataTable): DataTableEditorUi {
    if (table.closed)
        throw new TypeError("data table is closed");
    const offset = document.createElement("input"),
    text = document.createElement("textarea"), rows = document.createElement("ol"), previous = document.createElement("button"),
    next = document.createElement("button"), exportButton = document.createElement("button"), importButton = document.createElement("button"),
    rowId = document.createElement("input"), rowValues = document.createElement("textarea"), upsert = document.createElement("button"),
    remove = document.createElement("button"), diff = document.createElement("button"), status = document.createElement("output");
    offset.type = "number";
    offset.value = "0";
    previous.textContent = "Previous 100";
    next.textContent = "Next 100";
    exportButton.textContent = "Export";
    importButton.textContent = "Import";
    rowId.placeholder = "Stable row ID";
    rowValues.placeholder = "Row values JSON";
    upsert.textContent = "Upsert row";
    remove.textContent = "Delete row";
    diff.textContent = "Preview diff";
    root.replaceChildren(rowId, rowValues, upsert, remove, offset, previous, next, exportButton, importButton, diff, text, status, rows);
    const state = {} as State;
    const listeners = [() => { offset.value = String(Math.max(0, Number(offset.value) - 100)); render(state); },
        () => { offset.value = String(Number(offset.value) + 100); render(state); },
        () => { text.value = new TextDecoder().decode(exportDataTable(table)); },
        () => { importDataTable(table, table.generation, new TextEncoder().encode(text.value)); render(state); },
        () => {
            commitDataTableRow(table, table.generation, Object.freeze({ id: rowId.value,
                values: Object.freeze({ ...JSON.parse(rowValues.value) as Record<string, boolean | number | string> }) }));
            render(state);
        },
        () => {
            if (!removeDataTableRow(table, table.generation, rowId.value))
                throw new RangeError("data table row is missing");
            render(state);
        },
        () => {
            const receipt = diffDataTableBytes(table, new TextEncoder().encode(text.value));
            status.textContent = `${receipt.addedIds.length} added · ${receipt.removedIds.length} removed · ${receipt.changedIds.length} changed`;
        }];
    const controls = [previous, next, exportButton, importButton, upsert, remove, diff];
    Object.assign(state, {
        root, table, offset, text, rows, rowId, rowValues, status, controls, listeners, closed: false,
    });
    controls.forEach((control, index) => control.addEventListener("click", listeners[index]!));
    render(state);
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as DataTableEditorUi;
    states.set(facade, state);
    return facade;
}
/** AX-TBE-004 */
export function applyDataTableEditorRow(owner: DataTableEditorUi, rowId: string, values: Record<string, boolean | number | string>): DataTableEditReceipt {
    const state = requireUi(owner);
    commitDataTableRow(state.table!, state.table!.generation, Object.freeze({ id: rowId, values: Object.freeze({ ...values }) }));
    return Object.freeze({ generation: state.table!.generation, rowId, status: "upserted" });
}
/** AX-TBE-005 */
export function removeDataTableEditorRow(owner: DataTableEditorUi, rowId: string): DataTableEditReceipt {
    const state = requireUi(owner);
    if (!removeDataTableRow(state.table!, state.table!.generation, rowId))
        throw new RangeError("data table row is missing");
    return Object.freeze({ generation: state.table!.generation, rowId, status: "removed" });
}
/** AX-TBE-006 */
export function previewDataTableEditorDiff(owner: DataTableEditorUi, bytes: Uint8Array): DataTableDiff {
    return diffDataTableBytes(requireUi(owner).table!, bytes);
}
/** AX-TBE-002 */
export function refreshDataTableEditorUi(owner: DataTableEditorUi): void { render(requireUi(owner)); }
/** AX-TBE-003 */
export function destroyDataTableEditorUi(owner: DataTableEditorUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("data table editor is foreign");
    if (state.closed)
        return;
    state.controls.forEach((control, index) => control.removeEventListener("click", state.listeners[index]!));
    state.table = null;
    state.closed = true;
}
