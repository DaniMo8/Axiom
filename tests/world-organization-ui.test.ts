import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("World organization is schema-driven and string-editable", async () => {
    const [main, ui] = await Promise.all([
        readFile("src/app/main.ts", "utf8"), readFile("src/app/world-scene-authority-ui.ts", "utf8"),
    ]);
    assert.match(main, /kind: "world\.organization"/u);
    assert.match(main, /name: "layer"[\s\S]*name: "collection"/u);
    assert.match(ui, /field\.type === "number" \|\| field\.type === "string"/u);
    assert.match(ui, /input\.maxLength = 256/u);
    assert.match(ui, /commitWorldSelectionComponentFields/u);
});
