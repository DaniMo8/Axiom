import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-202 scene-map ports and all generic operations are visible", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["scene-map-list", "scene-map-name", "scene-map-actions", "scene-map-status"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
    for (const command of ["create", "rename", "duplicate", "up", "down", "start", "delete"])
        assert.match(html, new RegExp(`data-scene-command="${command}"`, "u"));
});
test("AX-APP-202-204 use only journaled workspace edits and exact teardown", async () => {
    const source = await readFile("src/app/multi-scene-ui.ts", "utf8");
    assert.match(source, /commitWorkspaceMultiSceneEdit/u);
    assert.match(source, /removeEventListener/u);
    assert.equal(/innerHTML|\b(?:demo|fps|rts|rpg|bowling)\b/iu.test(source), false);
    assert.match(source, /Review delete:[\s\S]*authored resource\(s\) reference this Scene[\s\S]*Choose Delete again to confirm/u);
    assert.match(source, /pendingDelete[\s\S]*project\.revision/u);
});
