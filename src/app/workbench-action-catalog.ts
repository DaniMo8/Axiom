export interface WorkbenchAction {
    readonly id: string;
    readonly label: string;
    readonly category: string;
    readonly keywords: readonly string[];
    readonly help: string;
    readonly shortcut?: string;
    readonly run: () => void | Promise<void>;
}
export interface WorkbenchActionReceipt {
    readonly id: string;
    readonly label: string;
    readonly category: string;
}
const catalogues = new WeakSet<readonly WorkbenchAction[]>();
const idPattern = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
function visible(value: unknown, maximum: number): value is string {
    return typeof value === "string" && value.trim().length > 0 && value.length <= maximum
        && !/[\u0000-\u001f\u007f]/u.test(value);
}
/** AX-APP-274 */
export function compileWorkbenchActionCatalog(actions: readonly WorkbenchAction[]): readonly WorkbenchAction[] {
    if (!Array.isArray(actions) || !Object.isFrozen(actions) || actions.length < 1 || actions.length > 128) {
        throw new RangeError("Workbench actions are invalid");
    }
    const ids = new Set<string>();
    const owned = actions.map(action => {
        if (typeof action !== "object" || action === null || !Object.isFrozen(action)
            || !idPattern.test(action.id) || ids.has(action.id) || !visible(action.label, 96)
            || !visible(action.category, 32) || !visible(action.help, 240)
            || !Array.isArray(action.keywords) || !Object.isFrozen(action.keywords)
            || action.keywords.length > 16
            || (action.keywords as readonly unknown[]).some((keyword: unknown) => !visible(keyword, 48))
            || (action.shortcut !== undefined && !visible(action.shortcut, 32))
            || typeof action.run !== "function") {
            throw new RangeError("Workbench action descriptor is invalid");
        }
        ids.add(action.id);
        const common = { id: action.id, label: action.label, category: action.category,
            keywords: Object.freeze([...action.keywords]), help: action.help, run: action.run };
        return action.shortcut === undefined ? Object.freeze(common)
            : Object.freeze({ ...common, shortcut: action.shortcut });
    });
    const catalogue = Object.freeze(owned);
    catalogues.add(catalogue);
    return catalogue;
}
/** AX-APP-275 */
export function queryWorkbenchActionCatalog(catalogue: readonly WorkbenchAction[], query: string, limit = 8): readonly WorkbenchAction[] {
    if (!catalogues.has(catalogue) || typeof query !== "string" || query.length > 128
        || !Number.isInteger(limit) || limit < 1 || limit > 32) {
        throw new RangeError("Workbench action query is invalid");
    }
    const tokens = query.trim().toLocaleLowerCase().split(/\s+/u).filter(token => token.length > 0);
    if (tokens.length === 0)
        return Object.freeze([]);
    return Object.freeze(catalogue.filter(action => {
        const searchable = (`${action.id} ${action.label} ${action.category} ${action.keywords.join(" ")} `
            + `${action.help} ${action.shortcut ?? ""}`).toLocaleLowerCase();
        return tokens.every(token => searchable.includes(token));
    }).slice(0, limit));
}
/** AX-APP-391 */
export async function invokeWorkbenchActionCatalog(catalogue: readonly WorkbenchAction[], id: string): Promise<WorkbenchActionReceipt> {
    if (!catalogues.has(catalogue) || typeof id !== "string" || !idPattern.test(id))
        throw new RangeError("Workbench action invocation is invalid");
    const action = catalogue.find(candidate => candidate.id === id);
    if (action === undefined)
        throw new RangeError("Workbench action is unavailable");
    await action.run();
    return Object.freeze({ id: action.id, label: action.label, category: action.category });
}
