import assert from "node:assert/strict";
import test from "node:test";
import { destroyWorkbenchRouter, initializeWorkbenchRouter, selectWorkbenchDomain } from "../src/app/workbench-router.ts";
class FakeElement extends EventTarget {
    isConnected = true;
    dataset: Record<string, string> = {};
    textContent = "";
    tabIndex = 0;
    focused = 0;
    readonly attributes = new Map<string, string>();
    setAttribute(name: string, value: string): void { this.attributes.set(name, value); }
    focus(): void { this.focused += 1; }
    querySelectorAll<T>(): T[] { return []; }
}
class FakeDocument {
    readonly root = new FakeElement();
    readonly status = new FakeElement();
    readonly buttons = ["scene", "assets", "game", "data"].map(value => {
        const button = new FakeElement();
        button.dataset["workbenchDomain"] = value;
        return button;
    });
    querySelector<T>(selector: string): T | null {
        return (selector === "#axiom-app" ? this.root : selector === "#workbench-route-status" ? this.status : null) as T | null;
    }
    querySelectorAll<T>(): T[] { return this.buttons as T[]; }
}
test("AX-APP-144/145 publish exactly one domain without replacing stable owners", () => {
    const documentValue = new FakeDocument(), stableRoot = documentValue.root;
    const router = initializeWorkbenchRouter(documentValue as unknown as Document);
    assert.equal(router.domain, "world");
    assert.equal(documentValue.root.dataset["domain"], "scene");
    selectWorkbenchDomain(router, "game", true);
    assert.equal(router.domain, "game");
    assert.equal(documentValue.root, stableRoot);
    assert.equal(documentValue.root.dataset["domain"], "game");
    assert.deepEqual(documentValue.buttons.map(button => button.attributes.get("aria-selected")), ["false", "false", "true", "false"]);
    assert.equal(documentValue.buttons[2]!.focused, 1);
    assert.throws(() => selectWorkbenchDomain(router, "invalid" as "world"), RangeError);
    assert.equal(router.domain, "game");
    destroyWorkbenchRouter(router);
});
test("AX-APP-144 keyboard routing and AX-APP-146 teardown are exact", () => {
    const documentValue = new FakeDocument(), router = initializeWorkbenchRouter(documentValue as unknown as Document);
    const keyEvent = new Event("keydown", { cancelable: true });
    Object.defineProperty(keyEvent, "key", { value: "End" });
    documentValue.buttons[0]!.dispatchEvent(keyEvent);
    assert.equal(router.domain, "data");
    destroyWorkbenchRouter(router);
    destroyWorkbenchRouter(router);
    documentValue.buttons[1]!.dispatchEvent(new Event("click"));
    assert.equal(router.domain, "data");
    assert.throws(() => selectWorkbenchDomain(router, "world"), TypeError);
});
test("workbench markup has four unique semantic domain tabs", async () => {
    const { readFile } = await import("node:fs/promises"), html = await readFile("index.html", "utf8");
    for (const domain of ["scene", "assets", "game", "data"])
        assert.equal((html.match(new RegExp(`data-workbench-domain="${domain}"`, "gu")) ?? []).length, 1);
    assert.match(html, /role="tablist"/u);
    assert.match(html, /id="workbench-route-status"/u);
});
test("layout routes read legacy World but write only canonical Scene", async () => {
    const { restoreWorkbenchLayout, saveWorkbenchLayout } = await import("../src/app/workbench-router.ts");
    const documentValue = new FakeDocument(), router = initializeWorkbenchRouter(documentValue as unknown as Document), values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    values.set("axiom.workbench.layout.v1", JSON.stringify({ version: 2, domain: "world", disclosures: [] }));
    assert.equal(restoreWorkbenchLayout(router, storage as Storage), true);
    assert.equal(documentValue.root.dataset["domain"], "scene");
    saveWorkbenchLayout(router, storage as Storage);
    assert.deepEqual(JSON.parse(values.get("axiom.workbench.layout.v1")!), { version: 3, domain: "scene", disclosures: [] });
    destroyWorkbenchRouter(router);
});
