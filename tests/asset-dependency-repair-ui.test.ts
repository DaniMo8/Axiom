import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("AX-APP-350 exposes candidate-first Asset dependency repair", async () => {
    const [source, html] = await Promise.all([
        readFile("src/app/asset-library-ui.ts", "utf8"),
        readFile("index.html", "utf8"),
    ]);
    for (const id of ["asset-dependency-old", "asset-dependency-new", "asset-dependency-repair"])
        assert.match(html, new RegExp(`id="${id}"`, "u"));
    assert.match(source, /repairImportedAssetDependency\(state\.manager, generation, selected,/u);
    assert.match(source, /state\.deletionPreview = null/u);
    assert.match(source, /if \(state\.closed \|\| operation !== state\.operation\)/u);
});
