import assert from "node:assert/strict";
import test from "node:test";
import { destroyGenericSchemaEditorUi, initializeGenericSchemaEditorUi, readGenericSchemaEditorDefinition } from "../src/app/generic-schema-editor-ui.ts";
import { decodeGenericSchemaDefinition, encodeGenericSchemaDefinition } from "../src/game-data/generic-schema-persistence.ts";
class Element extends EventTarget {
    value = "";
    textContent = "";
    type = "";
    children: Element[] = [];
    replaceChildren(...items: Element[]): void { this.children = items; }
}
const definition = Object.freeze({ id: "player.profile", version: 1, migrations: Object.freeze([]), root: Object.freeze({
        kind: "string" as const, maximumLength: 64, defaultValue: "Player", docs: "Display name"
    }) });
test("AX-GSP-001/002 and AX-GSE-001–004 roundtrip and retain valid schema", () => {
    const prior = globalThis.document;
    Object.defineProperty(globalThis, "document", { value: { createElement: () => new Element() }, configurable: true });
    try {
        assert.deepEqual(decodeGenericSchemaDefinition(encodeGenericSchemaDefinition(definition)), definition);
        const root = new Element();
        let publications = 0;
        const ui = initializeGenericSchemaEditorUi(root as unknown as HTMLElement, definition, () => { publications += 1; });
        root.children[0]!.value = "bad";
        root.children[1]!.dispatchEvent(new Event("click"));
        assert.equal(publications, 0);
        assert.equal(readGenericSchemaEditorDefinition(ui).id, "player.profile");
        root.children[0]!.value = new TextDecoder().decode(encodeGenericSchemaDefinition(definition));
        root.children[1]!.dispatchEvent(new Event("click"));
        assert.equal(publications, 1);
        destroyGenericSchemaEditorUi(ui);
        assert.equal(ui.closed, true);
    }
    finally {
        Object.defineProperty(globalThis, "document", { value: prior, configurable: true });
    }
});
