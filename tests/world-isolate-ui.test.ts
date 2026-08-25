import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("World Isolate is an editor-only hierarchy projection", async () => {
    const [query, ui, html] = await Promise.all([readFile("src/world/world-authoring-query.ts", "utf8"),
        readFile("src/app/world-scene-authority-ui.ts", "utf8"), readFile("index.html", "utf8")]);
    assert.match(query, /isolatedEntityIds\?: readonly string\[\]/u);
    assert.match(ui, /isolatedEntityIds: state\.isolated \? state\.selection/u);
    assert.match(ui, /state\.isolated = command === "isolate"/u);
    assert.match(html, /data-world-entity-command="isolate"[\s\S]*data-world-entity-command="clear-isolate"/u);
});
