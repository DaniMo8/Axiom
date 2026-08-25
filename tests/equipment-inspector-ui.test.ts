import assert from "node:assert/strict";
import test from "node:test";
import { destroyEquipmentInspectorUi, initializeEquipmentInspectorUi } from "../src/app/equipment-inspector-ui.ts";
import { createEquipmentLoadout, readEquipmentLoadoutSnapshot } from "../src/game-data/equipment-loadout.ts";
class Element extends EventTarget {
    value = "";
    textContent = "";
    children: Element[] = [];
    append(...items: Element[]): void { this.children.push(...items); }
    replaceChildren(...items: Element[]): void { this.children = items; }
}
test("AX-EQU-001–003 bind allowed positive inventory items to equipment slots", () => {
    const priorDocument = globalThis.document, priorOption = globalThis.Option;
    Object.defineProperty(globalThis, "document", { value: { createElement: () => new Element() }, configurable: true });
    class TestOption extends Element {
        constructor(text: string, value: string) { super(); this.textContent = text; this.value = value; }
    }
    Object.defineProperty(globalThis, "Option", { value: TestOption, configurable: true });
    try {
        const item = "a0000000000000000000000000000001", definitions = Object.freeze([Object.freeze({ id: "hand.left",
                accepts: Object.freeze([item]), conflicts: Object.freeze([]) })]), loadout = createEquipmentLoadout(definitions), root = new Element();
        const ui = initializeEquipmentInspectorUi(root as unknown as HTMLElement, loadout, definitions, () => Object.freeze({ [item]: 1 }));
        const select = root.children[0]!.children[0]!;
        select.value = item;
        select.dispatchEvent(new Event("change"));
        assert.equal(readEquipmentLoadoutSnapshot(loadout).slots["hand.left"], item);
        destroyEquipmentInspectorUi(ui);
        assert.equal(ui.closed, true);
    }
    finally {
        Object.defineProperty(globalThis, "document", { value: priorDocument, configurable: true });
        Object.defineProperty(globalThis, "Option", { value: priorOption, configurable: true });
    }
});
