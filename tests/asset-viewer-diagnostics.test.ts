import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-196 bounds and clears model diagnostics", async () => {
    const html = await readFile("index.html", "utf8"), source = await readFile("src/app/asset-viewer-ui.ts", "utf8");
    assert.equal((html.match(/id="asset-viewer-diagnostics"/gu) ?? []).length, 1);
    assert.match(source, /hierarchy\.slice\(0, 128\)/u);
    assert.match(source, /Bounds max radius/u);
    assert.match(source, /No model loaded\./u);
    assert.equal(/innerHTML/u.test(source), false);
});
test("AX-APP-337 exposes owned material and animation warnings", async () => {
    const source = await readFile("src/app/asset-viewer-ui.ts", "utf8");
    assert.match(source, /export function copyAssetViewerDiagnostics/u);
    assert.match(source, /zero duration/u);
    assert.match(source, /alpha blending/u);
    assert.match(source, /warnings: Object\.freeze/u);
});
test("Asset Viewer exposes keyboard-native timeline and material slots", async () => {
    const html = await readFile("index.html", "utf8"), source = await readFile("src/app/asset-viewer-ui.ts", "utf8");
    for (const id of ["asset-viewer-timeline", "asset-viewer-material",
        "asset-viewer-material-status"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
    assert.match(source, /seekSceneAnimation/u);
    assert.match(source, /metallicFactor/u);
});
