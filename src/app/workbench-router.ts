export type WorkbenchDomain = "world" | "assets" | "game" | "data";
export interface WorkbenchRouter {
    readonly domain: WorkbenchDomain;
    readonly closed: boolean;
}
interface WorkbenchRouterState {
    root: HTMLElement | null;
    status: HTMLOutputElement | null;
    buttons: HTMLButtonElement[];
    listeners: Array<readonly [
        HTMLButtonElement,
        string,
        EventListener
    ]>;
    domain: WorkbenchDomain;
    closed: boolean;
}
const domains = Object.freeze(["world", "assets", "game", "data"] as const);
const routeDomain = (value: string | undefined): WorkbenchDomain | null => value === "scene" || value === "world" ? "world"
    : value === "assets" || value === "game" || value === "data" ? value : null;
const serializedDomain = (value: WorkbenchDomain): "scene" | "assets" | "game" | "data" => value === "world" ? "scene" : value;
const routers = new WeakMap<WorkbenchRouter, WorkbenchRouterState>();
function requireWorkbenchRouter(router: WorkbenchRouter): WorkbenchRouterState {
    const state = routers.get(router);
    if (state === undefined || !Object.isFrozen(router) || state.closed)
        throw new TypeError("workbench router is closed or foreign");
    return state;
}
function publishWorkbenchDomain(state: WorkbenchRouterState, domain: WorkbenchDomain, focus: boolean): void {
    if (!domains.includes(domain))
        throw new RangeError("workbench domain is invalid");
    const root = state.root!, status = state.status!;
    root.dataset["domain"] = serializedDomain(domain);
    state.domain = domain;
    for (let buttonIndex = 0; buttonIndex < state.buttons.length; buttonIndex += 1) {
        const button = state.buttons[buttonIndex]!, selected = routeDomain(button.dataset["workbenchDomain"]) === domain;
        button.setAttribute("aria-selected", String(selected));
        button.tabIndex = selected ? 0 : -1;
    }
    status.textContent = domain === "world" ? "Scene workspace"
        : `${domain[0]!.toUpperCase()}${domain.slice(1)} workspace`;
    if (focus)
        state.buttons.find(button => routeDomain(button.dataset["workbenchDomain"]) === domain)!.focus();
}
/** AX-APP-144 */
export function initializeWorkbenchRouter(documentValue: Document): WorkbenchRouter {
    if (documentValue === null || typeof documentValue !== "object" || typeof documentValue.querySelectorAll !== "function")
        throw new TypeError("workbench document is invalid");
    const root
    = documentValue.querySelector<HTMLElement>("#axiom-app"), status = documentValue.querySelector<HTMLOutputElement>("#workbench-route-status"),
    buttons = [...documentValue.querySelectorAll<HTMLButtonElement>("[data-workbench-domain]")];
    if (root === null || status === null || !root.isConnected || !status.isConnected || buttons.length !== domains.length
        || buttons.some(button => !button.isConnected) || new Set([root, status, ...buttons]).size !== buttons.length + 2)
        throw new Error("workbench routing markup is invalid");
    const declared = buttons.map(button => routeDomain(button.dataset["workbenchDomain"]));
    if (declared.some(value => value === null) || new Set(declared).size !== domains.length)
        throw new Error("workbench domains are invalid");
    const state: WorkbenchRouterState = { root, status, buttons, listeners: [], domain: "world", closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { domain: { enumerable: true, get: () => state.domain },
        closed: { enumerable: true, get: () => state.closed } })) as WorkbenchRouter;
    routers.set(facade, state);
    for (let index = 0; index < buttons.length; index += 1) {
        const button = buttons[index]!, domain = routeDomain(button.dataset["workbenchDomain"])!;
        const onClick = (() => selectWorkbenchDomain(facade, domain, false)) as EventListener;
        const onKey = ((event: Event) => {
            const keyboard = event as KeyboardEvent;
            let target = index;
            if (keyboard.key === "ArrowDown" || keyboard.key === "ArrowRight")
                target = (index + 1) % domains.length;
            else if (keyboard.key === "ArrowUp" || keyboard.key === "ArrowLeft")
                target = (index + domains.length - 1) % domains.length;
            else if (keyboard.key === "Home")
                target = 0;
            else if (keyboard.key === "End")
                target = domains.length - 1;
            else
                return;
            keyboard.preventDefault();
            selectWorkbenchDomain(facade, routeDomain(buttons[target]!.dataset["workbenchDomain"])!, true);
        }) as EventListener;
        for (const [type, listener] of [["click", onClick], ["keydown", onKey]] as const) {
            button.addEventListener(type, listener);
            state.listeners.push([button, type, listener]);
        }
    }
    publishWorkbenchDomain(state, "world", false);
    return facade;
}
/** AX-APP-145 */
export function selectWorkbenchDomain(router: WorkbenchRouter, domain: WorkbenchDomain, focus = false): void {
    const state = requireWorkbenchRouter(router);
    if (typeof focus !== "boolean")
        throw new TypeError("workbench focus policy is invalid");
    publishWorkbenchDomain(state, domain, focus);
}
/** AX-APP-342 */
export function saveWorkbenchLayout(router: WorkbenchRouter, storage: Storage): void {
    const state = requireWorkbenchRouter(router);
    if (storage === null || typeof storage.setItem !== "function")
        throw new TypeError("Workbench layout storage is invalid");
    const disclosures = [...state.root!.querySelectorAll<HTMLDetailsElement>("details[data-layout-disclosure]")]
        .map(value => Object.freeze({ key: value.dataset["layoutDisclosure"]!, open: value.open }));
    storage.setItem("axiom.workbench.layout.v1", JSON.stringify(Object.freeze({ version: 3,
        domain: serializedDomain(state.domain), disclosures })));
}
/** AX-APP-343 */
export function restoreWorkbenchLayout(router: WorkbenchRouter, storage: Storage): boolean {
    requireWorkbenchRouter(router);
    if (storage === null || typeof storage.getItem !== "function")
        throw new TypeError("Workbench layout storage is invalid");
    const text = storage.getItem("axiom.workbench.layout.v1");
    if (text === null)
        return false;
    try {
        const value = JSON.parse(text) as Record<string, unknown>;
        const domain = routeDomain(value["domain"] as string | undefined);
        if (value["version"] !== 1 && value["version"] !== 2 && value["version"] !== 3 || domain === null)
            return false;
        selectWorkbenchDomain(router, domain, false);
        if ((value["version"] === 2 || value["version"] === 3) && Array.isArray(value["disclosures"])) {
            const byKey = new Map([...requireWorkbenchRouter(router).root!
                    .querySelectorAll<HTMLDetailsElement>("details[data-layout-disclosure]")]
                .map(item => [item.dataset["layoutDisclosure"], item]));
            for (const candidate of value["disclosures"] as unknown[]) {
                if (candidate === null || typeof candidate !== "object")
                    continue;
                const record = candidate as Record<string, unknown>, target = byKey.get(record["key"] as string);
                if (target !== undefined && typeof record["open"] === "boolean")
                    target.open = record["open"];
            }
        }
        return true;
    }
    catch {
        return false;
    }
}
/** AX-APP-146 */
export function destroyWorkbenchRouter(router: WorkbenchRouter): void {
    const state = routers.get(router);
    if (state === undefined || !Object.isFrozen(router))
        throw new TypeError("workbench router is foreign");
    if (state.closed)
        return;
    state.closed = true;
    for (const [button, type, listener] of state.listeners)
        button.removeEventListener(type, listener);
    state.listeners.length = 0;
    state.buttons.length = 0;
    state.root = null;
    state.status = null;
}
