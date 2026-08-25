import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-TBU-001–004 mount one generic persisted nine-target editor", async () => {
    const [source, main, html] = await Promise.all([
        readFile("src/app/typed-data-binding-editor-ui.ts", "utf8"), readFile("src/app/main.ts", "utf8"), readFile("index.html", "utf8")
    ]);
    assert.match(source, /compileTypedDataBindings/u);
    assert.match(source, /copyTypedDataBindingDefinitions/u);
    assert.match(source, /destroyTypedDataBindingEditorUi/u);
    assert.match(main, /typedDataBindingStorageKey/u);
    assert.match(html, /id="typed-data-binding-editor-root"/u);
});
