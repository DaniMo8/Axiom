import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("AX-APP-360/361 persist only scene-keyed editor selection", async () => {
    const [ui, main] = await Promise.all([
        readFile("src/app/world-scene-authority-ui.ts", "utf8"), readFile("src/app/main.ts", "utf8"),
    ]);
    assert.match(ui, /axiom\.world\.selection\.v1/u);
    assert.match(ui, /value\["sceneId"\] !== scene\.sceneId/u);
    assert.match(ui, /ids\.length > 512/u);
    assert.match(ui, /valid\.has\(id\).*seen\.has\(id\)/su);
    assert.match(main, /restoreWorldSceneAuthoritySelection\(worldSceneAuthorityUi, globalThis\.localStorage\)/u);
    assert.match(main, /saveWorldSceneAuthoritySelection\(worldSceneAuthorityUi, globalThis\.localStorage\)/u);
});
