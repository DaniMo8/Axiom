export type WorkbenchProblemSeverity = "error" | "warning" | "info";
export type WorkbenchProblemDomain = "project" | "world" | "assets" | "game" | "data" | "runtime";
export interface WorkbenchProblemRecord {
    readonly code: string;
    readonly severity: WorkbenchProblemSeverity;
    readonly domain: WorkbenchProblemDomain;
    readonly message: string;
    readonly help: string;
    readonly objectId?: string;
    readonly property?: string;
    readonly focusActionId?: string;
    readonly fixActionId?: string;
}
export interface WorkbenchProblemSummary {
    readonly total: number;
    readonly error: number;
    readonly warning: number;
    readonly info: number;
}
export interface WorkbenchProblemWindow {
    readonly total: number;
    readonly records: readonly WorkbenchProblemRecord[];
}
export interface WorkbenchProblems {
    readonly count: number;
    readonly closed: boolean;
}
interface State {
    records: readonly WorkbenchProblemRecord[];
    summary: WorkbenchProblemSummary;
    closed: boolean;
}
const states = new WeakMap<WorkbenchProblems, State>();
const codePattern = /^AXP-[A-Z][A-Z0-9]{2,15}-[0-9]{3,6}$/u;
const idPattern = /^[a-z0-9][a-z0-9._:-]{0,127}$/u;
const domains = new Set<WorkbenchProblemDomain>(["project", "world", "assets", "game", "data", "runtime"]);
const severities = new Set<WorkbenchProblemSeverity>(["error", "warning", "info"]);
function visible(value: unknown, maximum: number): value is string {
    return typeof value === "string" && value.trim().length > 0 && value.length <= maximum
        && !/[\u0000-\u001f\u007f]/u.test(value);
}
function requireProblems(owner: WorkbenchProblems): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("Problems owner is closed or foreign");
    return state;
}
function ownRecords(records: readonly WorkbenchProblemRecord[]): readonly WorkbenchProblemRecord[] {
    if (!Array.isArray(records) || !Object.isFrozen(records) || records.length > 1024)
        throw new RangeError("Problems are invalid");
    const codes = new Set<string>();
    return Object.freeze(records.map(record => {
        if (typeof record !== "object" || record === null || !Object.isFrozen(record)
            || !codePattern.test(record.code) || codes.has(record.code) || !severities.has(record.severity)
            || !domains.has(record.domain) || !visible(record.message, 240) || !visible(record.help, 400)) {
            throw new RangeError("Problem record is invalid");
        }
        for (const value of [record.objectId, record.property, record.focusActionId, record.fixActionId]) {
            if (value !== undefined && !idPattern.test(value))
                throw new RangeError("Problem reference is invalid");
        }
        codes.add(record.code);
        return Object.freeze({ ...record });
    }));
}
function summarize(records: readonly WorkbenchProblemRecord[]): WorkbenchProblemSummary {
    let error = 0, warning = 0, info = 0;
    for (const record of records) {
        if (record.severity === "error")
            error += 1;
        else if (record.severity === "warning")
            warning += 1;
        else
            info += 1;
    }
    return Object.freeze({ total: records.length, error, warning, info });
}
/** AX-APP-276 */
export function compileWorkbenchProblems(records: readonly WorkbenchProblemRecord[]): WorkbenchProblems {
    const owned = ownRecords(records), state: State = { records: owned, summary: summarize(owned), closed: false };
    const owner = Object.freeze(Object.defineProperties({}, { count: { enumerable: true, get: () => state.records.length },
        closed: { enumerable: true, get: () => state.closed } })) as WorkbenchProblems;
    states.set(owner, state);
    return owner;
}
/** AX-APP-277 */
export function readWorkbenchProblems(owner:
WorkbenchProblems, domain: WorkbenchProblemDomain | "all" = "all", offset = 0, limit = 100): WorkbenchProblemWindow {
    const state = requireProblems(owner);
    if ((domain !== "all" && !domains.has(domain)) || !Number.isInteger(offset) || offset < 0 || offset > 1024
        || !Number.isInteger(limit) || limit < 1 || limit > 100)
        throw new RangeError("Problems window is invalid");
    const matching = domain === "all" ? state.records : state.records.filter(record => record.domain === domain);
    return Object.freeze({ total: matching.length, records: Object.freeze(matching.slice(offset, offset + limit)) });
}
/** AX-APP-278 */
export function replaceWorkbenchProblems(owner: WorkbenchProblems, records: readonly WorkbenchProblemRecord[]): void {
    const state = requireProblems(owner), owned = ownRecords(records), summary = summarize(owned);
    state.records = owned;
    state.summary = summary;
}
/** AX-APP-279 */
export function copyWorkbenchProblemSummary(owner: WorkbenchProblems): WorkbenchProblemSummary {
    return Object.freeze({ ...requireProblems(owner).summary });
}
/** AX-APP-280 */
export function destroyWorkbenchProblems(owner: WorkbenchProblems): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Problems owner is foreign");
    if (state.closed)
        return;
    state.records = Object.freeze([]);
    state.summary = Object.freeze({ total: 0, error: 0, warning: 0, info: 0 });
    state.closed = true;
}
