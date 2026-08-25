import assert from "node:assert/strict";
import test from "node:test";
import { commitFrontendHubProjectRoute, destroyFrontendHub, initializeFrontendHub, setFrontendHubReady } from "../src/app/frontend-hub.ts";
class FakeClassList {
    readonly values = new Set<string>();
    add(value: string): void { this.values.add(value); }
    remove(value: string): void { this.values.delete(value); }
}
class FakeElement extends EventTarget {
    isConnected = true;
    files: readonly unknown[] | null = null;
    textContent = "";
    readonly attributes = new Set<string>();
    clicks = 0;
    className = "";
    type = "";
    disabled = false;
    readonly dataset: Record<string, string> = {};
    readonly children: FakeElement[] = [];
    click(): void { this.clicks += 1; this.dispatchEvent(new Event("click")); }
    setAttribute(name: string, _value = ""): void { this.attributes.add(name); }
    removeAttribute(name: string): void { this.attributes.delete(name); }
    append(...values: FakeElement[]): void { this.children.push(...values); }
    remove(): void { this.isConnected = false; }
}
class FakeDocument {
    readonly documentElement = { classList: new FakeClassList() };
    readonly elements = new Map<string, FakeElement>();
    querySelector<T>(selector: string): T | null { return (this.elements.get(selector) ?? null) as T | null; }
    createElement(): FakeElement { return new FakeElement(); }
}
function hubFixture(): {
    readonly document: FakeDocument;
    readonly get: (selector: string) => FakeElement;
} {
    const documentValue = new FakeDocument();
    for (const selector of ["#axiom-hub", "#creator-workbench", "#axiom-hub-status", "#axiom-hub-canvas", "#hub-new-project", "#hub-open-project",
        "#hub-asset-viewer", "#new-project", "#open-project", "#project-open-input", "#asset-import"])
        documentValue.elements.set(selector, new FakeElement());
    return Object.freeze({ document: documentValue, get: (selector: string) => documentValue.elements.get(selector)! });
}
test("AX-APP-142 forwards Hub actions and dismisses only on committed route intent", async () => {
    const previous = globalThis.matchMedia;
    Object.defineProperty(globalThis, "matchMedia", { configurable: true, value: () => ({ matches: true }) });
    try {
        const first = hubFixture(), owner = initializeFrontendHub(first.document as unknown as Document, "missing-title.glb");
        assert.equal(owner.ready, false); assert.equal(first.get("#creator-workbench").attributes.has("inert"), true);
        setFrontendHubReady(owner);
        assert.equal(owner.visible, true);
        first.get("#hub-open-project").click();
        assert.equal(first.get("#open-project").clicks, 1);
        assert.equal(owner.visible, true);
        commitFrontendHubProjectRoute(owner);
        assert.equal(owner.visible, false);
        destroyFrontendHub(owner);
        const second = hubFixture(), viewer = initializeFrontendHub(second.document as unknown as Document, "missing-title.glb");
        setFrontendHubReady(viewer);
        second.get("#hub-asset-viewer").click();
        assert.equal(second.get("#asset-import").clicks, 1);
        assert.equal(viewer.visible, false);
        destroyFrontendHub(viewer);
        const third = hubFixture(), created = initializeFrontendHub(third.document as unknown as Document, "missing-title.glb");
        setFrontendHubReady(created);
        third.get("#hub-new-project").click();
        assert.equal(third.get("#new-project").clicks, 1);
        assert.equal(created.visible, true);
        commitFrontendHubProjectRoute(created);
        assert.equal(created.visible, false);
        assert.equal(third.get("#axiom-hub").attributes.has("hidden"), true);
        assert.equal(third.get("#axiom-hub").attributes.has("inert"), true);
        assert.equal(third.get("#creator-workbench").attributes.has("inert"), false);
        destroyFrontendHub(created);
        await new Promise(resolve => setTimeout(resolve, 0));
    }
    finally {
        Object.defineProperty(globalThis, "matchMedia", { configurable: true, value: previous });
    }
});
test("successful reviewed Hub New awaits its project receipt before committing the workbench route", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile("src/app/main.ts", "utf8");
    assert.match(source, /project-create-dialog/u);
    assert.match(source, /const createFrontendHubProject/u);
    assert.match(source, /requestProjectUiNew\(projectUi, requested\)\.then\(receipt =>/u);
    assert.match(source, /receipt\?\.kind === "new" && receipt\.outcome === "complete"/u);
    assert.match(source, /commitFrontendHubProjectRoute\(frontendHub\)/u);
    assert.match(source, /removeEventListener\("click", completeFrontendHubNewRoute, \{ capture: true \}\)/u);
});
test("AX-APP-143 is idempotent, removes listeners, and rejects foreign owners", () => {
    const previous = globalThis.matchMedia;
    Object.defineProperty(globalThis, "matchMedia", { configurable: true, value: () => ({ matches: true }) });
    try {
        const fixture = hubFixture(), owner = initializeFrontendHub(fixture.document as unknown as Document, "missing-title.glb");
        destroyFrontendHub(owner);
        destroyFrontendHub(owner);
        fixture.get("#hub-open-project").click();
        assert.equal(fixture.get("#open-project").clicks, 0);
        assert.throws(() => destroyFrontendHub(Object.freeze({ closed: false, visible: true, ready: false })), TypeError);
    }
    finally {
        Object.defineProperty(globalThis, "matchMedia", { configurable: true, value: previous });
    }
});
test("Stage 1 markup exposes immediate actions without loading a demo model", async () => {
    const { readFile } = await import("node:fs/promises");
    const [html, manifest] = await Promise.all([readFile("index.html", "utf8"), readFile("assets.manifest.json", "utf8")]);
    for (const id of ["axiom-hub", "hub-new-project", "hub-open-project", "hub-asset-viewer", "axiom-hub-canvas"])
        assert.match(html, new RegExp(`id="${id}"`, "u"));
    assert.equal(html.includes("hub-demo-list"), false);
    assert.equal(html.includes("Playable demos"), false);
    assert.equal(Object.hasOwn(JSON.parse(manifest).assets, "assets/AxiomTitle.glb"), false);
});
