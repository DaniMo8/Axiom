import assert from "node:assert/strict";
import test from "node:test";
import { bakeProceduralBiomePreview, compileProceduralBiomeGraph,
copyProceduralBiomeGraphDefinition, destroyProceduralBiomeGraph, writeProceduralBiomePixel } from "../src/terrain/procedural-biome-graph.ts";
const definition = Object.freeze({ seed: 23, layers: Object.freeze([
        Object.freeze({ id: "sand", minHeightMillimetres: -10000, maxHeightMillimetres: 1000,
            fadeMillimetres: 2000, maxSlopePermille: 700, tint: Object.freeze([176, 150, 91] as const) }),
        Object.freeze({ id: "grass", minHeightMillimetres: -1000, maxHeightMillimetres: 9000,
            fadeMillimetres: 2500, maxSlopePermille: 550, tint: Object.freeze([48, 112, 61] as const) }),
        Object.freeze({ id: "rock", minHeightMillimetres: 4000, maxHeightMillimetres: 10000000,
            fadeMillimetres: 3000, maxSlopePermille: 4000, tint: Object.freeze([110, 116, 121] as const) })
    ]) });
test("AX-TER-031/032 compile deterministic normalized biome pixels", () => {
    const graph = compileProceduralBiomeGraph(definition), first = new Uint8Array(4), second = new Uint8Array(4);
    assert.equal(writeProceduralBiomePixel(graph, 11, -7, 3000, 200, first, 0), 4);
    assert.equal(writeProceduralBiomePixel(graph, 11, -7, 3000, 200, second, 0), 4);
    assert.deepEqual(first, second);
    assert.equal(first[3], 255);
    assert.throws(() => compileProceduralBiomeGraph(Object.freeze({ ...definition, layers: Object.freeze([]) })));
    destroyProceduralBiomeGraph(graph);
});
test("AX-TER-033–035 bake caller-owned textures and enforce lifecycle", () => {
    const graph = compileProceduralBiomeGraph(definition), heights = new Int32Array([0, 3000, 7000, 12000]);
    const slopes = new Uint16Array([0, 200, 700, 1200]), pixels = new Uint8Array(16);
    assert.equal(bakeProceduralBiomePreview(graph, 0, 0, 2, 4, heights, slopes, pixels), 16);
    assert.ok(pixels.every(value => Number.isInteger(value)));
    assert.deepEqual(copyProceduralBiomeGraphDefinition(graph), definition);
    assert.throws(() => bakeProceduralBiomePreview(graph, 0, 0, 2, 4, heights, slopes, new Uint8Array(15)));
    destroyProceduralBiomeGraph(graph);
    assert.throws(() => copyProceduralBiomeGraphDefinition(graph));
});
