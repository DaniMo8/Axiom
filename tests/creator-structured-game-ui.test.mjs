import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [html, css, source, main] = await Promise.all([readFile("index.html", "utf8"), readFile("styles.css", "utf8"),
    readFile("src/app/creator-structured-game-ui.ts", "utf8"), readFile("src/app/main.ts", "utf8")]);
test("AX-APP-611 replaces raw Game row entry with structured creator editors", () => {
    for (const id of ["game-input-actions", "game-objectives", "game-lose-conditions", "game-scene-transitions", "game-input-contexts"])
        assert.match(html, new RegExp(`id="${id}"`, "u"));
    assert.match(source, /textarea\.before\(host\)/u); assert.match(source, /dispatchEvent\(new Event\("input"/u);
    assert.match(css, /\.developer-source/u); assert.match(css, /\.structured-editor-row/u);
    assert.match(main, /initializeCreatorStructuredGameUi\(document\)/u);
});
test("AX-APP-612 releases the structured projections without deleting canonical Game fields", () => {
    assert.match(source, /removeEventListener/u); assert.match(source, /editor\.host\.remove\(\)/u);
    assert.match(source, /editor\.textarea\.classList\.remove\("developer-source"\)/u);
});
