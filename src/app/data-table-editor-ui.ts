import { commitDataTableRow, copyDataTableColumns, diffDataTableBytes, exportDataTable, exportDataTableCsv, importDataTable,
readDataTableWindow, removeDataTableRow, type DataTable, type DataTableColumn, type DataTableDiff,
type DataTableValue } from "../game-data/data-table.ts";
import { compileReferenceFinder, destroyReferenceFinder, queryIncomingReferences,
type ReferenceDomain } from "../game-data/reference-finder.ts";

export interface DataTableEditorUi { readonly closed: boolean; }
export interface DataTableEditReceipt { readonly generation: number; readonly rowId: string; readonly status: "upserted" | "removed"; }
export interface DataTableEditorBindings {
    readonly options: (kind: string) => readonly Readonly<{ id: string; label: string }>[];
    readonly externalUsages?: (id: string) => readonly string[];
    readonly copy?: (id: string) => Promise<void>;
}
interface State {
    root: HTMLElement; table: DataTable | null; columns: readonly DataTableColumn[]; filter: HTMLInputElement;
    sort: HTMLSelectElement; direction: HTMLSelectElement; rows: HTMLElement; rowId: HTMLInputElement; form: HTMLElement;
    fields: Map<string, HTMLInputElement | HTMLSelectElement>; portable: HTMLTextAreaElement; status: HTMLOutputElement;
    controls: HTMLButtonElement[]; listeners: EventListener[]; closed: boolean;
}
const states = new WeakMap<DataTableEditorUi, State>();
function requireUi(owner: DataTableEditorUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)) throw new TypeError("data table editor is closed or foreign");
    return state;
}
function labelFor(column: DataTableColumn): string { return column.label ?? column.id; }
function render(state: State): void {
    const needle = state.filter.value.trim().toLocaleLowerCase(), sortId = state.sort.value;
    const rows = [...readDataTableWindow(state.table!, 0, 512)].filter(row => needle.length === 0
        || row.id.toLocaleLowerCase().includes(needle) || Object.values(row.values).some(value => String(value).toLocaleLowerCase().includes(needle)));
    rows.sort((left, right) => {
        const a = sortId === "$id" ? left.id : left.values[sortId] ?? "", b = sortId === "$id" ? right.id : right.values[sortId] ?? "";
        const order = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "en");
        return (state.direction.value === "descending" ? -order : order) || left.id.localeCompare(right.id, "en");
    });
    state.rows.replaceChildren(...rows.map(row => {
        const button = document.createElement("button"); button.type = "button"; button.dataset["recordId"] = row.id;
        button.textContent = `${row.id} · ${state.columns.map(column => `${labelFor(column)}: ${String(row.values[column.id] ?? "—")}`).join(" · ")}`;
        return button;
    }));
    state.status.textContent = `${rows.length} shown · ${state.table!.rowCount} records · generation ${state.table!.generation}`;
}
function valuesFromForm(state: State): Readonly<Record<string, DataTableValue>> {
    const values: Record<string, DataTableValue> = {};
    for (const column of state.columns) {
        const control = state.fields.get(column.id)!;
        if (control instanceof HTMLInputElement && control.type === "checkbox") values[column.id] = control.checked;
        else if (control instanceof HTMLInputElement && control.type === "number") {
            if (control.value === "" && !column.required) continue;
            if (!Number.isFinite(control.valueAsNumber)) throw new RangeError(`${labelFor(column)} must be a number.`);
            values[column.id] = control.valueAsNumber;
        }
        else {
            const value = control.value.trim();
            if (value === "" && !column.required) continue;
            if (value === "") throw new RangeError(`${labelFor(column)} is required.`);
            values[column.id] = value;
        }
    }
    return Object.freeze(values);
}
function loadRow(state: State, rowId: string): void {
    const row = readDataTableWindow(state.table!, 0, 512).find(value => value.id === rowId);
    if (row === undefined) return;
    state.rowId.value = row.id;
    for (const column of state.columns) {
        const control = state.fields.get(column.id)!, value = row.values[column.id];
        if (control instanceof HTMLInputElement && control.type === "checkbox") control.checked = value === true;
        else control.value = value === undefined ? "" : String(value);
    }
    state.status.textContent = `Editing ${row.id}`;
}
/** AX-TBE-001 */
export function initializeDataTableEditorUi(root: HTMLElement, table: DataTable, bindings?: DataTableEditorBindings): DataTableEditorUi {
    if (table.closed) throw new TypeError("data table is closed");
    const columns = copyDataTableColumns(table), identity = document.createElement("header"), title = document.createElement("strong"),
        ids = document.createElement("code"), tableList = document.createElement("nav"), tableButton = document.createElement("button"),
        filter = document.createElement("input"), sort = document.createElement("select"), direction = document.createElement("select"),
        rows = document.createElement("ol"), rowId = document.createElement("input"), form = document.createElement("fieldset"),
        portable = document.createElement("textarea"), status = document.createElement("output"),
    upsert = document.createElement("button"), remove = document.createElement("button"), copyId = document.createElement("button"),
    findUsages = document.createElement("button"), exportButton = document.createElement("button"),
    importButton = document.createElement("button"), csvButton = document.createElement("button"), diff = document.createElement("button"),
    fields = new Map<string, HTMLInputElement | HTMLSelectElement>();
    title.textContent = "Data tables"; ids.textContent = `Schema ID ${table.schemaId} · Table ID ${table.tableId}`;
    identity.className = "data-table-identity"; tableList.className = "data-table-list"; rows.className = "data-table-records";
    form.className = "data-table-record-form"; status.className = "data-table-status";
    tableList.setAttribute("aria-label", "Data table list"); tableButton.type = "button"; tableButton.textContent = table.tableId;
    tableButton.setAttribute("aria-current", "true"); tableList.append(tableButton); identity.append(title, ids, tableList);
    filter.type = "search"; filter.placeholder = "Filter records"; filter.setAttribute("aria-label", "Filter Data records");
    filter.className = "data-table-filter"; sort.setAttribute("aria-label", "Sort Data records by");
    direction.setAttribute("aria-label", "Data record sort direction");
    for (const [value, label] of [["$id", "Record ID"], ...columns.map(column => [column.id, labelFor(column)])]) {
        const option = document.createElement("option"); option.value = value!; option.textContent = label!; sort.append(option);
    }
    for (const [value, label] of [["ascending", "Ascending"], ["descending", "Descending"]]) {
        const option = document.createElement("option"); option.value = value!; option.textContent = label!; direction.append(option);
    }
    rowId.placeholder = "Stable record ID"; rowId.setAttribute("aria-label", "Stable record ID");
    for (const column of columns) {
        const choices = column.type === "reference" ? bindings?.options(column.referenceKind!) ?? [] : [];
        const label = document.createElement("label"), control = column.type === "enum" || choices.length > 0
            ? document.createElement("select") : document.createElement("input");
        label.textContent = `${labelFor(column)}${column.required ? " *" : ""}`;
        if (control instanceof HTMLSelectElement) {
            if (!column.required) control.append(new Option("None", ""));
            for (const choice of column.type === "enum" ? column.enumValues!.map(value => ({ id: value, label: value })) : choices) {
                const option = document.createElement("option"); option.value = choice.id;
                option.textContent = choice.label === choice.id ? choice.id : `${choice.label} · ${choice.id}`; control.append(option);
            }
        }
        else {
            control.type = column.type === "number" ? "number" : column.type === "boolean" ? "checkbox" : "text";
            control.placeholder = column.type === "reference" ? `${column.referenceKind} ID (picker unavailable)` : column.id;
        }
        control.dataset["columnId"] = column.id; control.setAttribute("aria-label", labelFor(column));
        label.append(control); form.append(label); fields.set(column.id, control);
    }
    upsert.textContent = "Save record"; remove.textContent = "Delete record"; exportButton.textContent = "Export JSON";
    copyId.textContent = "Copy Data ID"; findUsages.textContent = "Find Usages";
    csvButton.textContent = "Export safe CSV";
    importButton.textContent = "Import JSON"; diff.textContent = "Preview import"; portable.placeholder = "Portable table JSON";
    root.replaceChildren(identity, filter, sort, direction, rows, rowId, copyId, findUsages, form, upsert, remove, portable, exportButton, csvButton,
        importButton, diff, status);
    const state: State = { root, table, columns, filter, sort, direction, rows, rowId, form, fields, portable, status,
        controls: [copyId, findUsages, upsert, remove, exportButton, csvButton, importButton, diff], listeners: [], closed: false };
    const safely = (action: () => void) => {
        try { action(); }
        catch (error) { status.textContent = `Validation: ${error instanceof Error ? error.message : "invalid value"}`; }
    };
    state.listeners = [() => render(state), () => render(state), () => render(state), ((event: Event) => {
        const target = event.target;
        if (target instanceof Element) {
            const id = target.closest<HTMLElement>("[data-record-id]")?.dataset["recordId"];
            if (id !== undefined) loadRow(state, id);
        }
    }), () => safely(() => {
        const id = rowId.value.trim();
        if (!id) throw new RangeError("Choose a Data record first.");
        void (bindings?.copy?.(id) ?? navigator.clipboard.writeText(id)).then(() => { status.textContent = `Copied Data ID ${id}`; })
            .catch(() => { status.textContent = "Copy unavailable. Select the Data ID and copy it manually."; });
    }), () => safely(() => {
        const id = rowId.value.trim();
        if (!id) throw new RangeError("Choose a Data record first.");
        const rows = readDataTableWindow(table, 0, Math.min(512, Math.max(1, table.rowCount))), edges = rows.flatMap(row => columns
            .filter(column => column.type === "reference" && typeof row.values[column.id] === "string").map(column => Object.freeze({
                sourceDomain: "data" as const, sourceId: row.id, field: column.id,
                targetDomain: (column.referenceKind === "asset" ? "asset" : column.referenceKind === "scene" ? "world" : "data") as ReferenceDomain,
                targetId: row.values[column.id] as string
            })));
        const finder = compileReferenceFinder(Object.freeze(edges), Object.freeze([{ domain: "data" as const,
            ids: Object.freeze(rows.map(row => row.id)) }]));
        try {
            const local = queryIncomingReferences(finder, "data", id).map(edge => `${edge.sourceId}.${edge.field}`),
                usages = [...local, ...(bindings?.externalUsages?.(id) ?? [])];
            status.textContent = usages.length === 0 ? `No usages found for ${id}` : `${usages.length} usage(s) · ${usages.join(", ")}`;
        }
        finally { destroyReferenceFinder(finder); }
    }), () => safely(() => {
        commitDataTableRow(table, table.generation,
            Object.freeze({ id: rowId.value.trim(), values: valuesFromForm(state) }));
        render(state); status.textContent = `Saved ${rowId.value.trim()} · generation ${table.generation}`;
    }),
    () => safely(() => { if (!removeDataTableRow(table, table.generation, rowId.value.trim())) throw new RangeError("Record not found."); render(state); }),
    () => { portable.value = new TextDecoder().decode(exportDataTable(table)); status.textContent = "Portable JSON ready"; },
    () => { portable.value = new TextDecoder().decode(exportDataTableCsv(table)); status.textContent = "Formula-safe CSV ready"; },
    () => safely(() => { importDataTable(table, table.generation, new TextEncoder().encode(portable.value)); render(state); }),
    () => safely(() => {
        const value = diffDataTableBytes(table, new TextEncoder().encode(portable.value));
        status.textContent = `${value.addedIds.length} added · ${value.removedIds.length} removed · ${value.changedIds.length} changed`;
    })];
    const eventBindings: readonly (readonly [EventTarget, string, EventListener])[] = Object.freeze([
        [filter, "input", state.listeners[0]!], [sort, "change", state.listeners[1]!],
        [direction, "change", state.listeners[2]!], [rows, "click", state.listeners[3]!],
        ...state.controls.map((control, index) => [control, "click", state.listeners[index + 4]!] as const)]);
    for (const [target, type, listener] of eventBindings) target.addEventListener(type, listener);
    render(state); const facade = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as DataTableEditorUi;
    states.set(facade, state); return facade;
}
/** AX-TBE-004 */
export function applyDataTableEditorRow(owner: DataTableEditorUi, rowId: string,
    values: Record<string, DataTableValue>): DataTableEditReceipt {
    const state = requireUi(owner);
    commitDataTableRow(state.table!, state.table!.generation,
        Object.freeze({ id: rowId, values: Object.freeze({ ...values }) }));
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
    if (state === undefined || !Object.isFrozen(owner)) throw new TypeError("data table editor is foreign");
    if (state.closed) return;
    const bindings: readonly (readonly [EventTarget, string, EventListener])[] = Object.freeze([
        [state.filter, "input", state.listeners[0]!], [state.sort, "change", state.listeners[1]!],
        [state.direction, "change", state.listeners[2]!], [state.rows, "click", state.listeners[3]!],
        ...state.controls.map((control, index) => [control, "click", state.listeners[index + 4]!] as const)]);
    for (const [target, type, listener] of bindings) target.removeEventListener(type, listener);
    state.fields.clear(); state.table = null; state.closed = true;
}
