import assert from "node:assert/strict";
import test from "node:test";
import { collectAssetInvalidation,
createAssetDependencyGraph, destroyAssetDependencyGraph, writeAssetTopologicalOrder } from "../src/assets/asset-dependency-graph.ts";
test("ADB-001/002 build deterministic dependency-first chain and diamond orders", () => {
    const graph = createAssetDependencyGraph(4, new Uint32Array([0, 0, 1, 2, 4]), new Uint32Array([0, 0, 1, 2]));
    const order = writeAssetTopologicalOrder(graph, new Uint32Array(4));
    assert.deepEqual(Array.from(order), [0, 1, 2, 3]);
    assert.equal(graph.nodeCount, 4);
    assert.equal(graph.edgeCount, 4);
    destroyAssetDependencyGraph(graph);
});
test("ADB-003 emits exact deterministic reverse invalidation cones", () => {
    const graph = createAssetDependencyGraph(6, new Uint32Array([0, 0, 1, 2, 4, 5, 5]), new Uint32Array([0, 0, 1, 2, 3]));
    const out = new Uint32Array(6);
    assert.equal(collectAssetInvalidation(graph, 1, out), 3);
    assert.deepEqual(Array.from(out.subarray(0, 3)), [1, 3, 4]);
    assert.equal(collectAssetInvalidation(graph, 5, out), 1);
    assert.equal(out[0], 5);
});
test("ADB graph rejects malformed offsets, edges, duplicates, self edges, and cycles", () => {
    const invalid = [
        () => createAssetDependencyGraph(2, new Uint32Array([1, 1, 1]), new Uint32Array()),
        () => createAssetDependencyGraph(2, new Uint32Array([0, 0, 2]), new Uint32Array([0, 0])),
        () => createAssetDependencyGraph(2, new Uint32Array([0, 1, 1]), new Uint32Array([0])),
        () => createAssetDependencyGraph(2, new Uint32Array([0, 1, 2]), new Uint32Array([1, 0])),
        () => createAssetDependencyGraph(2, new Uint32Array([0, 0, 1]), new Uint32Array([2])),
    ];
    for (const operation of invalid)
        assert.throws(operation, RangeError);
});
test("ADB graph owns inputs, validates outputs, and closes exactly once", () => {
    const offsets = new Uint32Array([0, 0, 1]), dependencies = new Uint32Array([0]), graph = createAssetDependencyGraph(2, offsets, dependencies);
    offsets.fill(99);
    dependencies.fill(99);
    assert.deepEqual(Array.from(writeAssetTopologicalOrder(graph, new Uint32Array(2))), [0, 1]);
    assert.throws(() => writeAssetTopologicalOrder(graph, new Uint32Array(1)), RangeError);
    assert.throws(() => collectAssetInvalidation(graph, 2, new Uint32Array(2)), RangeError);
    destroyAssetDependencyGraph(graph);
    destroyAssetDependencyGraph(graph);
    assert.equal(graph.closed, true);
    assert.equal(graph.nodeCount, 0);
    assert.throws(() => writeAssetTopologicalOrder(graph, new Uint32Array(2)), TypeError);
    assert.throws(() => destroyAssetDependencyGraph({} as never), TypeError);
});
test("ADB-003 performs 10,000 traversals without typed-array construction", () => {
    const graph = createAssetDependencyGraph(4,
    new Uint32Array([0, 0, 1, 2, 3]), new Uint32Array([0, 1, 2])), out = new Uint32Array(4), original = globalThis.Uint32Array;
    let allocations = 0;
    Object.defineProperty(globalThis, "Uint32Array",
    { configurable: true, value: new Proxy(original, { construct(target, args) { allocations += 1; return Reflect.construct(target, args); } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            assert.equal(collectAssetInvalidation(graph, 0, out), 4);
    }
    finally {
        Object.defineProperty(globalThis, "Uint32Array", { configurable: true, value: original });
    }
    assert.equal(allocations, 0);
});
test("ADB graph iteratively handles the maximum 100,000-node dependency depth", () => {
    const count = 100000, offsets = new Uint32Array(count + 1), dependencies = new Uint32Array(count - 1);
    for (let node = 1; node < count; node += 1) {
        offsets[node + 1] = node;
        dependencies[node - 1] = node - 1;
    }
    const graph = createAssetDependencyGraph(count, offsets, dependencies), order = new Uint32Array(count), invalidated = new Uint32Array(count);
    writeAssetTopologicalOrder(graph, order);
    assert.equal(order[0], 0);
    assert.equal(order[count - 1], count - 1);
    assert.equal(collectAssetInvalidation(graph, 0, invalidated), count);
    assert.equal(invalidated[count - 1], count - 1);
    destroyAssetDependencyGraph(graph);
});
