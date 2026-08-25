import assert from "node:assert/strict";
import test from "node:test";
import { createNavigationMesh, createNavigationQuery, createNavigationWorld,
createNavigationWorldQuery, destroyNavigationMesh, destroyNavigationQuery, destroyNavigationWorld, findNavigationPath, publishNavigationWorldMesh,
readNavigationMeshSnapshot, readNavigationWorldSnapshot, stringPullNavigationPortals, validateNavigationCorridor } from "../src/ai/navigation-mesh.ts";
import { findGridPath } from "../experiments/navigation-tile-lab.ts";
const id = (value: number): string => value
    .toString(16).padStart(32, "0"), node = (value: number, x: number, z: number, tile = 0, tileGeneration = 1) => Object.freeze({ id: id(value), x, y: 0,
    z, tile, tileGeneration }), edge = (source: number, target: number, cost: number, offMesh = false) => Object.freeze({ source, target, cost, offMesh });
function square() {
    return createNavigationMesh(Object.freeze([node(4, 0, 0), node(2, 1, 0), node(3, 1, 1), node(1, 0, 1)]), Object.freeze([
        edge(0, 1, 1), edge(1, 0, 1), edge(1, 2, 1), edge(2, 1, 1), edge(2, 3, 1), edge(3, 2, 1), edge(3, 0, 1), edge(0, 3, 1),
    ]), 1);
}
test("AX-NAV-001–003 compile canonical graph and find exact deterministic A* corridors", () => {
    const mesh = square(), query = createNavigationQuery(mesh,
    4), output = new Uint32Array(4), receipt = findNavigationPath(query, id(4), id(3), 4, output), snapshot = readNavigationMeshSnapshot(mesh);
    assert.equal(receipt.status, "complete");
    assert.equal(receipt.cost, 2);
    assert.equal(receipt.corridorCount, 3);
    assert.equal(snapshot.nodes[output[0]!]!.id, id(4));
    assert.equal(snapshot.nodes[output[2]!]!.id, id(3));
    destroyNavigationMesh(mesh);
    assert.equal(findNavigationPath(query, id(4), id(3), 4, output).status, "complete");
    destroyNavigationQuery(query);
    destroyNavigationQuery(query);
    destroyNavigationMesh(mesh);
});
test("AX-NAV-003 returns explicit pool exhaustion and preserves a best partial corridor", () => {
    const nodes = Object.freeze(Array.from({ length: 20 }, (_, index) => node(100
        + index, index,
        0))), edges = Object.freeze(Array.from({ length: 19 }, (_, index) => edge(index, index + 1, 1))), mesh = createNavigationMesh(nodes, edges,
        1), query = createNavigationQuery(mesh, 4), output = new Uint32Array(4), receipt = findNavigationPath(query, id(100), id(119), 4, output);
    assert.equal(receipt.status, "out-of-nodes");
    assert.ok(receipt.corridorCount > 1);
    assert.equal(receipt.expanded, 4);
    destroyNavigationQuery(query);
    destroyNavigationMesh(mesh);
});
test("AX-NAV-004 exact-scans corridor tile generations", () => {
    const mesh = createNavigationMesh(Object
        .freeze([node(1, 0, 0, 0, 7), node(2, 1, 0, 1, 9)]), Object.freeze([edge(0, 1, 1)]), 2), nodes = new Uint32Array([0, 1]);
    assert.equal(validateNavigationCorridor(mesh, nodes, new Uint32Array([7, 9]), 2), true);
    assert.equal(validateNavigationCorridor(mesh, nodes, new Uint32Array([7, 10]), 2), false);
    assert.throws(() => validateNavigationCorridor(mesh, new Uint32Array([2]), new Uint32Array([7]), 1), /node/u);
    destroyNavigationMesh(mesh);
});
test("AX-NAV-005 pulls straight and corner portals without hot typed construction", () => {
    const straight = new Float64Array([0, 0, 0, 0, 2, 1, 2, -1, 4, 1, 4, -1, 6, 0, 6, 0]), output = new Float64Array(10);
    assert.equal(stringPullNavigationPortals(straight, output), 2);
    assert.deepEqual(output.slice(0, 4), new Float64Array([0, 0, 6, 0]));
    const corner = new Float64Array([0, 0, 0, 0, 2, 2, 2, 0, 4, 4, 2, 4, 4, 6, 4, 6]);
    assert.ok(stringPullNavigationPortals(corner, output) >= 3);
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true, value: new Proxy(original,
    { construct(target, argumentsList, newTarget) { constructions += 1; return Reflect.construct(target, argumentsList, newTarget); } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            stringPullNavigationPortals(straight, output);
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
});
test("AX-NAV-001 rejects malformed identity, generation, duplicate edge, and inadmissible cost", () => {
    assert.throws(() => createNavigationMesh(Object.freeze([node(1, 0, 0), node(1, 1, 0)]), Object.freeze([]), 1), /node/u);
    assert.throws(() => createNavigationMesh(Object.freeze([node(1, 0, 0, 0, 1), node(2, 1, 0, 0, 2)]), Object.freeze([]), 1), /generation/u);
    assert.throws(() => createNavigationMesh(Object.freeze([node(1, 0, 0), node(2, 2, 0)]), Object.freeze([edge(0, 1, 1)]), 1), /edge/u);
    assert.throws(() => createNavigationMesh(Object.freeze([node(1, 0, 0), node(2, 1, 0)]), Object.freeze([edge(0, 1, 1), edge(0, 1, 2)]), 1), /duplicated/u);
});
test("AX-NAV-003 matches randomized grid Dijkstra costs and statuses", () => {
    let random = 0x26a57a11;
    for (let seed = 0; seed < 50; seed += 1) {
        const blocked = new Uint8Array(256), costs = new Float64Array(256), nodes = [], edges = [];
        for (let index = 0; index < 256; index += 1) {
            random = Math.imul(random ^ seed ^ index, 16777619) >>> 0;
            blocked[index] = index !== 0 && index !== 255 && random % 11 === 0 ? 1 : 0;
            costs[index] = random >>> 8 & 3;
            nodes.push(node(1000 + index, index % 16, Math.floor(index / 16)));
        }
        for (let source = 0; source < 256; source += 1)
            if (blocked[source] === 0) {
                const x = source % 16, y = Math.floor(source / 16), targets = [];
                if (x > 0)
                    targets.push(source - 1);
                if (x < 15)
                    targets.push(source + 1);
                if (y > 0)
                    targets.push(source - 16);
                if (y < 15)
                    targets.push(source + 16);
                for (const target of targets)
                    if (blocked[target] === 0)
                        edges.push(edge(source, target, 1 + costs[target]!));
            }
        const oracle
        = findGridPath(16, 16, blocked, costs, 0, 255, 256), mesh = createNavigationMesh(Object.freeze(nodes), Object.freeze(edges),
        1), query = createNavigationQuery(mesh, 256), receipt = findNavigationPath(query, id(1000), id(1255), 256, new Uint32Array(256));
        assert.equal(receipt.status, oracle.status);
        assert.equal(receipt.cost, oracle.cost);
        destroyNavigationQuery(query);
        destroyNavigationMesh(mesh);
    }
});
test("AX-NAV-003 performs 10,000 warm path queries without typed-array construction", () => {
    const mesh = square(), query = createNavigationQuery(mesh, 4), output = new Uint32Array(4), names = ["Uint8Array", "Uint16Array",
        "Uint32Array", "Int32Array", "Float64Array"] as const, originals = names.map(name => [name, globalThis[name]] as const);
    let constructions = 0;
    for (const [name, original] of originals)
        Object.defineProperty(globalThis, name, { configurable: true, writable: true,
            value: new Proxy(original, { construct(target, argumentsList, newTarget) {
                    constructions += 1;
                    return Reflect.construct(target, argumentsList, newTarget);
                } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            findNavigationPath(query, id(4), id(3), 4, output);
    }
    finally {
        for (const [name, original] of originals)
            Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    destroyNavigationQuery(query);
    destroyNavigationMesh(mesh);
});
test("AX-NAV-009–013 atomically publish immutable meshes while prior queries remain valid", () => {
    const source = square(), world = createNavigationWorld(source), prior = createNavigationWorldQuery(world, 4), output
    = new Uint32Array(4), replacement = createNavigationMesh(Object.freeze([node(10, 0, 0), node(11, 2, 0)]), Object.freeze([edge(0, 1, 2)]), 1);
    assert.equal(publishNavigationWorldMesh(world, 0, replacement), 1);
    assert.equal(readNavigationWorldSnapshot(world).nodeCount, 2);
    assert.equal(findNavigationPath(prior.query, id(4), id(3), 4, output).status, "complete");
    assert.throws(() => publishNavigationWorldMesh(world, 0, source), /stale/u);
    assert.equal(world.generation, 1);
    const current = createNavigationWorldQuery(world, 2);
    assert.equal(current.generation, 1);
    assert.equal(findNavigationPath(current.query, id(10), id(11), 2, new Uint32Array(2)).cost, 2);
    destroyNavigationWorld(world);
    assert.equal(findNavigationPath(current.query, id(10), id(11), 2, new Uint32Array(2)).status, "complete");
    destroyNavigationQuery(current.query);
    destroyNavigationQuery(prior.query);
    destroyNavigationMesh(replacement);
    destroyNavigationMesh(source);
    destroyNavigationWorld(world);
});
