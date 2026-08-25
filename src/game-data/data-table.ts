import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export type DataTableValue = boolean | number | string;
export interface DataTableColumn {
    readonly id: string;
    readonly type: "boolean" | "number" | "string" | "enum" | "reference";
    readonly required: boolean;
    readonly localized?: boolean;
    readonly label?: string;
    readonly enumValues?: readonly string[];
    readonly referenceKind?: string;
}
export interface DataTableRow {
    readonly id: string;
    readonly values: Readonly<Record<string, DataTableValue>>;
}
export interface DataTable {
    readonly schemaId: string;
    readonly tableId: string;
    readonly rowCount: number;
    readonly columnCount: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface DataTableDiff {
    readonly addedIds: readonly string[];
    readonly removedIds: readonly string[];
    readonly changedIds: readonly string[];
}
interface State {
    schemaId: string;
    tableId: string;
    columns: readonly DataTableColumn[];
    byColumn: Map<string, DataTableColumn>;
    rows: Map<string, DataTableRow>;
    sortedRows: readonly DataTableRow[] | null;
    maximumRows: number;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<DataTable, State>(), idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
const assetIdPattern = /^[0-9a-f]{32}$/u, uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const limits = Object.freeze({ maximumDepth: 32, maximumNodes: 3000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 33554432 });
function requireTable(owner: DataTable): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("data table is closed or foreign");
    return state;
}
function freezeRow(value: DataTableRow): DataTableRow {
    return Object.freeze({ id: value.id, values: Object.freeze({ ...value.values }) });
}
function validateRow(state: State, row: DataTableRow): DataTableRow {
    if (!Object.isFrozen(row) || !idPattern.test(row.id) || row.id.length > 128
        || !Object.isFrozen(row.values))
        throw new TypeError("data table row is invalid");
    const keys = Object.keys(row.values);
    if (keys.some(key => !state.byColumn.has(key)))
        throw new RangeError("data table row contains an unknown column");
    const values: Record<string, DataTableValue> = {};
    for (const column of state.columns) {
        const value = row.values[column.id];
        if (value === undefined) {
            if (column.required)
                throw new RangeError("data table required value is missing");
            continue;
        }
        const storageType = column.type === "enum" || column.type === "reference" ? "string" : column.type;
        if (typeof value !== storageType || typeof value === "number" && !Number.isFinite(value)
            || typeof value === "string" && value.length > 16384)
            throw new TypeError("data table value is invalid");
        if (column.type === "enum" && !column.enumValues!.includes(value as string))
            throw new RangeError("data table enum value is invalid");
        if (column.type === "reference" && !(column.referenceKind === "asset" ? assetIdPattern.test(value as string)
            : ["project", "scene", "entity", "component"].includes(column.referenceKind!) ? uuidPattern.test(value as string)
                : idPattern.test(value as string)))
            throw new RangeError("data table reference value is invalid");
        values[column.id] = value;
    }
    return Object.freeze({ id: row.id, values: Object.freeze(values) });
}
function csvCell(value: DataTableValue | string): string {
    const raw = typeof value === "string" && /^[\t\r ]*[=+\-@]/u.test(value) ? `'${value}` : String(value);
    return /[",\r\n]/u.test(raw) ? `"${raw.replaceAll('"', '""')}"` : raw;
}
/** AX-TBL-001 */
export function createDataTable(columns: readonly DataTableColumn[], maximumRows: number,
identity: Readonly<{ schemaId: string; tableId: string }> = Object.freeze({ schemaId: "game.custom", tableId: "table.main" })): DataTable {
    if (!Object.isFrozen(columns) || columns.length < 1 || columns.length > 256 || !Number.isSafeInteger(maximumRows)
        || maximumRows < 1 || maximumRows > 100000 || !Object.isFrozen(identity) || !idPattern.test(identity.schemaId)
        || !idPattern.test(identity.tableId) || identity.schemaId.length > 128 || identity.tableId.length > 128)
        throw new RangeError("data table input is invalid");
    const byColumn = new Map<string, DataTableColumn>();
    for (const column of columns) {
        if (!Object.isFrozen(column) || !idPattern.test(column.id) || byColumn.has(column.id)
            || !["boolean", "number", "string", "enum", "reference"].includes(column.type) || typeof column.required !== "boolean"
            || column.localized !== undefined && (column.type !== "string" || typeof column.localized !== "boolean"))
            throw new TypeError("data table column is invalid");
        if (column.label !== undefined && (typeof column.label !== "string" || column.label.length < 1 || column.label.length > 128)
            || column.type === "enum" && (!Array.isArray(column.enumValues) || !Object.isFrozen(column.enumValues)
                || column.enumValues.length < 1 || column.enumValues.length > 256 || new Set(column.enumValues).size !== column.enumValues.length
                || column.enumValues.some(value => typeof value !== "string" || value.length < 1 || value.length > 128))
            || column.type !== "enum" && column.enumValues !== undefined
            || column.type === "reference" && (typeof column.referenceKind !== "string" || !idPattern.test(column.referenceKind))
            || column.type !== "reference" && column.referenceKind !== undefined)
            throw new TypeError("data table column presentation is invalid");
        byColumn.set(column.id, Object.freeze({ ...column }));
    }
    const state: State = { schemaId: identity.schemaId, tableId: identity.tableId,
        columns: Object.freeze([...byColumn.values()]), byColumn, rows: new Map(), sortedRows: Object.freeze([]),
        maximumRows, generation: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { schemaId: { enumerable: true, value: identity.schemaId },
        tableId: { enumerable: true, value: identity.tableId }, rowCount: { enumerable: true, get: () => state.rows.size },
        columnCount: { enumerable: true, value: columns.length }, generation: { enumerable: true, get: () => state.generation },
        closed: { enumerable: true, get: () => state.closed } })) as DataTable;
    states.set(facade, state);
    return facade;
}
/** AX-TBL-002 */
export function commitDataTableRow(owner: DataTable, expectedGeneration: number, row: DataTableRow): void {
    const state = requireTable(owner);
    if (expectedGeneration !== state.generation)
        throw new Error("data table generation conflict");
    const candidate = validateRow(state, row);
    if (!state.rows.has(row.id) && state.rows.size === state.maximumRows)
        throw new RangeError("data table capacity is exhausted");
    state.rows.set(row.id, candidate);
    state.sortedRows = null;
    state.generation += 1;
}
/** AX-TBL-003 */
export function removeDataTableRow(owner: DataTable, expectedGeneration: number, id: string): boolean {
    const state = requireTable(owner);
    if (expectedGeneration !== state.generation) {
        throw new Error("data table generation conflict");
    }
    if (!idPattern.test(id))
        throw new RangeError("row ID is invalid");
    const removed = state.rows.delete(id);
    if (removed) {
        state.sortedRows = null;
        state.generation += 1;
    }
    return removed;
}
/** AX-TBL-004 */
export function readDataTableWindow(owner: DataTable, offset: number, limit: number): readonly DataTableRow[] {
    const state = requireTable(owner);
    if (!Number.isSafeInteger(offset) || offset < 0
        || !Number.isSafeInteger(limit) || limit < 1 || limit > 512) {
        throw new RangeError("table window is invalid");
    }
    state.sortedRows ??= Object.freeze([...state.rows.values()].sort((a, b) => a.id.localeCompare(b.id)));
    return Object.freeze(state.sortedRows.slice(offset, offset + limit)
        .map(row => Object.freeze({ id: row.id, values: Object.freeze({ ...row.values }) })));
}
/** AX-TBL-005 */
export function exportDataTable(owner: DataTable): Uint8Array {
    const state = requireTable(owner);
    const rows = readDataTableWindow(owner, 0, Math.min(512, Math.max(1, state.rows.size)));
    const allRows = state.rows.size <= 512 ? rows
        : [...state.rows.values()].sort((a, b) => a.id.localeCompare(b.id));
    return new TextEncoder().encode(canonicalizeProjectValue({ schemaId: state.schemaId, tableId: state.tableId,
        columns: state.columns, maximumRows: state.maximumRows, rows: allRows }, limits));
}
/** AX-TBL-006 */
export function importDataTable(owner: DataTable, expectedGeneration: number, bytes: Uint8Array): void {
    const state = requireTable(owner);
    if (expectedGeneration !== state.generation)
        throw new Error("data table generation conflict");
    if (!(bytes instanceof Uint8Array)
        || bytes.byteLength < 1 || bytes.byteLength > limits.maximumOutputBytes)
        throw new RangeError("data table import bytes are invalid");
    const value = decodeCanonicalProjectValue(bytes.slice(), limits) as {
        columns?: unknown;
        maximumRows?: unknown;
        rows?: unknown;
    };
    const canonical = new TextEncoder().encode(canonicalizeProjectValue(value, limits));
    if (canonical.length !== bytes.length
        || canonical.some((item, index) => item !== bytes[index]))
        throw new TypeError("data table import is not canonical");
    const schemaId = typeof (value as Record<string, unknown>)["schemaId"] === "string"
        ? (value as Record<string, string>)["schemaId"]! : "game.custom", tableId = typeof (value as Record<string, unknown>)["tableId"] === "string"
        ? (value as Record<string, string>)["tableId"]! : "table.main";
    if (!Array.isArray(value.columns) || !Array.isArray(value.rows) || value.maximumRows !== state.maximumRows
        || schemaId !== state.schemaId || tableId !== state.tableId
        || canonicalizeProjectValue(value.columns, limits)
            !== canonicalizeProjectValue(state.columns, limits)) {
        throw new TypeError("data table schema does not match");
    }
    const candidate = new Map<string, DataTableRow>();
    for (const row of value.rows as DataTableRow[]) {
        const valid = validateRow(state, freezeRow(row));
        if (candidate.has(valid.id) || candidate.size === state.maximumRows) {
            throw new RangeError("data table imported rows are invalid");
        }
        candidate.set(valid.id, valid);
    }
    state.rows = candidate;
    state.sortedRows = null;
    state.generation += 1;
}
/** AX-TBL-007 */
export function destroyDataTable(owner: DataTable): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("data table is foreign");
    if (state.closed)
        return;
    state.rows.clear();
    state.byColumn.clear();
    state.closed = true;
}
/** AX-TBL-008 */
export function createDataTableFromBytes(bytes: Uint8Array): DataTable {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 1
        || bytes.byteLength > limits.maximumOutputBytes) {
        throw new RangeError("data table bytes are invalid");
    }
    const value = decodeCanonicalProjectValue(bytes.slice(), limits) as {
        columns?: unknown;
        maximumRows?: unknown;
    };
    if (!Array.isArray(value.columns) || !Number.isSafeInteger(value.maximumRows)) {
        throw new TypeError("data table payload is invalid");
    }
    const columns = Object.freeze(value.columns.map(column => {
        const source = column as DataTableColumn;
        return Object.freeze({ ...source, ...(source.enumValues === undefined ? {}
            : { enumValues: Object.freeze([...source.enumValues]) }) });
    })) as readonly DataTableColumn[], record = value as Record<string, unknown>;
    const table = createDataTable(columns, value.maximumRows as number, Object.freeze({
        schemaId: typeof record["schemaId"] === "string" ? record["schemaId"] : "game.custom",
        tableId: typeof record["tableId"] === "string" ? record["tableId"] : "table.main",
    }));
    try {
        importDataTable(table, 0, bytes);
        return table;
    }
    catch (error) {
        destroyDataTable(table);
        throw error;
    }
}

/** AX-TBL-011 */
export function copyDataTableColumns(owner: DataTable): readonly DataTableColumn[] {
    const state = requireTable(owner);
    return Object.freeze(state.columns.map(column => Object.freeze({ ...column,
        ...(column.enumValues === undefined ? {} : { enumValues: Object.freeze([...column.enumValues]) }) })));
}
/** AX-TBL-009 */
export function commitDataTableRows(owner: DataTable, expectedGeneration: number, rows: readonly DataTableRow[]): number {
    const state = requireTable(owner);
    if (expectedGeneration !== state.generation)
        throw new Error("data table generation conflict");
    if (!Object.isFrozen(rows) || rows.length < 1 || rows.length > 10000)
        throw new RangeError("data table batch is invalid");
    const candidate = new Map(state.rows);
    for (const row of rows) {
        const valid = validateRow(state, row);
        candidate.set(valid.id, valid);
        if (candidate.size > state.maximumRows)
            throw new RangeError("data table capacity is exhausted");
    }
    state.rows = candidate;
    state.sortedRows = null;
    state.generation += 1;
    return rows.length;
}
/** AX-TBL-010 */
export function diffDataTableBytes(owner: DataTable, bytes: Uint8Array): DataTableDiff {
    const state = requireTable(owner), candidate = createDataTableFromBytes(bytes);
    try {
        const other = requireTable(candidate);
        if (canonicalizeProjectValue(other.columns, limits) !== canonicalizeProjectValue(state.columns, limits))
            throw new TypeError("data table schemas differ");
        const added: string[] = [], removed: string[] = [], changed: string[] = [];
        for (const [id, row] of other.rows) {
            const prior = state.rows.get(id);
            if (prior === undefined)
                added.push(id);
            else if (canonicalizeProjectValue(prior.values, limits) !== canonicalizeProjectValue(row.values, limits))
                changed.push(id);
        }
        for (const id of state.rows.keys())
            if (!other.rows.has(id))
                removed.push(id);
        return Object.freeze({ addedIds: Object.freeze(added.sort()), removedIds: Object.freeze(removed.sort()),
            changedIds: Object.freeze(changed.sort()) });
    }
    finally {
        destroyDataTable(candidate);
    }
}
/** AX-TBL-012 */
export function exportDataTableCsv(owner: DataTable): Uint8Array {
    const state = requireTable(owner), rows = [...state.rows.values()].sort((left, right) => left.id.localeCompare(right.id, "en"));
    const lines = [["$id", ...state.columns.map(column => column.id)].map(csvCell).join(",")];
    for (const row of rows)
        lines.push([row.id, ...state.columns.map(column => row.values[column.id] ?? "")].map(csvCell).join(","));
    const result = new TextEncoder().encode(lines.join("\r\n") + "\r\n");
    if (result.byteLength > limits.maximumOutputBytes)
        throw new RangeError("data table CSV exceeds the portable size limit");
    return result;
}
