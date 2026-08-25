import assert from "node:assert/strict";
import test from "node:test";
import { candidateCreateActivityDrawer, candidateReplaceActivityProducer, candidateReadActivityDrawer,
    type CandidateActivityRecord, type CandidateActivityTab } from "../experiments/activity-drawer-candidate.ts";
import { candidateApplyPendingActivityUpdates, candidateDestroyActivityDrawerUi, candidateMountActivityDrawerUi,
    candidateUpdateActivityDrawerUi } from "../experiments/activity-drawer-ui-candidate.ts";

class FakeStyle { readonly values = new Map<string, string>(); set minWidth(value: string) { this.values.set("minWidth", value); }
    set minHeight(value: string) { this.values.set("minHeight", value); } }
class FakeElement {
    readonly ownerDocument: FakeDocument; readonly tagName: string; readonly dataset: Record<string, string> = {};
    readonly attributes = new Map<string, string>(); readonly children: FakeElement[] = [];
    readonly listeners = new Map<string, EventListener[]>(); readonly style = new FakeStyle();
    parent: FakeElement | null = null; isConnected = true; disabled = false; id = ""; tabIndex = 0; textContent = ""; type = "";
    constructor(tagName: string, documentValue: FakeDocument) { this.tagName = tagName; this.ownerDocument = documentValue; }
    setAttribute(name: string, value: string): void { this.attributes.set(name, value); }
    append(...values: FakeElement[]): void { for (const value of values) { value.parent = this; this.children.push(value); } }
    replaceChildren(...values: FakeElement[]): void { for (const child of this.children) child.parent = null;
        this.children.length = 0; this.append(...values); }
    addEventListener(type: string, listener: EventListener): void { const values = this.listeners.get(type) ?? [];
        values.push(listener); this.listeners.set(type, values); }
    removeEventListener(type: string, listener: EventListener): void { const values = this.listeners.get(type) ?? [],
        index = values.indexOf(listener); if (index >= 0) values.splice(index, 1); }
    focus(): void { this.ownerDocument.activeElement = this; }
    click(): void { if (!this.disabled) for (const listener of this.listeners.get("click") ?? []) listener(new Event("click")); }
    contains(value: unknown): boolean { for (let node = value as FakeElement | null; node !== null; node = node.parent)
        if (node === this) return true; return false; }
}
class FakeDocument {
    activeElement: FakeElement | null = null; defaultView = null;
    createElement(name: string): FakeElement { return new FakeElement(name, this); }
}
const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" });
const digest = "a".repeat(64);
function record(id: string, sequence: number, severity: "error" | "warning" | "info" = "info",
actions: CandidateActivityRecord["actions"] = frozen([])): CandidateActivityRecord {
    return frozen({ recordId: id, sequence, domain: "project", severity, state: "open", title: "Title " + id,
        message: "Safe message", targetId: null, receiptId: null, playSessionId: null, progressBasisPoints: null,
        calibration: null, performanceOutcome: null, redaction: "shown", redactionReasonCode: null, actions });
}
function snapshot(generation: number, records: readonly CandidateActivityRecord[]) {
    return frozen({ projectId, producerId: "compiler", producerEpoch: 1, producerGeneration: generation,
        tab: "problems" as const, authorityRevision: generation, redactionPolicyId: "axiom.redaction",
        redactionPolicyRevision: 1, redactionPolicyDigest: digest, droppedCount: 0, records: frozen([...records]) });
}
function query(tab: CandidateActivityTab = "problems") {
    return frozen({ tab, domain: "all" as const, severity: "all" as const, text: null, cursor: null, limit: 200 });
}
function summaries(runtime: "available" | "unavailable" = "unavailable") {
    const tabs: readonly CandidateActivityTab[] = ["problems", "console", "runtime-watch", "imports", "tasks",
        "performance", "history"];
    return frozen(tabs.map(tab => frozen({ tab, availability: tab === "runtime-watch" ? runtime : "available" as const,
        reason: tab === "runtime-watch" && runtime === "unavailable" ? "Play is not running" : null, count: 0 })));
}
function view(windowValue: ReturnType<typeof candidateReadActivityDrawer>, selectedStableKey: string | null = null) {
    return frozen({ format: "AXDRAWERVIEW1" as const, selectedTab: windowValue.tab, domain: "all" as const,
        severity: "all" as const, filtered: false, selectedStableKey, summaries: summaries(), window: windowValue });
}
function fixture() {
    const documentValue = new FakeDocument(), hosts: Record<string, FakeElement> = {};
    for (const key of ["root", "tablist", "summary", "filters", "rows", "details", "status"])
        hosts[key] = new FakeElement(key === "status" ? "output" : "section", documentValue);
    hosts["root"]!.append(hosts["tablist"]!, hosts["summary"]!, hosts["filters"]!, hosts["rows"]!, hosts["details"]!,
        hosts["status"]!);
    return { documentValue, hosts };
}
function hostInput(hosts: Record<string, FakeElement>) { return frozen({ root: hosts["root"]!, tablist: hosts["tablist"]!,
    summary: hosts["summary"]!, filters: hosts["filters"]!, rows: hosts["rows"]!, details: hosts["details"]!,
    status: hosts["status"]! }); }
function descendants(root: FakeElement): FakeElement[] { return root.children.flatMap(child => [child, ...descendants(child)]); }

test("renders seven persistent semantic tabs and honest empty/unavailable states", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null), { hosts } = fixture(), intents: unknown[] = [],
        ui = candidateMountActivityDrawerUi(hostInput(hosts) as never,
            view(candidateReadActivityDrawer(drawer, query())) as never, intent => intents.push(intent));
    const tabs = hosts["tablist"]!.children;
    assert.deepEqual(tabs.map(tab => tab.textContent?.replace(/ \(0\)$/u, "")),
        ["Problems", "Console", "Runtime Watch", "Imports", "Tasks", "Performance", "History"]);
    assert.equal(hosts["tablist"]!.attributes.get("role"), "tablist");
    assert.equal(hosts["rows"]!.attributes.get("role"), "tabpanel");
    tabs[2]!.click();
    assert.deepEqual(intents, [{ kind: "select-tab", tab: "runtime-watch", commandId: null, action: null,
        stableKey: null, generation: 0 }]);
    candidateDestroyActivityDrawerUi(ui);
});

test("focused interaction defers reorder and applies only the newest generation explicitly", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null);
    candidateReplaceActivityProducer(drawer, 0, snapshot(0, [record("old", 1)]));
    const { documentValue, hosts } = fixture(), ui = candidateMountActivityDrawerUi(hostInput(hosts) as never,
        view(candidateReadActivityDrawer(drawer, query())) as never, () => {}),
        oldButton = descendants(hosts["rows"]!).find(value => value.tagName === "button")!;
    oldButton.focus();
    candidateReplaceActivityProducer(drawer, 1, snapshot(1, [record("new", 2, "error")]));
    candidateUpdateActivityDrawerUi(ui, view(candidateReadActivityDrawer(drawer, query())) as never);
    assert.equal(documentValue.activeElement, oldButton);
    assert.equal(ui.hasPendingUpdate, true);
    assert.match(descendants(hosts["rows"]!).find(value => value.tagName === "button")!.textContent, /old/u);
    assert.equal(candidateApplyPendingActivityUpdates(ui), true);
    assert.match(descendants(hosts["rows"]!).find(value => value.tagName === "button")!.textContent, /new/u);
    assert.equal(ui.hasPendingUpdate, false);
    candidateDestroyActivityDrawerUi(ui);
});

test("row activation opens details only; explicit action emits a fenced command intent", () => {
    const action = frozen({ kind: "locate" as const, commandId: "problem.locate", enabled: true, disabledReason: null }),
        drawer = candidateCreateActivityDrawer(projectId, null);
    candidateReplaceActivityProducer(drawer, 0, snapshot(0, [record("problem", 1, "error", frozen([action]))]));
    const { hosts } = fixture(), intents: unknown[] = [], ui = candidateMountActivityDrawerUi(hostInput(hosts) as never,
        view(candidateReadActivityDrawer(drawer, query())) as never, intent => intents.push(intent)),
        rowButton = descendants(hosts["rows"]!).find(value => value.tagName === "button")!;
    rowButton.click();
    assert.deepEqual(intents, []);
    const actionButton = descendants(hosts["details"]!).find(value => value.tagName === "button")!;
    actionButton.click();
    assert.equal((intents[0] as { commandId: string }).commandId, "problem.locate");
    assert.equal((intents[0] as { generation: number }).generation, 1);
    candidateDestroyActivityDrawerUi(ui);
});

test("Cancel opens a before-publication review and repeated activation emits one request only", () => {
    const cancel = frozen({ kind: "cancel" as const, commandId: "task.cancel", enabled: true, disabledReason: null }),
        task = frozen({ ...record("import-task", 1, "info", frozen([cancel])), state: "running" as const }),
        drawer = candidateCreateActivityDrawer(projectId, null);
    candidateReplaceActivityProducer(drawer, 0, snapshot(0, [task]));
    const { documentValue, hosts } = fixture(), intents: unknown[] = [],
        ui = candidateMountActivityDrawerUi(hostInput(hosts) as never,
            view(candidateReadActivityDrawer(drawer, query())) as never, intent => intents.push(intent));
    descendants(hosts["rows"]!).find(value => value.tagName === "button")!.click();
    descendants(hosts["details"]!).find(value => value.tagName === "button")!.click();
    const review = descendants(hosts["details"]!), heading = review.find(value => value.tagName === "h3")!,
        explanation = review.find(value => value.tagName === "p")!, buttons = review.filter(value => value.tagName === "button");
    assert.equal(documentValue.activeElement, heading);
    assert.match(explanation.textContent, /only if it has not begun publishing/u);
    assert.deepEqual(buttons.map(value => value.textContent), ["Request cancellation", "Keep running"]);
    assert.deepEqual(intents, []);
    buttons[0]!.click(); buttons[0]!.click();
    assert.equal(intents.length, 1);
    assert.equal((intents[0] as { action: string }).action, "cancel");
    assert.equal((intents[0] as { generation: number }).generation, 1);
    assert.equal(hosts["status"]!.textContent, "Cancellation requested.");
    candidateDestroyActivityDrawerUi(ui);
});

test("destroy removes listeners and rejects later updates", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null), { hosts } = fixture(), windowValue =
        candidateReadActivityDrawer(drawer, query()), ui = candidateMountActivityDrawerUi(hostInput(hosts) as never,
            view(windowValue) as never, () => {}), buttons = [...hosts["tablist"]!.children];
    candidateDestroyActivityDrawerUi(ui); candidateDestroyActivityDrawerUi(ui);
    for (const button of buttons) assert.equal(button.listeners.get("click")?.length ?? 0, 0);
    assert.throws(() => candidateUpdateActivityDrawerUi(ui, view(windowValue) as never), /closed or foreign/u);
});
