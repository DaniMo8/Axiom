import assert from "node:assert/strict";
import test from "node:test";
import { destroyDataRuntimeWatchUi, initializeDataRuntimeWatchUi, refreshDataRuntimeWatchUi, } from "../src/app/data-runtime-watch-ui.ts";
import { appendRuntimeWatch, createRuntimeWatch, } from "../src/game-data/data-presentation.ts";
class Element extends EventTarget {
    value = "";
    textContent = "";
    placeholder = "";
    type = "";
    disabled = false;
    download = "";
    href = "";
    hidden = false;
    dataset: Record<string, string> = {};
    children: Element[] = [];
    append(...items: Element[]): void { this.children.push(...items); }
    replaceChildren(...items: Element[]): void { this.children = items; }
    click(): void { this.dispatchEvent(new Event("click")); }
}
test("Data Runtime Watch UI renders bindings and history through inspection-only controls", () => {
    const priorDocument = globalThis.document;
    Object.defineProperty(globalThis, "document", {
        value: { createElement: () => new Element() }, configurable: true,
    });
    try {
        const root = new Element();
        const watch = createRuntimeWatch(2);
        appendRuntimeWatch(watch, Object.freeze({
            tick: 1,
            source: "player.stats",
            key: "health.current",
            oldValue: 10,
            newValue: 9,
        }));
        const bindings = Object.freeze([Object.freeze({
                id: "health.current",
                kind: "progress" as const,
                prefix: "HP ",
                suffix: "",
                decimals: 0,
                minimum: 0,
                maximum: 10,
            })]);
        let health = 9;
        const ui = initializeDataRuntimeWatchUi(root as unknown as HTMLElement, bindings, () => Object.freeze({ "health.current": health }), watch);
        assert.equal(root.children.length, 7);
        assert.deepEqual(root.children.map(child => child.constructor.name), Array(7).fill("Element"));
        assert.equal(root.children[4]!.textContent, "Inspection only · authored Data cannot be changed here.");
        assert.equal(root.children[5]!.children[0]!.children[1]!.textContent, "HP 9");
        assert.equal(root.children[6]!.children.length, 1);
        root.children[2]!.click();
        assert.match(root.children[4]!.textContent, /Captured 1 filtered/u);
        assert.equal(root.children[3]!.disabled, false);
        health = 5;
        refreshDataRuntimeWatchUi(ui);
        assert.equal(root.children[5]!.children[0]!.children[1]!.textContent, "HP 5");
        root.children[0]!.value = "npc.stats";
        root.children[0]!.dispatchEvent(new Event("input"));
        assert.equal(root.children[6]!.children.length, 0);
        root.children[2]!.click();
        assert.match(root.children[4]!.textContent, /Captured 0 filtered/u);
        destroyDataRuntimeWatchUi(ui);
        assert.equal(ui.closed, true);
        assert.throws(() => refreshDataRuntimeWatchUi(ui));
    }
    finally {
        Object.defineProperty(globalThis, "document", {
            value: priorDocument, configurable: true,
        });
    }
});
