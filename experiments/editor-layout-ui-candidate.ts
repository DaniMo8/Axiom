import { candidateValidateLayoutChangePreview, candidateValidateLayoutMigrationReport, candidateValidateLayoutProjection,
    type CandidateLayoutChangePreview, type CandidateLayoutMigrationReport,
    type CandidateLayoutProjection } from "./editor-layout-migration-candidate.ts";

export interface CandidateEditorLayoutHosts {
    readonly root: HTMLElement;
    readonly rail: HTMLElement;
    readonly browser: HTMLElement;
    readonly workspace: HTMLElement;
    readonly inspector: HTMLElement;
    readonly drawer: HTMLElement;
    readonly migration: HTMLElement;
    readonly review: HTMLElement;
    readonly status: HTMLOutputElement;
}
export interface CandidateEditorLayoutUi {
    readonly closed: boolean;
}
export type CandidateLayoutUiAction = "continue-migration" | "review-migration" | "apply-layout-change"
    | "cancel-layout-change";
export type CandidateLayoutUiInvoker = (action: CandidateLayoutUiAction) => void;
interface CandidateEditorLayoutUiState {
    hosts: CandidateEditorLayoutHosts | null;
    listeners: Array<readonly [HTMLElement, string, EventListener]>;
    migrationHeading: HTMLElement | null;
    invoker: CandidateLayoutUiInvoker;
    closed: boolean;
}
const states = new WeakMap<CandidateEditorLayoutUi, CandidateEditorLayoutUiState>();

function validElement(value: unknown, documentValue?: Document): asserts value is HTMLElement {
    if (typeof value !== "object" || value === null || !("ownerDocument" in value) || !("isConnected" in value)
        || (value as HTMLElement).ownerDocument === null || !(value as HTMLElement).isConnected
        || typeof (value as HTMLElement).setAttribute !== "function"
        || typeof (value as HTMLElement).replaceChildren !== "function"
        || documentValue !== undefined && (value as HTMLElement).ownerDocument !== documentValue)
        throw new TypeError("layout host element is invalid");
}
function ownHosts(value: CandidateEditorLayoutHosts): CandidateEditorLayoutHosts {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)) throw new TypeError("layout hosts are invalid");
    const keys = ["root", "rail", "browser", "workspace", "inspector", "drawer", "migration", "review", "status"];
    if (Object.keys(value).sort().join("|") !== keys.sort().join("|")) throw new TypeError("layout hosts are invalid");
    validElement(value.root);
    const documentValue = value.root.ownerDocument, elements = keys.map(key => value[key as keyof CandidateEditorLayoutHosts]);
    for (const element of elements) validElement(element, documentValue);
    if (new Set(elements).size !== elements.length) throw new TypeError("layout hosts must be distinct");
    return value;
}
function state(value: CandidateEditorLayoutUi): CandidateEditorLayoutUiState {
    const result = states.get(value);
    if (result === undefined || !Object.isFrozen(value) || result.closed) throw new TypeError("layout UI is closed or foreign");
    return result;
}
function percent(basisPoints: number): string {
    return (basisPoints / 100).toFixed(2) + "%";
}
function applyProjection(hosts: CandidateEditorLayoutHosts, input: CandidateLayoutProjection): void {
    const projection = candidateValidateLayoutProjection(input);
    hosts.root.dataset["layoutMode"] = projection.mode;
    hosts.root.setAttribute("dir", projection.direction);
    hosts.root.style.setProperty("--axiom-browser-basis", percent(projection.browserBasisPoints));
    hosts.root.style.setProperty("--axiom-inspector-basis", percent(projection.inspectorBasisPoints));
    hosts.root.style.setProperty("--axiom-drawer-basis", percent(projection.drawerBasisPoints));
    hosts.rail.setAttribute("aria-label", "Authoring workspaces");
    hosts.browser.setAttribute("aria-label", "Project resources");
    hosts.workspace.setAttribute("aria-label", "Active workspace");
    hosts.inspector.setAttribute("aria-label", "Inspector");
    hosts.drawer.setAttribute("aria-label", "Activity");
    hosts.browser.dataset["presentation"] = projection.browserPresentation;
    hosts.inspector.dataset["presentation"] = projection.inspectorPresentation;
    hosts.drawer.dataset["presentation"] = projection.mode === "single-column" ? "full-width" : "bottom";
    hosts.inspector.hidden = projection.inspectorPresentation === "hidden";
}
function listen(uiState: CandidateEditorLayoutUiState, element: HTMLElement, action: CandidateLayoutUiAction): void {
    const listener = (() => {
        try {
            uiState.invoker(action);
            uiState.hosts!.status.textContent = action === "apply-layout-change"
                ? "Layout change requested." : action === "cancel-layout-change" ? "Layout review closed."
                    : action === "continue-migration" ? "Continuing to your workspace." : "Layout changes opened for review.";
        } catch (error) {
            uiState.hosts!.status.textContent = "Layout action failed: "
                + (error instanceof Error ? error.message : "unknown error");
        }
    }) as EventListener;
    element.addEventListener("click", listener);
    uiState.listeners.push([element, "click", listener]);
}
function migrationNotice(uiState: CandidateEditorLayoutUiState, report: CandidateLayoutMigrationReport | null): void {
    const host = uiState.hosts!.migration;
    host.replaceChildren();
    uiState.migrationHeading = null;
    if (report === null) return;
    const ownedReport = candidateValidateLayoutMigrationReport(report);
    if (ownedReport.source === "modern" || ownedReport.source === "default"
        && !ownedReport.recoveredInvalidModern) return;
    const documentValue = host.ownerDocument, section = documentValue.createElement("section"),
        heading = documentValue.createElement("h2"), summary = documentValue.createElement("p"),
        continueButton = documentValue.createElement("button"), reviewButton = documentValue.createElement("button");
    section.setAttribute("aria-labelledby", "axiom-layout-migration-heading");
    heading.id = "axiom-layout-migration-heading";
    heading.tabIndex = -1;
    heading.textContent = "Workspace updated";
    summary.textContent = ownedReport.recoveredInvalidModern
        ? "A damaged newer layout was replaced from the preserved legacy layout. Your Project content was not changed."
        : "Your tools moved to the new workspace layout. Your Project content was not changed.";
    continueButton.type = "button";
    continueButton.textContent = "Continue to " + ownedReport.migratedRoute;
    reviewButton.type = "button";
    reviewButton.textContent = "Review layout changes";
    section.append(heading, summary, continueButton, reviewButton);
    host.replaceChildren(section);
    uiState.migrationHeading = heading;
    listen(uiState, continueButton, "continue-migration");
    listen(uiState, reviewButton, "review-migration");
}

/** Isolated R3 semantic layout adapter. It is not production-importable or approved. */
export function candidateMountEditorLayoutUi(hostsInput: CandidateEditorLayoutHosts,
projection: CandidateLayoutProjection, report: CandidateLayoutMigrationReport | null,
invoker: CandidateLayoutUiInvoker): CandidateEditorLayoutUi {
    const hosts = ownHosts(hostsInput);
    if (typeof invoker !== "function") throw new TypeError("layout UI invoker is invalid");
    const uiState: CandidateEditorLayoutUiState = { hosts, listeners: [], migrationHeading: null, invoker, closed: false },
        facade = Object.freeze(Object.defineProperties({}, {
            closed: { enumerable: true, get: () => uiState.closed }
        })) as CandidateEditorLayoutUi;
    states.set(facade, uiState);
    hosts.status.setAttribute("role", "status");
    hosts.status.setAttribute("aria-live", "polite");
    applyProjection(hosts, projection);
    migrationNotice(uiState, report);
    return facade;
}

/** Applies device-context projection without moving focus or replacing workspace content. */
export function candidateUpdateEditorLayoutUi(ui: CandidateEditorLayoutUi,
projection: CandidateLayoutProjection): void {
    applyProjection(state(ui).hosts!, projection);
}

/** Shows exact preset/reset effects; invoking Apply still crosses the DOM-free commit boundary. */
export function candidateShowEditorLayoutReview(ui: CandidateEditorLayoutUi,
previewInput: CandidateLayoutChangePreview): void {
    const uiState = state(ui), preview = candidateValidateLayoutChangePreview(previewInput),
        host = uiState.hosts!.review, documentValue = host.ownerDocument, heading = documentValue.createElement("h2"),
        list = documentValue.createElement("ul"), apply = documentValue.createElement("button"),
        cancel = documentValue.createElement("button");
    heading.textContent = "Review layout changes";
    for (const field of preview.changedFields) {
        const item = documentValue.createElement("li");
        item.textContent = field;
        list.append(item);
    }
    apply.type = "button";
    apply.textContent = "Apply layout";
    apply.disabled = preview.changedFields.length === 0;
    cancel.type = "button";
    cancel.textContent = "Cancel";
    host.replaceChildren(heading, list, apply, cancel);
    if (!apply.disabled) listen(uiState, apply, "apply-layout-change");
    listen(uiState, cancel, "cancel-layout-change");
}

/** Explicit startup focus step; mounting and responsive updates are focus-neutral. */
export function candidateFocusEditorLayoutMigration(ui: CandidateEditorLayoutUi): boolean {
    const uiState = state(ui);
    if (uiState.migrationHeading === null) return false;
    uiState.migrationHeading.focus();
    return true;
}

export function candidateDestroyEditorLayoutUi(ui: CandidateEditorLayoutUi): void {
    const uiState = states.get(ui);
    if (uiState === undefined || !Object.isFrozen(ui)) throw new TypeError("layout UI is foreign");
    if (uiState.closed) return;
    uiState.closed = true;
    for (const [element, type, listener] of uiState.listeners) element.removeEventListener(type, listener);
    uiState.listeners.length = 0;
    uiState.hosts?.migration.replaceChildren();
    uiState.hosts?.review.replaceChildren();
    uiState.hosts = null;
    uiState.migrationHeading = null;
}
