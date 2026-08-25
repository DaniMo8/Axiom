import assert from "node:assert/strict";
import test from "node:test";
import { createDynamicAabbTree, destroyDynamicAabbTree, insertDynamicAabbProxy, moveDynamicAabbProxy, queryDynamicAabbTree,
queryDynamicAabbTreeFrustum, readDynamicAabbTreeMetrics, removeDynamicAabbProxy, validateDynamicAabbTree } from "../src/spatial/dynamic-aabb-tree.ts";
test("M23 typed dynamic tree inserts, orders, masks, moves, removes, and reuses safely", () => {
    const tree = createDynamicAabbTree(4, .25);
    const c = insertDynamicAabbProxy(tree, 4, 0, 0, 5, 1, 1, 1, 30);
    const a = insertDynamicAabbProxy(tree, 0, 0, 0, 1, 1, 1, 1, 10);
    const b = insertDynamicAabbProxy(tree, 2, 0, 0, 3, 1, 1, 2, 20);
    const d = insertDynamicAabbProxy(tree, 6, 0, 0, 7, 1, 1, 1, 40);
    assert.equal(insertDynamicAabbProxy(tree, 8, 0, 0, 9, 1, 1, 1, 50), 0);
    const proxies = new Float64Array(4), entities = new Float64Array(4);
    assert.equal(queryDynamicAabbTree(tree, -1, -1, -1, 8, 2, 2, 1, proxies, entities), 3);
    assert.deepEqual(Array.from(entities.slice(0, 3)), [10, 30, 40]);
    assert.equal(moveDynamicAabbProxy(tree, a, .1, 0, 0, .9, 1, 1, 0, 0, 0), false);
    assert.equal(moveDynamicAabbProxy(tree, a, 20, 0, 0, 21, 1, 1, 2, 0, 0), true);
    assert.equal(removeDynamicAabbProxy(tree, b), true);
    assert.equal(removeDynamicAabbProxy(tree, b), false);
    const replacement = insertDynamicAabbProxy(tree, 2, 0, 0, 3, 1, 1, 2, 21);
    assert.notEqual(replacement, b);
    assert.equal(validateDynamicAabbTree(tree), true);
    assert.ok(readDynamicAabbTreeMetrics(tree).height < 4);
    assert.ok(c > 0 && d > 0);
    destroyDynamicAabbTree(tree);
    destroyDynamicAabbTree(tree);
});
test("M23 typed dynamic tree frustum traversal exactly matches brute-force AABBs", () => {
    let seed = 0xabcdef01;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0x100000000; };
    for (let corpus = 0; corpus < 100; corpus += 1) {
        const tree = createDynamicAabbTree(100, 0), boxes: number[][] = [];
        for (let entity = 1; entity <= 100; entity += 1) {
            const x = random() * 100 - 50, y = random() * 100 - 50;
            const z = random() * 100 - 50, size = random() * 3;
            boxes.push([x, y, z, x + size, y + size, z + size, entity]);
            insertDynamicAabbProxy(tree, x, y, z, x + size, y + size, z + size, 1, entity);
        }
        const extent = 5 + random() * 20, planes = new Float32Array([1, 0, 0, extent, -1, 0, 0, extent, 0, 1, 0, extent,
            0, -1, 0, extent, 0, 0, 1, extent, 0, 0, -1, extent]);
        const expected = boxes.filter(box => box[3]! >= -extent && box[0]! <= extent && box[4]! >= -extent && box[1]! <= extent
            && box[5]! >= -extent && box[2]! <= extent).map(box => box[6]!);
        const proxies = new Float64Array(100), entities = new Float64Array(100);
        const count = queryDynamicAabbTreeFrustum(tree, planes, proxies, entities);
        assert.equal(count, expected.length);
        assert.deepEqual(Array.from(entities.slice(0, count)), expected);
        destroyDynamicAabbTree(tree);
    }
});
test("M23 typed dynamic tree frustum includes tangent boxes, truncates, validates, and allocates no warm output", () => {
    const tree = createDynamicAabbTree(3, 0);
    insertDynamicAabbProxy(tree, 1, 0, 0, 2, 1, 1, 1, 3);
    insertDynamicAabbProxy(tree, -1, 0, 0, 0, 1, 1, 1, 1);
    insertDynamicAabbProxy(tree, 0, 0, 0, 1, 1, 1, 1, 2);
    const planes = new Float32Array([1, 0, 0, 0, -1, 0, 0, 1, 0, 1, 0, 2,
        0, -1, 0, 2, 0, 0, 1, 2, 0, 0, -1, 2]), proxies = new Float64Array(2), entities = new Float64Array(2);
    assert.equal(queryDynamicAabbTreeFrustum(tree, planes, proxies, entities), 3);
    assert.deepEqual(Array.from(entities), [1, 2]);
    const invalid = planes.slice();
    invalid[0] = 2;
    assert.throws(() => queryDynamicAabbTreeFrustum(tree, invalid, proxies, entities), RangeError);
    assert.throws(() => queryDynamicAabbTreeFrustum(tree, planes, proxies, proxies), RangeError);
    const original = globalThis.Float64Array;
    let constructions = 0;
    (globalThis as unknown as {
        Float64Array: Float64ArrayConstructor;
    }).Float64Array = new Proxy(original,
    { construct(target, argumentsList, newTarget) { constructions += 1; return Reflect.construct(target, argumentsList, newTarget); } });
    try {
        for (let iteration = 0; iteration < 10000; iteration += 1)
            queryDynamicAabbTreeFrustum(tree, planes, proxies, entities);
    }
    finally {
        (globalThis as unknown as {
            Float64Array: Float64ArrayConstructor;
        }).Float64Array = original;
    }
    assert.equal(constructions, 0);
    destroyDynamicAabbTree(tree);
});
test("M23 typed dynamic tree exactly matches brute force across deterministic corpora", () => {
    let seed = 0x12345678;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0x100000000; };
    for (let corpus = 0; corpus < 20; corpus += 1) {
        const tree = createDynamicAabbTree(500, 0), boxes: number[][] = [];
        for (let entity = 1; entity <= 500; entity += 1) {
            const x = random() * 200 - 100, y = random() * 20 - 10, z = random() * 200 - 100;
            const sx = random() * 4, sy = random() * 4, sz = random() * 4;
            boxes.push([x, y, z, x + sx, y + sy, z + sz, entity]);
            assert.ok(insertDynamicAabbProxy(tree, x, y, z, x + sx, y + sy, z + sz, 1, entity) > 0);
        }
        const qx = random() * 100 - 50, qz = random() * 100 - 50, expected = boxes.filter(box => box[3]! >= qx && box[0]! <= qx + 20
            && box[4]! >= -5 && box[1]! <= 5 && box[5]! >= qz && box[2]! <= qz + 20).map(box => box[6]!);
        const proxies = new Float64Array(500), entities = new Float64Array(500);
        const count = queryDynamicAabbTree(tree, qx, -5, qz, qx + 20, 5, qz + 20, 1, proxies, entities);
        assert.equal(count, expected.length);
        assert.deepEqual(Array.from(entities.slice(0, count)), expected);
        assert.equal(validateDynamicAabbTree(tree), true);
        destroyDynamicAabbTree(tree);
    }
});
test("M23 typed dynamic tree bounds identical boxes and truncates to the smallest ordered prefix", () => {
    const tree = createDynamicAabbTree(10000, 0);
    for (let entity = 10000; entity > 0; entity -= 1)
        assert.ok(insertDynamicAabbProxy(tree, 0, 0, 0, 1, 1, 1, 0xffffffff, entity) > 0);
    const proxies = new Float64Array(8), entities = new Float64Array(8);
    assert.equal(queryDynamicAabbTree(tree, 0, 0, 0, 1, 1, 1, 0x80000000, proxies, entities), 10000);
    assert.deepEqual(Array.from(entities), [1, 2, 3, 4, 5, 6, 7, 8]);
    const metrics = readDynamicAabbTreeMetrics(tree);
    assert.ok(metrics.height < 20);
    assert.equal(metrics.leafVisits, 10000);
    assert.equal(validateDynamicAabbTree(tree), true);
    destroyDynamicAabbTree(tree);
});
test("M23 typed dynamic tree validates configuration, boxes, metadata, and outputs atomically", () => {
    assert.throws(() => createDynamicAabbTree(0, 0), RangeError);
    const tree = createDynamicAabbTree(1, 1);
    assert.throws(() => insertDynamicAabbProxy(tree, 1, 0, 0, 0, 1, 1, 1, 1), RangeError);
    assert.throws(() => insertDynamicAabbProxy(tree, 0, 0, 0, 1, 1, 1, 0, 1), RangeError);
    const proxy = insertDynamicAabbProxy(tree, 0, 0, 0, 1, 1, 1, 1, 1);
    assert.throws(() => moveDynamicAabbProxy(tree, proxy + 1, 0, 0, 0, 1, 1, 1, 0, 0, 0), RangeError);
    assert.throws(() => queryDynamicAabbTree(tree, 0, 0, 0, 1, 1, 1, 1, new Float64Array(1), new Float64Array(2)), RangeError);
    destroyDynamicAabbTree(tree);
    assert.throws(() => readDynamicAabbTreeMetrics(tree), TypeError);
});
test("M23 typed dynamic tree retires an exhausted proxy slot without reviving stale handles", () => {
    const tree = createDynamicAabbTree(1, 0);
    let proxy = insertDynamicAabbProxy(tree, 0, 0, 0, 1, 1, 1, 1, 1);
    const first = proxy;
    for (let generation = 1; generation < 65535; generation += 1) {
        assert.equal(removeDynamicAabbProxy(tree, proxy), true);
        proxy = insertDynamicAabbProxy(tree, 0, 0, 0, 1, 1, 1, 1, generation + 1);
        assert.ok(proxy > 0);
    }
    assert.equal(removeDynamicAabbProxy(tree, proxy), true);
    assert.equal(insertDynamicAabbProxy(tree, 0, 0, 0, 1, 1, 1, 1, 1), 0);
    assert.equal(removeDynamicAabbProxy(tree, first), false);
    assert.equal(validateDynamicAabbTree(tree), true);
    destroyDynamicAabbTree(tree);
});
test("M23 typed dynamic tree handles 100,000 leaves and 10,000 warm queries without typed-array construction", () => {
    const tree = createDynamicAabbTree(100000, .1), proxies = new Float64Array(64), entities = new Float64Array(64);
    const started = performance.now();
    for (let entity = 1; entity <= 100000; entity += 1) {
        const x = entity % 317, z = Math.floor(entity / 317);
        insertDynamicAabbProxy(tree, x, 0, z, x + .5, 1, z + .5, 1, entity);
    }
    const buildMs = performance.now() - started, original = globalThis.Float64Array;
    let constructions = 0;
    (globalThis as unknown as {
        Float64Array: Float64ArrayConstructor;
    }).Float64Array = new Proxy(original,
    { construct(target, argumentsList, newTarget) { constructions += 1; return Reflect.construct(target, argumentsList, newTarget); } });
    try {
        for (let iteration = 0; iteration < 10000; iteration += 1)
            queryDynamicAabbTree(tree, 120, -1, 70, 140, 2, 90, 1, proxies, entities);
    }
    finally {
        (globalThis as unknown as {
            Float64Array: Float64ArrayConstructor;
        }).Float64Array = original;
    }
    assert.equal(constructions, 0);
    assert.ok(buildMs < 5000);
    assert.ok(readDynamicAabbTreeMetrics(tree).height < 32);
    destroyDynamicAabbTree(tree);
});
