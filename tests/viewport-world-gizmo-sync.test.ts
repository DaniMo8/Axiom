import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("AX-APP-373/447 route transform commits through one public World command", async () => {
    const gizmo = await readFile("src/app/viewport-transform-gizmo.ts", "utf8"), main = await readFile("src/app/main.ts", "utf8");
    assert.match(gizmo, /export function requestViewportTransformCommit/u);
    assert.match(gizmo, /return state\.publisher\(request\)/u);
    assert.match(gizmo, /cancelEditorShellTransformPreview\(shell\)/u);
    assert.match(main, /commitWorldSelectionComponentFields\(worldSceneSession/u);
    assert.match(main, /commitWorldSelectionTransformAxisDelta\(worldSceneSession/u);
    assert.match(main, /setViewportTransformCommitPublisher\(viewportGizmo, null\)/u);
});
