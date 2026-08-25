import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-208 exposes visible brush, paint, undo and preview ports", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["terrain-brush-preview", "terrain-brush-mode", "terrain-brush-biome", "terrain-brush-x", "terrain-brush-z",
        "terrain-brush-radius", "terrain-brush-strength", "terrain-brush-seed", "terrain-brush-period", "terrain-brush-amplitude",
        "terrain-brush-graph-document", "terrain-brush-biome-document", "terrain-brush-preview-graph",
        "terrain-brush-apply-document", "terrain-brush-bake", "terrain-brush-apply", "terrain-brush-undo", "terrain-brush-status"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
});
test("AX-APP-208/209 use approved brush/session owners and teardown", async () => {
    const source = await readFile("src/app/terrain-brush-ui.ts", "utf8");
    assert.match(source, /composeTerrainBrushEdits/u);
    assert.match(source, /commitTerrainAuthoringStroke/u);
    assert.match(source, /undoTerrainAuthoringStroke/u);
    assert.match(source, /compileProceduralTerrainGraph/u);
    assert.match(source, /writeProceduralBiomePixel/u);
    assert.match(source, /Graph documents applied and saved/u);
    assert.match(source, /Procedural preview updated; terrain unchanged/u);
    assert.match(source, /removeEventListener/u);
});
test("AX-APP-210/211 hand committed height strokes to existing terrain renderer", async () => {
    const ui = await readFile("src/app/terrain-brush-ui.ts", "utf8");
    const integration = await readFile("src/app/outdoor-terrain-integration.ts", "utf8");
    assert.match(ui, /setTerrainBrushPublisher/u);
    assert.match(integration, /applyOutdoorTerrainStroke/u);
    assert.match(integration, /createTerrainChunkCollision/u);
});
