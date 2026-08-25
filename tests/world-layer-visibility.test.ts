import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("AX-WLD-044 exposes atomic layer visibility through the Outliner", async () => {
    const [session, ui, html] = await Promise.all([readFile("src/world/world-scene-session.ts", "utf8"),
        readFile("src/app/world-scene-authority-ui.ts", "utf8"), readFile("index.html", "utf8")]);
    assert.match(session, /export function commitWorldLayerVisibility/u);
    assert.match(session, /if \(entity\.locked\).*Locked world layer entity/su);
    assert.match(session, /if \(matched === 0\).*World layer has no entities/su);
    assert.match(ui, /commitWorldLayerVisibility\(state\.session!, scene\.revision, state\.layerFilter!\.value/u);
    assert.match(html, /data-layer-visible="true"[\s\S]*data-layer-visible="false"/u);
});
