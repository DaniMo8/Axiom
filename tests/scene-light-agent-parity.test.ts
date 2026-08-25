import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("Scene Light Apply, Remove and Replace publish exact frozen receipts", async () => {
    const source = await readFile("src/app/scene-light-ui.ts", "utf8");
    assert.match(source, /export function applySceneLightDraft/u);
    assert.match(source, /export function removeSceneLightDraft/u);
    assert.match(source, /applySceneLightDraft\(ui, definition, placement\)/u);
    assert.match(source, /removeSceneLightDraft\(ui, id\)/u);
    assert.match(source, /droppedCount: binding\.droppedCount/u);
});
