import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-196 projectless Asset Viewer owns unique accessible ports", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["asset-viewer", "asset-viewer-canvas", "asset-viewer-file", "asset-viewer-animation", "asset-viewer-play",
        "asset-viewer-close", "asset-viewer-status"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
    assert.match(html, /id="asset-viewer-status"[^>]*role="status"/u);
});
test("AX-APP-196-199 stay isolated from project and main renderer owners", async () => {
    const source = await readFile("src/app/asset-viewer-ui.ts", "utf8");
    assert.equal(/project-workspace|ProjectWorkspace|#engine-canvas/u.test(source), false);
    assert.match(source, /loadGlbFile/u);
    assert.match(source, /destroySceneEngine/u);
    assert.match(source, /decodedImages/u);
    assert.match(source, /removeEventListener/u);
});
