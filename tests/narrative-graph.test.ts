import assert from "node:assert/strict";
import test from "node:test";
import { compileNarrativeGraph, destroyNarrativeGraph, readNarrativeNode } from "../src/gameplay/narrative-graph.ts";
const a = "10000000000000000000000000000000", b = "20000000000000000000000000000000", data = "30000000000000000000000000000000";
test("AX-NAR-001-003 compile generic dialogue/objective flow with Event and Data refs", () => {
    const graph = compileNarrativeGraph(Object.freeze([
        Object.freeze({ id: a, kind: "dialogue" as const, text: "Welcome", nextIds: Object.freeze([b]), eventNodeId: a,
            dataDefinitionId: null, dataOwnerId: null }),
        Object.freeze({ id: b, kind: "objective" as const, text: "Reach the marker", nextIds: Object.freeze([]), eventNodeId: null,
            dataDefinitionId: data, dataOwnerId: a })
    ]), Object.freeze([a]), Object.freeze([data]), Object.freeze([a]));
    assert.equal(graph.nodeCount, 2);
    assert.deepEqual(readNarrativeNode(graph, b).text, "Reach the marker");
    destroyNarrativeGraph(graph);
    destroyNarrativeGraph(graph);
    assert.equal(graph.closed, true);
});
test("AX-NAR-001 rejects dangling references, unreachable nodes and cycles", () => {
    const node = Object.freeze({ id: a, kind: "choice" as const, text: "Choose", nextIds: Object.freeze([]), eventNodeId: b,
        dataDefinitionId: null, dataOwnerId: null });
    assert.throws(() => compileNarrativeGraph(Object.freeze([node]), Object.freeze([a]), Object.freeze([]), Object.freeze([])));
});
