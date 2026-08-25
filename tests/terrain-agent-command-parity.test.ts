import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("terrain brush and graph commands expose product-correlated receipts", async () => {
    const [source, specification] = await Promise.all([
        readFile("src/app/terrain-brush-ui.ts", "utf8"),
        readFile("Documentation/TERRAIN_AGENT_COMMAND_SPECIFICATIONS.md", "utf8")
    ]);
    assert.match(source, /export async function applyTerrainBrushCommand/u);
    assert.match(source, /generation: receipt\.generation/u);
    assert.match(source, /dirtyChunks: receipt\.dirtyChunks/u);
    assert.match(source, /sampleCount:/u);
    assert.match(source, /await state\.publisher/u);
    assert.match(source, /applyTerrainBrushCommand\(facade, command\)/u);
    assert.match(source, /export async function publishTerrainGraphCommand/u);
    assert.match(source, /terrainNodeCount: terrainCopy\.nodes\.length/u);
    assert.match(source, /biomeLayerCount: biomeCopy\.layers\.length/u);
    assert.match(source, /await state\.graphPublisher/u);
    assert.match(source, /publishTerrainGraphCommand\(facade, terrain, biome\)/u);
    assert.match(specification, /never needs to\s+set form fields or click a button/u);
});
