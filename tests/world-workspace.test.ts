import assert from "node:assert/strict";
import test from "node:test";
import { destroyWorldWorkspace, initializeWorldWorkspace, selectWorldWorkspaceDocument } from "../src/app/world-workspace.ts";
class FakeElement extends EventTarget {
    isConnected = true;
    dataset: Record<string, string> = {};
    textContent = "";
    tabIndex = 0;
    focused = 0;
    readonly attributes = new Map<string, string>();
    setAttribute(name: string, value: string): void { this.attributes.set(name, value); }
    getAttribute(name: string): string | null { return this.attributes.get(name) ?? null; }
    focus(): void { this.focused += 1; }
}
class FakeDocument {
    readonly root = new FakeElement();
    readonly status = new FakeElement();
    readonly buttons = ["scene", "settings", "terrain", "generators"].map(value => {
        const button = new FakeElement();
        button.dataset["worldDocumentTarget"] = value;
        button.setAttribute("role", "tab");
        return button;
    });
    querySelector<T>(selector: string): T | null {
        return (selector === "#axiom-app" ? this.root : selector === "#world-document-status" ? this.status : null) as T | null;
    }
    querySelectorAll<T>(): T[] { return this.buttons as T[]; }
}
test("AX-APP-152/153 publish one World document while retaining stable ports", () => {
    const documentValue = new FakeDocument(), root = documentValue.root, workspace = initializeWorldWorkspace(documentValue as unknown as Document);
    assert.equal(workspace.document, "scene");
    selectWorldWorkspaceDocument(workspace, "terrain", true);
    assert.equal(workspace.document, "terrain");
    assert.equal(documentValue.root, root);
    assert.equal(root.dataset["worldDocument"], "terrain");
    assert.equal(documentValue.buttons[2]!.focused, 1);
    assert.deepEqual(documentValue.buttons.map(button => button.attributes.get("aria-selected")), ["false", "false", "true", "false"]);
    assert.throws(() => selectWorldWorkspaceDocument(workspace, "bad" as "scene"), RangeError);
    assert.equal(workspace.document, "terrain");
});
test("AX-APP-152 keyboard routing and AX-APP-154 teardown are exact", () => {
    const documentValue = new FakeDocument(), workspace = initializeWorldWorkspace(documentValue as unknown as Document);
    const key = new Event("keydown", { cancelable: true });
    Object.defineProperty(key, "key", { value: "End" });
    documentValue.buttons[0]!.dispatchEvent(key);
    assert.equal(workspace.document, "generators");
    destroyWorldWorkspace(workspace);
    destroyWorldWorkspace(workspace);
    documentValue.buttons[1]!.dispatchEvent(new Event("click"));
    assert.equal(workspace.document, "generators");
    assert.throws(() => selectWorldWorkspaceDocument(workspace, "scene"), TypeError);
});
test("World markup has one canonical tab and panel port per document", async () => {
    const { readFile } = await import("node:fs/promises"), html = await readFile("index.html", "utf8");
    for (const documentId of ["scene", "settings", "terrain", "generators"])
        assert.equal((html.match(new RegExp(`data-world-document-target="${documentId}"`, "gu")) ?? []).length, 1);
    for (const governedId of ["hierarchy-filter", "scene-hierarchy", "world-document-status"])
        assert.equal((html.match(new RegExp(`id="${governedId}"`, "gu")) ?? []).length, 1);
});
