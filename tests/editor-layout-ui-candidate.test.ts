import assert from "node:assert/strict";
import test from "node:test";
import { candidateCreateDefaultEditorLayout, candidateMigrateEditorLayout, candidatePreviewEditorLayoutChange,
    candidateProjectEditorLayout } from "../experiments/editor-layout-migration-candidate.ts";
import { candidateDestroyEditorLayoutUi, candidateFocusEditorLayoutMigration, candidateMountEditorLayoutUi,
    candidateShowEditorLayoutReview, candidateUpdateEditorLayoutUi }
    from "../experiments/editor-layout-ui-candidate.ts";

class FakeStyle {
    readonly values = new Map<string, string>();
    setProperty(name: string, value: string): void { this.values.set(name, value); }
}
class FakeElement {
    readonly ownerDocument: FakeDocument;
    readonly tagName: string;
    readonly dataset: Record<string, string> = {};
    readonly attributes = new Map<string, string>();
    readonly children: FakeElement[] = [];
    readonly listeners = new Map<string, EventListener[]>();
    readonly style = new FakeStyle();
    isConnected = true;
    hidden = false;
    disabled = false;
    id = "";
    tabIndex = 0;
    textContent = "";
    type = "";
    constructor(tagName: string, documentValue: FakeDocument) {
        this.tagName = tagName;
        this.ownerDocument = documentValue;
    }
    setAttribute(name: string, value: string): void { this.attributes.set(name, value); }
    append(...values: FakeElement[]): void { this.children.push(...values); }
    replaceChildren(...values: FakeElement[]): void { this.children.length = 0; this.children.push(...values); }
    addEventListener(type: string, listener: EventListener): void {
        const listeners = this.listeners.get(type) ?? [];
        listeners.push(listener);
        this.listeners.set(type, listeners);
    }
    removeEventListener(type: string, listener: EventListener): void {
        const listeners = this.listeners.get(type) ?? [], index = listeners.indexOf(listener);
        if (index >= 0) listeners.splice(index, 1);
    }
    focus(): void { this.ownerDocument.activeElement = this; }
    click(): void {
        if (!this.disabled) for (const listener of this.listeners.get("click") ?? []) listener(new Event("click"));
    }
}
class FakeDocument {
    activeElement: FakeElement | null = null;
    createElement(name: string): FakeElement { return new FakeElement(name, this); }
}
class MemoryStorage {
    readonly values = new Map<string, string>();
    getItem(key: string): string | null { return this.values.get(key) ?? null; }
    setItem(key: string, value: string): void { this.values.set(key, value); }
}
const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" });
function fixture(): { readonly documentValue: FakeDocument; readonly hosts: Record<string, FakeElement> } {
    const documentValue = new FakeDocument(), hosts: Record<string, FakeElement> = {};
    for (const key of ["root", "rail", "browser", "workspace", "inspector", "drawer", "migration", "review", "status"])
        hosts[key] = new FakeElement(key === "status" ? "output" : "section", documentValue);
    return { documentValue, hosts };
}
function hostInput(hosts: Record<string, FakeElement>) {
    return frozen({ root: hosts["root"]!, rail: hosts["rail"]!, browser: hosts["browser"]!,
        workspace: hosts["workspace"]!, inspector: hosts["inspector"]!, drawer: hosts["drawer"]!,
        migration: hosts["migration"]!, review: hosts["review"]!, status: hosts["status"]! });
}
function projection(width: number, zoom = 100, direction: "ltr" | "rtl" = "ltr") {
    return candidateProjectEditorLayout(candidateCreateDefaultEditorLayout(projectId), frozen({
        viewportCssWidth: width, zoomPercent: zoom, textScalePercent: 100, direction
    }));
}
function descendants(root: FakeElement): FakeElement[] {
    return root.children.flatMap(child => [child, ...descendants(child)]);
}

test("semantic adapter applies wide regions without moving focus or replacing workspace", () => {
    const { documentValue, hosts } = fixture(), preserved = new FakeElement("canvas", documentValue);
    hosts["workspace"]!.append(preserved);
    preserved.focus();
    const ui = candidateMountEditorLayoutUi(hostInput(hosts) as never, projection(1440), null, () => {});
    assert.equal(documentValue.activeElement, preserved);
    assert.equal(hosts["root"]!.dataset["layoutMode"], "wide");
    assert.equal(hosts["browser"]!.dataset["presentation"], "pane");
    assert.equal(hosts["inspector"]!.dataset["presentation"], "pane");
    assert.equal(hosts["root"]!.style.values.get("--axiom-browser-basis"), "22.00%");
    assert.equal(hosts["rail"]!.attributes.get("aria-label"), "Authoring workspaces");
    assert.deepEqual(hosts["workspace"]!.children, [preserved]);
    candidateDestroyEditorLayoutUi(ui);
});

test("320 CSS px, 400 percent zoom and RTL update to logical drawers without focus theft", () => {
    const { documentValue, hosts } = fixture(), focused = hosts["workspace"]!;
    focused.focus();
    const ui = candidateMountEditorLayoutUi(hostInput(hosts) as never, projection(1440), null, () => {});
    candidateUpdateEditorLayoutUi(ui, projection(320, 400, "rtl"));
    assert.equal(documentValue.activeElement, focused);
    assert.equal(hosts["root"]!.dataset["layoutMode"], "single-column");
    assert.equal(hosts["root"]!.attributes.get("dir"), "rtl");
    assert.equal(hosts["browser"]!.dataset["presentation"], "drawer");
    assert.equal(hosts["inspector"]!.dataset["presentation"], "drawer");
    assert.equal(hosts["drawer"]!.dataset["presentation"], "full-width");
    assert.equal(hosts["root"]!.style.values.get("--axiom-drawer-basis"), "100.00%");
    candidateDestroyEditorLayoutUi(ui);
});

test("migration notice is focus-neutral until explicit startup focus and exposes two actions", () => {
    const storage = new MemoryStorage();
    storage.values.set("axiom.workbench.layout.v1", JSON.stringify({ version: 1, domain: "assets" }));
    const report = candidateMigrateEditorLayout(storage, projectId).report,
        { documentValue, hosts } = fixture(), focused = hosts["workspace"]!, invoked: string[] = [];
    focused.focus();
    const ui = candidateMountEditorLayoutUi(hostInput(hosts) as never, projection(1440), report,
        action => invoked.push(action));
    assert.equal(documentValue.activeElement, focused);
    const all = descendants(hosts["migration"]!), heading = all.find(value => value.tagName === "h2")!,
        buttons = all.filter(value => value.tagName === "button");
    assert.equal(heading.textContent, "Workspace updated");
    assert.equal(buttons[0]?.textContent, "Continue to asset");
    assert.equal(buttons[1]?.textContent, "Review layout changes");
    assert.equal(candidateFocusEditorLayoutMigration(ui), true);
    assert.equal(documentValue.activeElement, heading);
    buttons[0]!.click();
    buttons[1]!.click();
    assert.deepEqual(invoked, ["continue-migration", "review-migration"]);
    candidateDestroyEditorLayoutUi(ui);
});

test("review renders exact changed fields and delegates apply/cancel without committing itself", () => {
    const { hosts } = fixture(), invoked: string[] = [],
        ui = candidateMountEditorLayoutUi(hostInput(hosts) as never, projection(1440), null,
            action => invoked.push(action)),
        preview = candidatePreviewEditorLayoutChange(candidateCreateDefaultEditorLayout(projectId), frozen({
            action: "apply-preset", preset: "review", expectedGeneration: 0
        }));
    candidateShowEditorLayoutReview(ui, preview);
    const all = descendants(hosts["review"]!), items = all.filter(value => value.tagName === "li"),
        buttons = all.filter(value => value.tagName === "button");
    assert.deepEqual(items.map(value => value.textContent), preview.changedFields);
    buttons[0]!.click();
    buttons[1]!.click();
    assert.deepEqual(invoked, ["apply-layout-change", "cancel-layout-change"]);
    candidateDestroyEditorLayoutUi(ui);
    for (const button of buttons) assert.equal(button.listeners.get("click")?.length ?? 0, 0);
});

test("foreign projections/reports and disconnected or duplicate hosts fail closed", () => {
    const { hosts } = fixture(), valid = projection(1440);
    assert.throws(() => candidateMountEditorLayoutUi(hostInput(hosts) as never,
        frozen({ ...valid }), null, () => {}), /projection is foreign/u);
    const duplicate = frozen({ ...hostInput(hosts), review: hosts["migration"]! });
    assert.throws(() => candidateMountEditorLayoutUi(duplicate as never, valid, null, () => {}), /distinct/u);
    const disconnected = fixture();
    disconnected.hosts["drawer"]!.isConnected = false;
    assert.throws(() => candidateMountEditorLayoutUi(hostInput(disconnected.hosts) as never,
        valid, null, () => {}), /host element/u);
});
