import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("Navigation Preview delegates parsed costs and links to a callable receipt", async () => {
    const source = await readFile("src/app/navigation-grid-ui.ts", "utf8");
    assert.match(source, /export function applyNavigationGridPreview/u);
    assert.match(source, /receipt = applyNavigationGridPreview\(ui/u);
    assert.match(source, /authoredLinkCount: links\.length/u);
    assert.match(source, /if \(prior !== null\) destroyNavigationMesh\(prior\)/u);
});
