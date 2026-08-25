import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("AX-WLD-047 and Outliner expose atomic state and general parenting", async () => {
    const [session, ui, html] = await Promise.all([readFile("src/world/world-scene-session.ts", "utf8"),
        readFile("src/app/world-scene-authority-ui.ts", "utf8"), readFile("index.html", "utf8")]);
    assert.match(session, /export function commitWorldSelectionState/u);
    assert.match(ui, /commitWorldSelectionState\(session, scene\.revision, state\.selection/u);
    assert.match(ui, /reparentWorldEntity\(session, scene\.revision, selected, parentId/u);
    for (const command of ["reparent", "hide", "show", "lock", "unlock"])
        assert.match(html, new RegExp(`data-world-entity-command="${command}"`, "u"));
});
