import { compileWorkbenchActionCatalog, type WorkbenchAction } from "./workbench-action-catalog.ts";
import { copyWorkbenchProblemSummary, readWorkbenchProblems, type WorkbenchProblemDomain, type WorkbenchProblems } from "./workbench-problems.ts";
export interface WorkbenchProblemsUi {
    readonly closed: boolean;
}
export interface WorkbenchProblemActionReceipt {
    readonly code: string;
    readonly kind: "focus" | "fix";
    readonly actionId: string;
    readonly domain: WorkbenchProblemDomain;
    readonly objectId: string | null;
    readonly property: string | null;
}
export type WorkbenchProblemFocusPublisher = (domain: WorkbenchProblemDomain, objectId: string | null, property: string | null) => void;
interface State {
    root: Document | null;
    owner: WorkbenchProblems | null;
    actions: readonly WorkbenchAction[];
    details: HTMLDetailsElement | null;
    summary: HTMLElement | null;
    list: HTMLElement | null;
    filter: HTMLSelectElement | null;
    listener: EventListener | null;
    focus: WorkbenchProblemFocusPublisher | null;
    closed: boolean;
}
const states = new WeakMap<WorkbenchProblemsUi, State>();
function requireUi(ui: WorkbenchProblemsUi): State {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Problems UI is closed or foreign");
    return state;
}
function render(state: State): void {
    const domain = state.filter!.value as WorkbenchProblemDomain | "all", summary = copyWorkbenchProblemSummary(state
        .owner!), windowValue = readWorkbenchProblems(state.owner!, domain, 0, 100), fragment = state.root!.createDocumentFragment();
    state.summary!.textContent = `Problems ${summary.total} · ${summary.error} errors · ${summary.warning} warnings · ${summary.info} info`;
    for (const problem of windowValue.records) {
        const article = state.root!.createElement("article"), heading = state.root!.createElement("b"),
        help = state.root!.createElement("p"), context = state.root!.createElement("small"), actions = state.root!.createElement("div");
        article.dataset["severity"] = problem.severity;
        heading.textContent = `${problem.severity.toUpperCase()} · ${problem.code} · ${problem.message}`;
        context.textContent = [problem.domain, problem.objectId, problem.property].filter(Boolean).join(" / ");
        help.textContent = problem.help;
        for (const [label, actionId] of [["Focus", problem.focusActionId], ["Fix", problem.fixActionId]] as const)
            if (actionId !== undefined) {
                const button = state.root!.createElement("button");
                button.type = "button";
                button.textContent = label;
                button.dataset["problemAction"] = actionId;
                button.dataset["problemCode"] = problem.code;
                actions.append(button);
            }
        article.append(heading, context, help, actions);
        fragment.append(article);
    }
    if (windowValue.records.length === 0) {
        const empty = state.root!.createElement("p");
        empty.textContent = "No problems in this scope.";
        fragment.append(empty);
    }
    state.list!.replaceChildren(fragment);
}
/** AX-APP-390 */
export async function invokeWorkbenchProblemAction(ui: WorkbenchProblemsUi, code: string, kind: "focus" | "fix"): Promise<WorkbenchProblemActionReceipt> {
    const state = requireUi(ui), problem = readWorkbenchProblems(state.owner!).records.find(record => record.code === code);
    if (problem === undefined || kind !== "focus" && kind !== "fix")
        throw new RangeError("Problem action request is invalid");
    const actionId = kind === "focus" ? problem.focusActionId : problem.fixActionId, action = state.actions.find(value => value.id === actionId);
    if (actionId === undefined || action === undefined)
        throw new RangeError("Problem action is unavailable");
    if (kind === "focus" && state.focus !== null)
        state.focus(problem.domain, problem.objectId ?? null, problem.property ?? null);
    await action.run();
    return Object.freeze({ code, kind, actionId, domain: problem.domain,
        objectId: problem.objectId ?? null, property: problem.property ?? null });
}
/** AX-APP-281 */
export function initializeWorkbenchProblemsUi(root:
Document, owner: WorkbenchProblems, actions: readonly WorkbenchAction[], focus: WorkbenchProblemFocusPublisher | null = null): WorkbenchProblemsUi {
    if (root === null || typeof root !== "object" || owner.closed || (focus !== null && typeof focus !== "function"))
        throw new TypeError("Problems UI initialization is invalid");
    const details = root.getElementById("workbench-problems"), summary = root.getElementById("workbench-problems-summary"),
    list = root.getElementById("workbench-problems-list"), filter = root.getElementById("workbench-problems-filter");
    if (!(details instanceof HTMLDetailsElement) || !(summary instanceof HTMLElement) || !(list instanceof HTMLElement)
        || !(filter instanceof HTMLSelectElement))
        throw new Error("Problems UI ports are invalid");
    const state: State = { root, owner, actions: compileWorkbenchActionCatalog(actions), details, summary, list, filter,
        listener: null, focus, closed: false };
    const facade = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as WorkbenchProblemsUi;
    const listener = ((event: Event) => {
        if (event.type === "change") {
            render(state);
            return;
        }
        const target = event.target;
        if (!(target instanceof Element))
            return;
        const button = target.closest<HTMLButtonElement>("[data-problem-action]");
        if (button === null)
            return;
        const problem = readWorkbenchProblems(owner).records.find(record => record.code === button.dataset["problemCode"]);
        if (problem === undefined)
            return;
        const kind = problem.focusActionId === button.dataset["problemAction"] ? "focus" : "fix";
        void invokeWorkbenchProblemAction(facade, problem.code, kind);
    }) as EventListener;
    state.listener = listener;
    filter.addEventListener("change", listener);
    list.addEventListener("click", listener);
    states.set(facade, state);
    render(state);
    return facade;
}
/** AX-APP-282 */
export function refreshWorkbenchProblemsUi(ui: WorkbenchProblemsUi): void { render(requireUi(ui)); }
/** AX-APP-283 */
export function destroyWorkbenchProblemsUi(ui: WorkbenchProblemsUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Problems UI is foreign");
    if (state.closed)
        return;
    state.filter!.removeEventListener("change", state.listener!);
    state.list!.removeEventListener("click", state.listener!);
    state.root = null;
    state.owner = null;
    state.actions = Object.freeze([]);
    state.details = null;
    state.summary = null;
    state.list = null;
    state.filter = null;
    state.listener = null;
    state.focus = null;
    state.closed = true;
}
