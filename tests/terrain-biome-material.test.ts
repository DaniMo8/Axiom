import test from "node:test";
import assert from "node:assert/strict";
import { compileProceduralBiomeGraph, destroyProceduralBiomeGraph } from "../src/terrain/procedural-biome-graph.ts";
import { applyTerrainChunkBiomeMaterial, createTerrainChunkScene, destroyTerrainChunkScene } from "../src/terrain/terrain-scene.ts";
import { allocateTerrainChunk, createTerrainWorld, destroyTerrainWorld } from "../src/terrain/terrain-world.ts";
test("AX-TER-036 bakes authored biome pixels into an owned terrain 3D product", () => {
    const world = createTerrainWorld(Object.freeze({ seed: 3, resolution: 17, spacing: 1,
        chunkCapacity: 1, editCapacity: 8 })), handle = allocateTerrainChunk(world, 0, 0), scene = createTerrainChunkScene(world,
        handle), graph = compileProceduralBiomeGraph(Object.freeze({ seed: 2, layers: Object.freeze([Object.freeze({ id: "red",
                minHeightMillimetres: -10000000, maxHeightMillimetres: 10000000, fadeMillimetres: 0,
                maxSlopePermille: 16000, tint: Object.freeze([255, 0, 0] as const) })]) }));
    const pixels = scene.scene!.decodedImages[0]!.rgbaPixels!, before = pixels.slice();
    assert.equal(applyTerrainChunkBiomeMaterial(scene, world, handle, graph), 64 * 64 * 4);
    assert.notDeepEqual(pixels, before);
    assert.equal(pixels[3], 255);
    destroyProceduralBiomeGraph(graph);
    destroyTerrainChunkScene(scene);
    destroyTerrainWorld(world);
});
