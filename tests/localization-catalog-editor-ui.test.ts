import assert from "node:assert/strict";
import test from "node:test";
import { destroyLocalizationCatalogEditorUi,
initializeLocalizationCatalogEditorUi, readLocalizationCatalogEditorDefinition } from "../src/app/localization-catalog-editor-ui.ts";
import { compileLocalizationCatalog, destroyLocalizationCatalog, encodeLocalizationCatalog } from "../src/game-data/localization-catalog.ts";
class Element extends EventTarget {
    value = "";
    textContent = "";
    placeholder = "";
    children: Element[] = [];
    replaceChildren(...items: Element[]): void { this.children = items; }
}
const definition = Object.freeze({ defaultLocale: "en-AU", locales: Object.freeze(["en-AU"]), messages: Object.freeze([Object.freeze({
            key: "hud.score", placeholders: Object.freeze(["value"]), translations: Object.freeze({ "en-AU": "Score {value}" })
        })]) });
test("AX-LCE-001–004 validate, preview, retain and release catalog", () => {
    const prior = globalThis.document;
    Object.defineProperty(globalThis, "document", { value: { createElement: () => new Element() }, configurable: true });
    try {
        const root = new Element(), ui = initializeLocalizationCatalogEditorUi(root as unknown as HTMLElement, definition);
        root.children[2]!.value = "hud.score";
        root.children[3]!.value = '{"value":10}';
        root.children[5]!.dispatchEvent(new Event("click"));
        assert.equal(root.children[6]!.textContent, "Score 10");
        root.children[0]!.value = "bad";
        root.children[4]!.dispatchEvent(new Event("click"));
        assert.equal(readLocalizationCatalogEditorDefinition(ui).messages.length, 1);
        const catalog = compileLocalizationCatalog(definition);
        root.children[0]!.value = new TextDecoder().decode(encodeLocalizationCatalog(catalog));
        destroyLocalizationCatalog(catalog);
        root.children[4]!.dispatchEvent(new Event("click"));
        destroyLocalizationCatalogEditorUi(ui);
        assert.equal(ui.closed, true);
    }
    finally {
        Object.defineProperty(globalThis, "document", { value: prior, configurable: true });
    }
});
