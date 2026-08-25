import assert from "node:assert/strict";
import test from "node:test";
import { destroyDerivedValueEditorUi, initializeDerivedValueEditorUi, readDerivedValueEditorDefinitions } from "../src/app/derived-value-editor-ui.ts";
import { decodeDerivedValueDefinitions, encodeDerivedValueDefinitions } from "../src/game-data/derived-value-persistence.ts";
class Element extends EventTarget {
    value = "";
    textContent = "";
    type = "";
    children: Element[] = [];
    replaceChildren(...items: Element[]): void { this.children = items; }
}
const definitions = Object.freeze([Object.freeze({ id: "score.total", expression: Object.freeze({ kind: "constant" as const, value: 10 }) })]);
test("AX-DER-005/006 and AX-DEX-001–004 roundtrip and retain valid candidates", () => {
    const prior = globalThis.document;
    Object.defineProperty(globalThis, "document", { value: { createElement: () => new Element() }, configurable: true });
    try {
        assert.deepEqual(decodeDerivedValueDefinitions(encodeDerivedValueDefinitions(definitions)), definitions);
        const root = new Element();
        let publications = 0;
        const ui = initializeDerivedValueEditorUi(root as unknown as HTMLElement, definitions, () => { publications += 1; });
        root.children[0]!.value = "not json";
        root.children[1]!.dispatchEvent(new Event("click"));
        assert.equal(publications, 0);
        assert.equal(readDerivedValueEditorDefinitions(ui)[0]!.id, "score.total");
        root.children[0]!.value = new TextDecoder().decode(encodeDerivedValueDefinitions(definitions));
        root.children[1]!.dispatchEvent(new Event("click"));
        assert.equal(publications, 1);
        destroyDerivedValueEditorUi(ui);
        assert.equal(ui.closed, true);
    }
    finally {
        Object.defineProperty(globalThis, "document", { value: prior, configurable: true });
    }
});
