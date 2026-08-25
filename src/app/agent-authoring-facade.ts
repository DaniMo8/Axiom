import { compileWorkbenchActionCatalog, invokeWorkbenchActionCatalog, queryWorkbenchActionCatalog,
type WorkbenchAction, type WorkbenchActionReceipt } from "./workbench-action-catalog.ts";

export interface AgentProjectSummary {
    readonly projectId: string;
    readonly projectName: string;
    readonly workspace: "game" | "scene" | "assets" | "data";
    readonly resourceType: string;
    readonly resourceName: string;
    readonly resourceId: string | null;
    readonly problemCount: number;
    readonly nextActions: readonly string[];
}
export interface AgentAuthoringFacade { readonly closed: boolean; readonly commandCount: number; }
export interface AgentResourceResult { readonly type: "game" | "scene" | "asset" | "data"; readonly id: string; readonly name: string; }
interface State { actions: readonly WorkbenchAction[]; summary: () => AgentProjectSummary; resources: () => readonly AgentResourceResult[]; closed: boolean; }
const states = new WeakMap<AgentAuthoringFacade, State>();
function requireFacade(facade: AgentAuthoringFacade): State {
    const state = states.get(facade);
    if (state === undefined || state.closed || !Object.isFrozen(facade)) throw new TypeError("agent authoring facade is closed or foreign");
    return state;
}
function copySummary(value: AgentProjectSummary): AgentProjectSummary {
    if (value === null || typeof value !== "object" || !Object.isFrozen(value) || typeof value.projectId !== "string"
        || typeof value.projectName !== "string" || !["game", "scene", "assets", "data"].includes(value.workspace)
        || typeof value.resourceType !== "string" || typeof value.resourceName !== "string"
        || value.resourceId !== null && typeof value.resourceId !== "string" || !Number.isSafeInteger(value.problemCount)
        || value.problemCount < 0 || !Array.isArray(value.nextActions) || !Object.isFrozen(value.nextActions)
        || value.nextActions.some(action => typeof action !== "string" || action.length < 1 || action.length > 96))
        throw new TypeError("agent project summary is invalid");
    return Object.freeze({ ...value, nextActions: Object.freeze([...value.nextActions]) });
}

/** AX-APP-606 */
export function initializeAgentAuthoringFacade(actions: readonly WorkbenchAction[], summary: () => AgentProjectSummary,
resources: () => readonly AgentResourceResult[]): AgentAuthoringFacade {
    if (typeof summary !== "function" || typeof resources !== "function") throw new TypeError("agent providers are invalid");
    const catalog = compileWorkbenchActionCatalog(actions), state: State = { actions: catalog, summary, resources, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed },
        commandCount: { enumerable: true, get: () => state.actions.length } })) as AgentAuthoringFacade;
    states.set(facade, state); return facade;
}
/** AX-APP-607 */
export function inspectAgentProject(facade: AgentAuthoringFacade): AgentProjectSummary { return copySummary(requireFacade(facade).summary()); }
/** AX-APP-608 */
export function queryAgentAuthoringCommands(facade: AgentAuthoringFacade, query: string, limit = 8): readonly Readonly<Pick<WorkbenchAction,
"id" | "label" | "category" | "help">>[] {
    return Object.freeze(queryWorkbenchActionCatalog(requireFacade(facade).actions, query, limit)
        .map(action => Object.freeze({ id: action.id, label: action.label, category: action.category, help: action.help })));
}
/** AX-APP-609 */
export async function invokeAgentAuthoringCommand(facade: AgentAuthoringFacade, id: string): Promise<WorkbenchActionReceipt> {
    return await invokeWorkbenchActionCatalog(requireFacade(facade).actions, id);
}
/** AX-APP-613 */
export function findAgentResources(facade: AgentAuthoringFacade, query: string, limit = 16): readonly AgentResourceResult[] {
    const state = requireFacade(facade), normalized = query.trim().toLocaleLowerCase();
    if (query.length > 128 || normalized.length < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 64)
        throw new RangeError("agent resource query is invalid");
    const values = state.resources();
    if (!Array.isArray(values) || !Object.isFrozen(values)) throw new TypeError("agent resources are invalid");
    const results = values.filter(value => value !== null && typeof value === "object" && Object.isFrozen(value)
        && ["game", "scene", "asset", "data"].includes(value.type) && typeof value.id === "string" && typeof value.name === "string"
        && `${value.type} ${value.id} ${value.name}`.toLocaleLowerCase().includes(normalized)).slice(0, limit)
        .map(value => Object.freeze({ type: value.type, id: value.id, name: value.name }));
    return Object.freeze(results);
}
/** AX-APP-610 */
export function destroyAgentAuthoringFacade(facade: AgentAuthoringFacade): void {
    const state = states.get(facade);
    if (state === undefined || !Object.isFrozen(facade)) throw new TypeError("agent authoring facade is foreign");
    state.closed = true; state.actions = Object.freeze([]); state.summary = () => { throw new TypeError("agent authoring facade is closed"); };
    state.resources = () => Object.freeze([]);
}
