import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("scene-map buttons delegate to one callable frozen receipt command", async () => {
    const source = await readFile("src/app/multi-scene-ui.ts", "utf8");
    assert.match(source, /export async function requestMultiSceneCommand/u);
    assert.match(source, /requestMultiSceneCommand\(facade, command/u);
    assert.match(source, /sceneIds: Object\.freeze/u);
    assert.match(source, /finally \{ state\.busy = false; \}/u);
});
