export type CapabilityRequestDomain = "game" | "scene" | "asset" | "data";
export type CapabilityRequestState
= "requested" | "researched" | "contracted" | "experimental" | "verified" | "approved" | "adopted" | "rejected" | "deprecated" | "retired";
export interface CapabilityRequestUiRecord {
    readonly requestId: string;
    readonly transitionSequence: number;
    readonly domain: CapabilityRequestDomain;
    readonly state: CapabilityRequestState;
    readonly title: string;
    readonly intent: string;
    readonly affectedItem: string;
    readonly fallback: string;
    readonly lastUpdate: string;
    readonly standaloneAffected: boolean;
    readonly blocksBuild: boolean;
    readonly technicalSummary: string;
    readonly risk: "low" | "medium" | "high" | "critical";
    readonly testSummary: string;
    readonly benchmarkSummary: string;
    readonly evidenceHash: string | null;
    readonly actionFenceHash: string;
    readonly published: boolean;
    readonly publicationInterrupted: boolean;
    readonly permissions: Readonly<{
        compare: boolean;
        approve: boolean;
        reject: boolean;
        publish: boolean;
        recover: boolean;
        adopt: boolean;
    }>;
    readonly permissionReasons: Readonly<{
        approve: string | null;
        reject: string | null;
        publish: string | null;
        recover: string | null;
        adopt: string | null;
    }>;
}
export interface CapabilityRequestsUi {
    readonly count: number;
    readonly closed: boolean;
}
export type CapabilityRequestUiAction = "open" | "retry" | "copy-id" | "compare" | "approve" | "reject" | "publish" | "recover" | "adopt";
export type CapabilityRequestUiPublisher = (requestId: string, action: CapabilityRequestUiAction) => void;
export interface CapabilityEvidenceComparisonUi {
    readonly format: "AXCAPCOMPARE1";
    readonly risk: string;
    readonly changedArtifactCount: number;
    readonly artifacts: readonly Readonly<{
        kind: string;
        path: string;
        change: string;
    }>[];
    readonly gates: readonly Readonly<{
        gate: string;
        prior: string | null;
        proposed: string;
    }>[];
    readonly benchmark: Readonly<{
        regressionPercent: number;
        tolerancePercent: number;
    }>;
}
export interface CapabilityLifecycleSessionUi {
    readonly status: "authenticated";
    readonly assurance: "local-development";
    readonly actorId: string;
    readonly displayName: string;
    readonly roles: readonly string[];
    readonly expiresAt: string;
}
interface State {
    root: Document | null;
    details: HTMLDetailsElement | null;
    summary: HTMLElement | null;
    session: HTMLElement | null;
    list: HTMLElement | null;
    records: readonly CapabilityRequestUiRecord[];
    listener: EventListener | null;
    publisher: CapabilityRequestUiPublisher | null;
    closed: boolean;
}
const states = new WeakMap<CapabilityRequestsUi, State>();
function requireCapabilityRequestsUi(ui: CapabilityRequestsUi): State {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Capability Requests UI is closed or foreign");
    return state;
}
/** AX-APP-472 */
export function projectCapabilityRequestCreatorState(state: CapabilityRequestState): string {
    if (state === "requested" || state === "researched" || state === "contracted")
        return "Requested";
    if (state === "experimental" || state === "verified")
        return "Being prepared";
    if (state === "approved")
        return "Engine update ready";
    if (state === "adopted")
        return "Available";
    if (state === "rejected")
        return "Could not be added";
    if (state === "deprecated")
        return "Replacement needed";
    if (state === "retired")
        return "No longer available";
    throw new RangeError("Capability request state is invalid");
}
function copyCapabilityRequestRecords(records: readonly CapabilityRequestUiRecord[]): readonly CapabilityRequestUiRecord[] {
    if (!Array.isArray(records) || !Object.isFrozen(records) || records.length > 1024)
        throw new RangeError("Capability Request records are invalid");
    const seen = new Set<string>(), output: CapabilityRequestUiRecord[] = [];
    for (const record of records) {
        if (!Object.isFrozen(record) || !/^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(record.requestId) || seen.has(record.requestId)
            || !Number.isSafeInteger(record.transitionSequence) || record.transitionSequence < 0
            || !["game", "scene", "asset", "data"].includes(record.domain) || typeof record.standaloneAffected !== "boolean"
            || typeof record.blocksBuild !== "boolean" || !["low", "medium", "high", "critical"].includes(record.risk)
            || record.evidenceHash !== null && !/^[a-f0-9]{64}$/u.test(record.evidenceHash)
            || !/^[a-f0-9]{64}$/u.test(record.actionFenceHash)
            || typeof record.published !== "boolean" || typeof record.publicationInterrupted !== "boolean"
            || record.published && record.publicationInterrupted
            || !Object.isFrozen(record.permissions)
            || Object.keys(record.permissions).sort().join("|") !== "adopt|approve|compare|publish|recover|reject"
            || !Object.isFrozen(record.permissionReasons)
            || Object.keys(record.permissionReasons).sort().join("|") !== "adopt|approve|publish|recover|reject"
            || Object.values(record.permissionReasons).some(value => value !== null
                && (typeof value !== "string" || value.trim() !== value || value.length < 1 || value.length > 512))
            || Object.values(record.permissions).some(value => typeof value !== "boolean"))
            throw new RangeError("Capability Request record identity is invalid");
        for (const value of [record.title, record.intent, record.affectedItem, record.fallback, record.lastUpdate,
            record.technicalSummary, record.testSummary, record.benchmarkSummary])
            if (typeof value !== "string" || value.trim() !== value || value.length < 1 || value.length > 4096)
                throw new RangeError("Capability Request record text is invalid");
        projectCapabilityRequestCreatorState(record.state);
        seen.add(record.requestId);
        output.push(Object.freeze({ ...record }));
    }
    output.sort((left, right) => left.requestId.localeCompare(right.requestId, "en"));
    return Object.freeze(output);
}
function renderCapabilityRequests(state: State): void {
    const fragment = state.root!.createDocumentFragment();
    state.summary!.textContent = `Requests ${state.records.length}`;
    for (const record of state.records) {
        const article = state.root!.createElement("article"), heading = state.root!.createElement("h3"),
        progress = state.root!.createElement("span"), intent = state.root!.createElement("p"), context = state.root!.createElement("small"),
        fallback = state.root!.createElement("p"), actions = state.root!.createElement("div"), open = state.root!.createElement("button"), copy = state
            .root!.createElement("button"), technical = state.root!.createElement("details"), technicalHeading = state.root!.createElement("summary"),
            code = state.root!.createElement("code"), technicalText = state.root!.createElement("p"), evidence = state.root!.createElement("p");
        article.dataset["state"] = record.state;
        article.dataset["domain"] = record.domain;
        article.dataset["requestId"] = record.requestId;
        heading.textContent = record.title;
        progress.textContent = projectCapabilityRequestCreatorState(record.state);
        intent.textContent = record.intent;
        context.textContent = `${record.domain} · ${record.affectedItem} · Risk ${record.risk} · ${record.lastUpdate}`;
        fallback.textContent = `Current fallback: ${record.fallback}`;
        open.type = "button";
        open.textContent = "Open affected item";
        open.dataset["requestAction"] = "open";
        copy.type = "button";
        copy.textContent = "Copy ID";
        copy.dataset["requestAction"] = "copy-id";
        actions.dataset["requestId"] = record.requestId;
        actions.append(open, copy);
        if (record.permissions.compare && record.evidenceHash !== null) {
            const compare = state.root!.createElement("button");
            compare.type = "button";
            compare.textContent = "Compare evidence";
            compare.dataset["requestAction"] = "compare";
            actions.append(compare);
        }
        const governedAction = (action: "approve" | "reject" | "publish" | "recover" | "adopt", label: string) => {
            const button = state.root!.createElement("button"), reason = record.permissionReasons[action];
            button.type = "button";
            button.textContent = label;
            button.dataset["requestAction"] = action;
            if (!record.permissions[action]) {
                button.setAttribute("aria-disabled", "true");
                button.title = reason ?? "Action unavailable";
            }
            actions.append(button);
            if (reason !== null) {
                const explanation = state.root!.createElement("small");
                explanation.textContent = `${label}: ${reason}`;
                explanation.dataset["disabledReason"] = action;
                actions.append(explanation);
            }
        };
        if (record.state === "verified")
            governedAction("approve", "Approve");
        if (["requested", "researched", "contracted", "experimental", "verified"].includes(record.state))
            governedAction("reject", "Reject");
        if (record.state === "approved" && !record.published && !record.publicationInterrupted)
            governedAction("publish", "Publish engine update");
        if (record.publicationInterrupted)
            governedAction("recover", "Recover publication");
        if (record.state === "approved" && record.published)
            governedAction("adopt", "Adopt into this game");
        if (record.state === "adopted") {
            const retry = state.root!.createElement("button");
            retry.type = "button";
            retry.textContent = "Retry original action";
            retry.dataset["requestAction"] = "retry";
            actions.append(retry);
        }
        technicalHeading.textContent = "Technical details";
        code.textContent = record.requestId;
        technicalText.textContent = `${record.technicalSummary} · Standalone ${record.standaloneAffected ? "affected" : "not affected"}`
            + ` · Build ${record.blocksBuild ? "blocked" : "not blocked"}`;
        evidence.textContent = `Tests: ${record.testSummary} · Benchmark: ${record.benchmarkSummary}`
            + (record.evidenceHash === null ? " · Evidence pending" : ` · Evidence ${record.evidenceHash.slice(0, 12)}`);
        technical.append(technicalHeading, code, technicalText, evidence);
        article.append(heading, progress, context, intent, fallback, actions, technical);
        fragment.append(article);
    }
    if (state.records.length === 0) {
        const empty = state.root!.createElement("p");
        empty.textContent = "No capability requests. Missing engine behavior will appear here without changing your game.";
        fragment.append(empty);
    }
    state.list!.replaceChildren(fragment);
}
/** AX-APP-473 */
export function initializeCapabilityRequestsUi(root: Document): CapabilityRequestsUi {
    const details = root.getElementById("capability-requests"), summary = root.getElementById("capability-requests-summary"),
    session = root.getElementById("capability-requests-session"), list = root.getElementById("capability-requests-list");
    if (!(details instanceof HTMLDetailsElement) || !(summary instanceof HTMLElement) || !(session instanceof HTMLElement)
        || !(list instanceof HTMLElement))
        throw new Error("Capability Requests UI ports are invalid");
    const state: State = { root, details, summary, session, list, records: Object.freeze([]), listener: null, publisher: null, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, {
        count: { enumerable: true, get: () => state.closed ? 0 : state.records.length },
        closed: { enumerable: true, get: () => state.closed }
    })) as CapabilityRequestsUi;
    const listener = ((event: Event) => {
        const target = event.target;
        if (!(target instanceof Element))
            return;
        const button = target.closest<HTMLButtonElement>("[data-request-action]"), actions = button?.closest<HTMLElement>("[data-request-id]");
        if (button === null || button === undefined || actions === null || actions === undefined)
            return;
        if (button.getAttribute("aria-disabled") === "true")
            return;
        const requestId = actions.dataset["requestId"]!, action = button.dataset["requestAction"] as CapabilityRequestUiAction;
        if (action === "copy-id" && globalThis.navigator?.clipboard !== undefined)
            void globalThis.navigator.clipboard.writeText(requestId).catch(() => undefined);
        state.publisher?.(requestId, action);
    }) as EventListener;
    state.listener = listener;
    list.addEventListener("click", listener);
    states.set(facade, state);
    renderCapabilityRequests(state);
    return facade;
}
/** AX-APP-474 */
export function replaceCapabilityRequestsUi(ui: CapabilityRequestsUi, records: readonly CapabilityRequestUiRecord[]): void {
    const state = requireCapabilityRequestsUi(ui), owned = copyCapabilityRequestRecords(records);
    state.records = owned;
    renderCapabilityRequests(state);
}
/** AX-APP-475 */
export function setCapabilityRequestsUiPublisher(ui: CapabilityRequestsUi, publisher: CapabilityRequestUiPublisher | null): void {
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("Capability Requests publisher is invalid");
    requireCapabilityRequestsUi(ui).publisher = publisher;
}
/** AX-APP-510 */
export function renderCapabilityEvidenceComparison(ui: CapabilityRequestsUi, requestId: string, comparison: CapabilityEvidenceComparisonUi): void {
    const state = requireCapabilityRequestsUi(ui);
    if (!/^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(requestId) || comparison.format !== "AXCAPCOMPARE1"
        || !Number.isSafeInteger(comparison.changedArtifactCount) || comparison.changedArtifactCount < 0
        || !Array.isArray(comparison.artifacts) || !Array.isArray(comparison.gates)
        || !Number.isFinite(comparison.benchmark.regressionPercent) || !Number.isFinite(comparison.benchmark.tolerancePercent))
        throw new RangeError("Capability evidence comparison is invalid");
    const article = [...state.list!.querySelectorAll<HTMLElement>("article[data-request-id]")]
        .find(value => value.dataset["requestId"] === requestId);
    if (article === undefined)
        throw new RangeError("Capability Request comparison target is missing");
    const prior = article
        .querySelector("[data-evidence-comparison]"), details = state.root!.createElement("details"), summary = state.root!.createElement("summary"),
        overview = state.root!.createElement("p"), artifacts = state.root!.createElement("ul"), gates = state.root!.createElement("ul");
    details.dataset["evidenceComparison"] = "true";
    details.open = true;
    summary.textContent = "Evidence comparison";
    overview.textContent = `Risk ${comparison.risk} · ${comparison.changedArtifactCount} artifact changes · benchmark `
        + `${comparison.benchmark.regressionPercent}% / ${comparison.benchmark.tolerancePercent}% tolerance`;
    for (const artifact of comparison.artifacts) {
        const item = state.root!.createElement("li");
        item.textContent = `${artifact.change}: ${artifact.kind} · ${artifact.path}`;
        artifacts.append(item);
    }
    for (const gate of comparison.gates) {
        const item = state.root!.createElement("li");
        item.textContent = `${gate.gate}: ${gate.prior ?? "new"} → ${gate.proposed}`;
        gates.append(item);
    }
    details.append(summary, overview, artifacts, gates);
    prior?.remove();
    article.append(details);
}
/** AX-APP-511 */
export function confirmCapabilityLifecycleAction(ui:
CapabilityRequestsUi, requestId: string, action: "approve" | "reject" | "publish" | "recover" | "adopt"): Promise<Readonly<{
    rationale: string;
}> | null> {
    const state = requireCapabilityRequestsUi(ui), record = state.records.find(value => value.requestId === requestId);
    if (record === undefined || action === "approve" && (!record.permissions.approve || record.state !== "verified")
        || action === "reject" && !record.permissions.reject || action === "publish" && !record.permissions.publish
        || action === "recover" && !record.permissions.recover || action === "adopt" && !record.permissions.adopt)
        throw new Error("Capability lifecycle action is unavailable");
    const dialog = state.root!.createElement("dialog"), heading = state.root!.createElement("h2"),
    overview = state.root!.createElement("p"), form = state.root!.createElement("form"), rationale = state.root!.createElement("textarea"),
    label = state.root!.createElement("label"), cancel = state.root!.createElement("button"), submit = state.root!.createElement("button");
    heading.id = `capability-action-${requestId}`;
    heading.textContent = action === "approve" ? "Approve engine update"
        : action === "reject" ? "Decline request" : action === "publish" ? "Publish engine update"
            : action === "recover" ? "Recover publication" : "Adopt update into this game";
    overview.textContent = `${record.title}. Risk ${record.risk}. Current fallback: ${record.fallback}. `
        + (action === "approve" ? `Tests: ${record.testSummary}. Benchmark: ${record.benchmarkSummary}.`
            : action === "reject" ? "Declining is final; the isolated candidate will not change the current game."
                : action === "publish" ? "Publishing atomically updates the approved registry, facade, catalog, import map, and allowlist."
                    : action === "recover" ? "Recovery verifies the publication journal and either completes cleanup or restores prior approved files."
                        : "Adoption pins this exact approved version and production evidence into the current portable Project. "
                            + "It does not modify source assets.");
    dialog.setAttribute("aria-labelledby", heading.id);
    form.method = "dialog";
    label.textContent = "Review rationale";
    rationale.required = true;
    rationale.minLength = 10;
    rationale.maxLength = 2048;
    rationale.rows = 5;
    cancel.type = "button";
    cancel.textContent = "Cancel";
    submit.type = "submit";
    submit.textContent = action === "approve" ? "Approve engine update" : action === "reject" ? "Decline request"
        : action === "publish" ? "Publish engine update" : action === "recover" ? "Recover publication" : "Adopt into this game";
    label.append(rationale);
    form.append(label, cancel, submit);
    dialog.append(heading, overview, form);
    state.root!.body.append(dialog);
    return new Promise(resolve => {
        const finish = (value: Readonly<{
            rationale: string;
        }> | null) => { dialog.close(); dialog.remove(); resolve(value); };
        cancel.addEventListener("click", () => finish(null), { once: true });
        form.addEventListener("submit", event => {
            event.preventDefault();
            const value = rationale.value.trim();
            if (value.length < 10) {
                rationale.focus();
                return;
            }
            finish(Object.freeze({ rationale: value }));
        }, { once: true });
        dialog.addEventListener("cancel", event => { event.preventDefault(); finish(null); }, { once: true });
        dialog.showModal();
        heading.tabIndex = -1;
        heading.focus();
    });
}
/** AX-APP-512 */
export function renderCapabilityLifecycleStatus(ui: CapabilityRequestsUi, requestId: string, message: string, failure = false): void {
    const state = requireCapabilityRequestsUi(ui), article = [...state.list!.querySelectorAll<HTMLElement>("article[data-request-id]")]
        .find(value => value.dataset["requestId"] === requestId);
    if (article === undefined || typeof message !== "string" || message.trim() !== message || message.length < 1 || message.length > 4096)
        throw new RangeError("Capability lifecycle status is invalid");
    const prior = article.querySelector<HTMLElement>("[data-lifecycle-status]"), status = state.root!.createElement("p");
    status.dataset["lifecycleStatus"] = "true";
    status.textContent = message;
    status.setAttribute("role", failure ? "alert" : "status");
    status.tabIndex = -1;
    prior?.remove();
    article.append(status);
    status.focus();
}
/** AX-APP-513 */
export function renderCapabilityLifecycleSession(ui: CapabilityRequestsUi, session: CapabilityLifecycleSessionUi | null): void {
    const state = requireCapabilityRequestsUi(ui);
    if (session === null) {
        state.session!.textContent = "Read-only capability view · no authorized session";
        return;
    }
    if (!Object.isFrozen(session) || session.status !== "authenticated" || session.assurance !== "local-development"
        || !/^local:[a-z0-9][a-z0-9._-]{0,63}$/u.test(session.actorId) || typeof session.displayName !== "string"
        || session.displayName.trim() !== session.displayName || session.displayName.length < 1 || session.displayName.length > 128
        || !Array.isArray(session.roles) || !Object.isFrozen(session.roles) || session.roles.length < 1
        || session.roles.some((role, index) => typeof role !== "string" || index > 0
            && session.roles[index - 1]!.localeCompare(role, "en") >= 0) || !Number.isFinite(Date.parse(session.expiresAt)))
        throw new RangeError("Capability lifecycle session projection is invalid");
    state.session!.textContent = `${session.displayName} · ${session.actorId} · ${session.roles.join(", ")} · `
        + `local-development assurance · expires ${session.expiresAt}`;
}
/** AX-APP-514 */
export function renderCapabilityLifecycleReceipt(ui: CapabilityRequestsUi, requestId: string, receipt: unknown): void {
    const state = requireCapabilityRequestsUi(ui), article = [...state.list!.querySelectorAll<HTMLElement>("article[data-request-id]")]
        .find(value => value.dataset["requestId"] === requestId);
    if (article === undefined || receipt === null || typeof receipt !== "object" || Array.isArray(receipt))
        throw new RangeError("Capability lifecycle receipt is invalid");
    const text = JSON.stringify(receipt, null, 2);
    if (text.length < 2 || text.length > 262144)
        throw new RangeError("Capability lifecycle receipt is too large");
    const prior = article.querySelector("[data-lifecycle-receipt]"), details = state.root!.createElement("details"),
    summary = state.root!.createElement("summary"), pre = state.root!.createElement("pre"), copy = state.root!.createElement("button");
    details.dataset["lifecycleReceipt"] = "true";
    details.open = true;
    summary.textContent = "Canonical receipt";
    pre.textContent = text;
    copy.type = "button";
    copy.textContent = "Copy receipt";
    copy.addEventListener("click", () => {
        void globalThis.navigator?.clipboard?.writeText(text).catch(() => undefined);
    });
    details.append(summary, copy, pre);
    prior?.remove();
    article.append(details);
    summary.tabIndex = -1;
    summary.focus();
}
/** AX-APP-476 */
export function destroyCapabilityRequestsUi(ui: CapabilityRequestsUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Capability Requests UI is foreign");
    if (state.closed)
        return;
    state.list!.removeEventListener("click", state.listener!);
    state.root = null;
    state.details = null;
    state.summary = null;
    state.session = null;
    state.list = null;
    state.records = Object.freeze([]);
    state.listener = null;
    state.publisher = null;
    state.closed = true;
}
