import assert from "node:assert/strict";
import test from "node:test";
import { bakeProceduralTerrainPreview, compileProceduralTerrainGraph, copyProceduralTerrainGraphDefinition,
destroyProceduralTerrainGraph, evaluateProceduralTerrainGraph } from "../src/terrain/procedural-terrain-graph.ts";
const definition = Object.freeze({
    seed: 17,
    output: "limit",
    nodes: Object.freeze([
        Object.freeze({ id: "base", kind: "noise" as const, period: 32, amplitudeMillimetres: 12000 }),
        Object.freeze({ id: "detail", kind: "noise" as const, period: 4, amplitudeMillimetres: 800 }),
        Object.freeze({ id: "sum", kind: "add" as const, a: "base", b: "detail" }),
        Object.freeze({ id: "limit", kind: "clamp" as const, input: "sum", minMillimetres: -9000,
            maxMillimetres: 9000 })
    ])
});
test("AX-TER-026/027 compile deterministic acyclic terrain graphs", () => {
    const first = compileProceduralTerrainGraph(definition);
    const second = compileProceduralTerrainGraph(definition);
    for (const [x, z] of [[0, 0], [31, -17], [-1048576, 1048575]])
        assert.equal(evaluateProceduralTerrainGraph(first, x!, z!), evaluateProceduralTerrainGraph(second, x!, z!));
    assert.throws(() => compileProceduralTerrainGraph(Object.freeze({ ...definition, output: "missing" })));
    destroyProceduralTerrainGraph(first);
    destroyProceduralTerrainGraph(second);
});
test("AX-TER-028/029 bake caller-owned bounded previews and copy definitions", () => {
    const graph = compileProceduralTerrainGraph(definition);
    const output = new Int32Array(81);
    assert.equal(bakeProceduralTerrainPreview(graph, -4, -4, 9, 2, output), 81);
    assert.ok(output.every(value => value >= -9000 && value <= 9000));
    const copy = copyProceduralTerrainGraphDefinition(graph);
    assert.deepEqual(copy, definition);
    assert.notEqual(copy, definition);
    assert.throws(() => bakeProceduralTerrainPreview(graph, 0, 0, 9, 1, new Int32Array(80)));
    destroyProceduralTerrainGraph(graph);
    assert.throws(() => evaluateProceduralTerrainGraph(graph, 0, 0));
});
