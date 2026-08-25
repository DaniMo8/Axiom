import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
const source = await readFile(new URL("../src/project/summit-rush-standalone-entry.ts", import.meta.url), "utf8");
test("AX-PRJ-193 wires the offline GLB into the shared SceneEngine and Summit gameplay host", () => {
    assert.match(source, /loadGlbFile/u);
    assert.match(source, /createSceneEngine/u);
    assert.match(source, /initializeCompiledSummitRushUi/u);
    assert.match(source, /startSceneEngine/u);
    assert.match(source, /__AX_SUMMIT_GRAPHICS_READY__/u);
    assert.match(source, /width:100vw;height:100vh/u);
    assert.match(source, /windowValue\.innerWidth \* pixelRatio/u);
    assert.match(source, /summit-rush-hud output/u);
    assert.match(source, /windowValue as Window.*__AX_SUMMIT_GRAPHICS_READY__/u);
    assert.doesNotMatch(source, /fetch\(|src\/app\/main|indexeddb-project-store|https?:/u);
});
