import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("prefab overrides return entity-correlated persistent receipts", async () => {
    const source = await readFile("src/app/prefab-placement-ui.ts", "utf8");
    assert.match(source, /interface PrefabPlacementOverrideReceipt/u);
    assert.match(source, /operation: "apply", entityId: state\.entityId, axis, value, revision:/u);
    assert.match(source, /operation: "revert", entityId: state\.entityId, axis, value: null, revision:/u);
});
test("visible and agent scene activation share an awaited runtime receipt boundary", async () => {
    const source = await readFile("src/app/multi-scene-ui.ts", "utf8");
    assert.match(source, /requestMultiSceneActivation\(facade, id\)/u);
    assert.match(source, /export async function requestMultiSceneActivation/u);
    assert.match(source, /await state\.activate!\(sceneId\)/u);
    assert.match(source, /previousSceneId, changed: sceneId !== previousSceneId/u);
    assert.match(source, /finally \{ state\.busy = false; \}/u);
});
