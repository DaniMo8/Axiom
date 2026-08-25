import { candidateValidateActivityWindow, type CandidateActivityActionKind, type CandidateActivityDomain,
    type CandidateActivitySeverity, type CandidateActivityTab, type CandidateActivityWindow }
    from "./activity-drawer-candidate.ts";

export type CandidateActivityAvailability = "available" | "unavailable" | "not-applicable";
export interface CandidateActivityTabSummary {
    readonly tab: CandidateActivityTab;
    readonly availability: CandidateActivityAvailability;
    readonly reason: string | null;
    readonly count: number;
}
export interface CandidateActivityDrawerView {
    readonly format: "AXDRAWERVIEW1";
    readonly selectedTab: CandidateActivityTab;
    readonly domain: CandidateActivityDomain | "all";
    readonly severity: CandidateActivitySeverity | "all";
    readonly filtered: boolean;
    readonly selectedStableKey: string | null;
    readonly summaries: readonly CandidateActivityTabSummary[];
    readonly window: CandidateActivityWindow;
}
export interface CandidateActivityDrawerHosts {
    readonly root: HTMLElement;
    readonly tablist: HTMLElement;
    readonly summary: HTMLElement;
    readonly filters: HTMLElement;
    readonly rows: HTMLElement;
    readonly details: HTMLElement;
    readonly status: HTMLOutputElement;
}
export interface CandidateActivityDrawerUi { readonly closed: boolean; readonly hasPendingUpdate: boolean; }
export type CandidateActivityUiIntent = Readonly<{
    kind: "select-tab" | "row-action";
    tab: CandidateActivityTab;
    commandId: string | null;
    action: CandidateActivityActionKind | null;
    stableKey: string | null;
    generation: number;
}>;
export type CandidateActivityUiInvoker = (intent: CandidateActivityUiIntent) => void;

interface UiState {
    hosts: CandidateActivityDrawerHosts | null;
    rendered: CandidateActivityDrawerView;
    latest: CandidateActivityDrawerView;
    pending: boolean;
    selectedKey: string | null;
    listeners: Array<readonly [HTMLElement, string, EventListener]>;
    invoker: CandidateActivityUiInvoker;
    tabButtons: Map<CandidateActivityTab, HTMLButtonElement>;
    updateButton: HTMLButtonElement | null;
    closed: boolean;
}
const states = new WeakMap<CandidateActivityDrawerUi, UiState>();
const tabOrder: readonly CandidateActivityTab[] = Object.freeze(["problems", "console", "runtime-watch", "imports",
    "tasks", "performance", "history"]), labels: Readonly<Record<CandidateActivityTab, string>> = Object.freeze({
    problems: "Problems", console: "Console", "runtime-watch": "Runtime Watch", imports: "Imports", tasks: "Tasks",
    performance: "Performance", history: "History"
});

function exact(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)
        || Object.getPrototypeOf(value) !== Object.prototype
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) throw new TypeError(label + " is invalid");
    const descriptors = Object.getOwnPropertyDescriptors(value), result: Record<string, unknown> = Object.create(null);
    for (const key of keys) {
        const descriptor = descriptors[key];
        if (descriptor === undefined || !("value" in descriptor) || descriptor.get !== undefined || descriptor.set !== undefined
            || descriptor.writable || descriptor.configurable || !descriptor.enumerable) throw new TypeError(label + " is invalid");
        result[key] = descriptor.value;
    }
    return result;
}
function safe(value: unknown, nullable: boolean): string | null {
    if (value === null && nullable) return null;
    if (typeof value !== "string" || value.length < 1 || value.length > 240 || value.trim() !== value
        || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value)) throw new TypeError("activity UI text is unsafe");
    return value;
}
function ownView(input: CandidateActivityDrawerView): CandidateActivityDrawerView {
    const row = exact(input, ["format", "selectedTab", "domain", "severity", "filtered", "selectedStableKey", "summaries",
        "window"], "activity drawer view"), summaries = row["summaries"];
    if (row["format"] !== "AXDRAWERVIEW1" || !tabOrder.includes(row["selectedTab"] as CandidateActivityTab)
        || typeof row["filtered"] !== "boolean" || !Array.isArray(summaries) || !Object.isFrozen(summaries)
        || summaries.length !== tabOrder.length || row["selectedStableKey"] !== null
            && typeof row["selectedStableKey"] !== "string") throw new TypeError("activity drawer view is invalid");
    const ownedSummaries = summaries.map((summary, index) => {
        const value = exact(summary, ["tab", "availability", "reason", "count"], "activity tab summary"),
            availability = value["availability"];
        if (value["tab"] !== tabOrder[index] || availability !== "available" && availability !== "unavailable"
            && availability !== "not-applicable" || !Number.isSafeInteger(value["count"]) || (value["count"] as number) < 0
            || (availability === "available") !== (value["reason"] === null))
            throw new TypeError("activity tab summary is invalid");
        return Object.freeze({ tab: value["tab"] as CandidateActivityTab,
            availability: availability as CandidateActivityAvailability, reason: safe(value["reason"], true),
            count: value["count"] as number });
    });
    const windowValue = candidateValidateActivityWindow(row["window"] as CandidateActivityWindow);
    if (windowValue.tab !== row["selectedTab"]) throw new TypeError("activity window belongs to another tab");
    return Object.freeze({ format: "AXDRAWERVIEW1", selectedTab: row["selectedTab"] as CandidateActivityTab,
        domain: row["domain"] as CandidateActivityDrawerView["domain"],
        severity: row["severity"] as CandidateActivityDrawerView["severity"], filtered: row["filtered"] as boolean,
        selectedStableKey: row["selectedStableKey"] as string | null, summaries: Object.freeze(ownedSummaries),
        window: windowValue });
}
function validElement(value: unknown, documentValue?: Document): asserts value is HTMLElement {
    if (typeof value !== "object" || value === null || !("ownerDocument" in value) || !("isConnected" in value)
        || !(value as HTMLElement).isConnected || typeof (value as HTMLElement).replaceChildren !== "function"
        || documentValue !== undefined && (value as HTMLElement).ownerDocument !== documentValue)
        throw new TypeError("activity host element is invalid");
}
function ownHosts(input: CandidateActivityDrawerHosts): CandidateActivityDrawerHosts {
    exact(input, ["root", "tablist", "summary", "filters", "rows", "details", "status"], "activity hosts");
    validElement(input.root);
    const values = [input.root, input.tablist, input.summary, input.filters, input.rows, input.details, input.status];
    for (const value of values) validElement(value, input.root.ownerDocument);
    if (new Set(values).size !== values.length) throw new TypeError("activity hosts must be distinct");
    return input;
}
function getState(ui: CandidateActivityDrawerUi): UiState {
    const value = states.get(ui);
    if (value === undefined || value.closed || !Object.isFrozen(ui)) throw new TypeError("activity UI is closed or foreign");
    return value;
}
function listen(state: UiState, element: HTMLElement, type: string, listener: EventListener): void {
    element.addEventListener(type, listener); state.listeners.push([element, type, listener]);
}
function inside(state: UiState): boolean {
    const active = state.hosts!.root.ownerDocument.activeElement;
    return active !== null && (state.hosts!.rows.contains(active) || state.hosts!.details.contains(active));
}
function invoke(state: UiState, intent: CandidateActivityUiIntent): void {
    try { state.invoker(intent); }
    catch (error) { state.hosts!.status.textContent = "Activity action failed: "
        + (error instanceof Error ? error.message : "unknown error"); }
}
function renderTabs(state: UiState): void {
    const documentValue = state.hosts!.root.ownerDocument;
    state.hosts!.tablist.setAttribute("role", "tablist");
    state.hosts!.tablist.setAttribute("aria-label", "Activity");
    if (state.tabButtons.size === 0) for (const tab of tabOrder) {
        const button = documentValue.createElement("button");
        button.type = "button"; button.id = "axiom-activity-tab-" + tab; button.setAttribute("role", "tab");
        button.setAttribute("aria-controls", "axiom-activity-panel"); button.style.minWidth = "44px";
        const activate = (() => invoke(state, Object.freeze({ kind: "select-tab", tab, commandId: null, action: null,
            stableKey: null, generation: state.rendered.window.generation }))) as EventListener;
        listen(state, button, "click", activate);
        listen(state, button, "keydown", ((event: KeyboardEvent) => {
            let index = tabOrder.indexOf(tab);
            if (event.key === "Home") index = 0; else if (event.key === "End") index = tabOrder.length - 1;
            else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                const rtl = state.hosts!.root.ownerDocument.defaultView?.getComputedStyle(state.hosts!.root).direction === "rtl",
                    forward = event.key === "ArrowRight" ? !rtl : rtl;
                index = (index + (forward ? 1 : -1) + tabOrder.length) % tabOrder.length;
            } else return;
            event.preventDefault(); state.tabButtons.get(tabOrder[index]!)!.focus();
        }) as EventListener);
        state.tabButtons.set(tab, button);
    }
    state.hosts!.tablist.replaceChildren(...tabOrder.map(tab => state.tabButtons.get(tab)!));
    for (const summary of state.latest.summaries) {
        const button = state.tabButtons.get(summary.tab)!;
        button.textContent = labels[summary.tab] + " (" + summary.count + ")";
        button.setAttribute("aria-selected", String(summary.tab === state.rendered.selectedTab));
        button.tabIndex = summary.tab === state.rendered.selectedTab ? 0 : -1;
    }
}
function availabilityText(state: UiState): string | null {
    const summary = state.rendered.summaries.find(value => value.tab === state.rendered.selectedTab)!;
    if (summary.availability === "available") return null;
    return labels[summary.tab] + " is " + (summary.availability === "unavailable" ? "unavailable" : "not applicable")
        + ". " + summary.reason;
}
function render(state: UiState): void {
    const hosts = state.hosts!, documentValue = hosts.root.ownerDocument, windowValue = state.rendered.window;
    renderTabs(state);
    hosts.root.setAttribute("aria-label", "Activity"); hosts.root.dataset["activityGeneration"] = String(windowValue.generation);
    hosts.rows.id = "axiom-activity-panel"; hosts.rows.setAttribute("role", "tabpanel");
    hosts.rows.setAttribute("aria-labelledby", "axiom-activity-tab-" + state.rendered.selectedTab);
    hosts.summary.textContent = windowValue.matched + " items. " + windowValue.dropped + " older items dropped.";
    hosts.filters.textContent = state.rendered.filtered ? "Filters are active." : "All items.";
    const unavailable = availabilityText(state), list = documentValue.createElement("ul");
    if (unavailable !== null) { const paragraph = documentValue.createElement("p"); paragraph.textContent = unavailable;
        hosts.rows.replaceChildren(paragraph); }
    else if (windowValue.rows.length === 0) { const paragraph = documentValue.createElement("p");
        paragraph.textContent = state.rendered.filtered ? "No items match these filters."
            : "No " + labels[state.rendered.selectedTab].toLocaleLowerCase("en-US") + " found.";
        hosts.rows.replaceChildren(paragraph); }
    else {
        for (let index = 0; index < windowValue.rows.length; index += 1) {
            const row = windowValue.rows[index]!, item = documentValue.createElement("li"), button = documentValue.createElement("button");
            button.type = "button"; button.dataset["stableKey"] = row.stableKey; button.style.minHeight = "44px";
            button.setAttribute("aria-posinset", String(index + 1)); button.setAttribute("aria-setsize", String(windowValue.matched));
            button.textContent = row.severity + ": " + row.title + ". " + row.message;
            listen(state, button, "click", (() => { state.selectedKey = row.stableKey; renderDetails(state); }) as EventListener);
            item.append(button); list.append(item);
        }
        hosts.rows.replaceChildren(list);
    }
    renderDetails(state);
    if (state.pending) showUpdateButton(state); else { state.updateButton = null; }
}
function renderDetails(state: UiState): void {
    const host = state.hosts!.details, documentValue = host.ownerDocument, key = state.selectedKey,
        row = key === null ? undefined : state.rendered.window.rows.find(value => value.stableKey === key);
    if (key === null) { host.replaceChildren(); return; }
    const heading = documentValue.createElement("h3"); heading.textContent = row?.title ?? "Item no longer available";
    if (row === undefined) { const text = documentValue.createElement("p"); text.textContent = "This item is no longer available.";
        host.replaceChildren(heading, text); return; }
    const message = documentValue.createElement("p"); message.textContent = row.message;
    const elements: HTMLElement[] = [heading, message];
    for (const action of row.actions) {
        const button = documentValue.createElement("button"); button.type = "button"; button.textContent = action.kind;
        button.disabled = !action.enabled; button.style.minHeight = "44px";
        if (action.disabledReason !== null) button.setAttribute("aria-label", action.kind + ": " + action.disabledReason);
        if (action.enabled) listen(state, button, "click", (() => {
            if (action.kind === "cancel") renderCancellationReview(state, row.stableKey, row.title, action.commandId);
            else invoke(state, Object.freeze({ kind: "row-action", tab: state.rendered.selectedTab,
                commandId: action.commandId, action: action.kind, stableKey: row.stableKey,
                generation: state.rendered.window.generation }));
        }) as EventListener);
        elements.push(button);
    }
    host.replaceChildren(...elements);
}
function renderCancellationReview(state: UiState, stableKey: string, title: string, commandId: string): void {
    const host = state.hosts!.details, documentValue = host.ownerDocument, heading = documentValue.createElement("h3"),
        explanation = documentValue.createElement("p"), request = documentValue.createElement("button"),
        keepRunning = documentValue.createElement("button"), generation = state.rendered.window.generation;
    heading.textContent = "Request cancellation";
    explanation.textContent = "Request cancellation of “" + title
        + "”? The task will stop only if it has not begun publishing changes.";
    request.type = "button"; request.textContent = "Request cancellation"; request.style.minHeight = "44px";
    keepRunning.type = "button"; keepRunning.textContent = "Keep running"; keepRunning.style.minHeight = "44px";
    listen(state, request, "click", (() => {
        request.disabled = true;
        invoke(state, Object.freeze({ kind: "row-action", tab: state.rendered.selectedTab, commandId,
            action: "cancel", stableKey, generation }));
        state.hosts!.status.textContent = "Cancellation requested.";
    }) as EventListener);
    listen(state, keepRunning, "click", (() => renderDetails(state)) as EventListener);
    host.replaceChildren(heading, explanation, request, keepRunning); heading.tabIndex = -1; heading.focus();
}
function showUpdateButton(state: UiState): void {
    if (state.updateButton !== null) return;
    const button = state.hosts!.root.ownerDocument.createElement("button"); button.type = "button";
    button.textContent = "Updates available"; button.style.minHeight = "44px"; button.setAttribute("aria-live", "off");
    listen(state, button, "click", (() => candidateApplyPendingActivityUpdates(findFacade(state))) as EventListener);
    state.hosts!.summary.append(button); state.updateButton = button;
}
function findFacade(target: UiState): CandidateActivityDrawerUi {
    for (const facade of facades) if (states.get(facade) === target) return facade;
    throw new TypeError("activity UI is foreign");
}
const facades = new Set<CandidateActivityDrawerUi>();

/** Isolated R3 Activity projection adapter. It is not production-importable or approved. */
export function candidateMountActivityDrawerUi(hostsInput: CandidateActivityDrawerHosts,
viewInput: CandidateActivityDrawerView, invoker: CandidateActivityUiInvoker): CandidateActivityDrawerUi {
    const hosts = ownHosts(hostsInput), view = ownView(viewInput);
    if (typeof invoker !== "function") throw new TypeError("activity UI invoker is invalid");
    const state: UiState = { hosts, rendered: view, latest: view, pending: false,
        selectedKey: view.selectedStableKey, listeners: [], invoker, tabButtons: new Map(), updateButton: null, closed: false },
        facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed },
            hasPendingUpdate: { enumerable: true, get: () => state.pending } })) as CandidateActivityDrawerUi;
    states.set(facade, state); facades.add(facade);
    hosts.status.setAttribute("role", "status"); hosts.status.setAttribute("aria-live", "polite");
    render(state); return facade;
}

/** Coalesces background generations while the creator is interacting with rows or details. */
export function candidateUpdateActivityDrawerUi(ui: CandidateActivityDrawerUi, viewInput: CandidateActivityDrawerView): void {
    const state = getState(ui), view = ownView(viewInput);
    if (view.window.generation < state.latest.window.generation) throw new Error("activity UI generation rolled back");
    state.latest = view;
    if (inside(state)) { state.pending = view.window.generation !== state.rendered.window.generation; renderTabs(state);
        if (state.pending) showUpdateButton(state); return; }
    state.rendered = view; state.pending = false; state.selectedKey = view.selectedStableKey ?? state.selectedKey; render(state);
}

export function candidateApplyPendingActivityUpdates(ui: CandidateActivityDrawerUi): boolean {
    const state = getState(ui);
    if (!state.pending) return false;
    state.rendered = state.latest; state.pending = false; render(state); return true;
}

export function candidateDestroyActivityDrawerUi(ui: CandidateActivityDrawerUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui)) throw new TypeError("activity UI is foreign");
    if (state.closed) return;
    state.closed = true;
    for (const [element, type, listener] of state.listeners) element.removeEventListener(type, listener);
    state.listeners.length = 0; state.hosts?.tablist.replaceChildren(); state.hosts?.rows.replaceChildren();
    state.hosts?.details.replaceChildren(); state.hosts = null; state.updateButton = null; facades.delete(ui);
}
