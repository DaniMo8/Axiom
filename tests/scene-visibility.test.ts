import test from "node:test";
import assert from "node:assert/strict";
import { createSceneGraph, updateSceneWorldTransforms } from "../src/scene/scene-graph.ts";
import { buildVisibilityQueue, buildWorldVisibilityQueue, createVisibilityQueue } from "../src/render/visibility-queue.ts";
import type { LoadedGltfScene } from "../src/assets/glb-scene.ts";
const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1]);
function scene(): LoadedGltfScene {
    const parent = identity(), child = identity(), node
    = (parentIndex: number, matrix: Float32Array) => ({ parent: parentIndex, mesh: -1, skin: -1, localMatrix: matrix, translation: new Float32Array(3),
        rotation: new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1, 1, 1]) });
    parent[12] = 2;
    child[13] = 3;
    return { meshes: [],
        materials: [], images: [], roots: new Uint32Array([0]), primitiveCount: 0, nodes: [node(-1, parent), node(0, child)], skins: [], animations: [] };
}
test("SCN-001 preallocates topology and SCN-002 composes parent-first transforms", () => {
    const graph = createSceneGraph(scene());
    assert
        .equal(graph.worldMatrices.byteLength, 128);
    assert.equal(updateSceneWorldTransforms(graph), graph);
    assert.deepEqual(Array.from(graph.worldMatrices
        .slice(28, 31)), [2, 3, 0]);
    updateSceneWorldTransforms(graph);
    assert.deepEqual(Array.from(graph.worldMatrices.slice(28, 31)), [2, 3, 0]);
});
test("SCN-001 rejects invalid parents and cycles", () => {
    const value = scene();
    (value.nodes[0] as {
        parent: number;
    }).parent = 1;
    assert.throws(() => createSceneGraph(value), /cyclic/);
});
test("CUL-003 validates fixed capacity",
() => { assert.throws(() => createVisibilityQueue(0), RangeError); assert.equal(createVisibilityQueue(4).indices.length, 4); });
test("CUL-004 emits stable visible indices and conservatively scales spheres", () => {
    const queue = createVisibilityQueue(3), planes = new Float32Array([1, 0, 0, 1, -1, 0, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 0, 1,
        1, 0, 0, -1, 1]), centers = new Float32Array([0, 0, 0, 4, 0, 0, .8, 0, 0]), radii = new Float32Array([.1, .1, .6]), world = new Float32Array(32);
    world.set(identity(), 0);
    const scaled = identity();
    scaled[0] = 2;
    world.set(scaled, 16);
    const nodes = new Uint32Array([0, 0, 1]);
    assert.equal(buildVisibilityQueue(queue, planes, centers, radii, world, nodes, 3), 2);
    assert.deepEqual(Array.from(queue.indices.slice(0, queue.count)), [0, 2]);
});
test("CUL-005 consumes stable validated world-space spheres without allocation", () => {
    const queue = createVisibilityQueue(4), planes = new Float32Array([1, 0,
        0, 1, -1, 0, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1,
        0, 0, 1, 1, 0, 0, -1, 1]), centers = new Float32Array([0, 0, 0, 3, 0, 0, -1.5, 0, 0, 0, 0, -2.1]), radii = new Float32Array([.1, .1, .5, 1]);
    assert.equal(buildWorldVisibilityQueue(queue, planes, centers, radii, 4), 2);
    assert.deepEqual(Array.from(queue
        .indices.slice(0, queue.count)), [0, 2]);
    const original = globalThis.Uint32Array;
    let allocations = 0;
    Object.defineProperty(globalThis, "Uint32Array",
    { value: new Proxy(original, { construct(target, args) { allocations += 1; return Reflect.construct(target, args); } }), configurable: true });
    try {
        for (let sample = 0; sample < 1000; sample += 1)
            buildWorldVisibilityQueue(queue, planes, centers, radii, 4);
    }
    finally {
        Object.defineProperty(globalThis, "Uint32Array", { value: original, configurable: true });
    }
    assert.equal(allocations, 0);
});
test("CUL-005 validates atomically", () => {
    const queue = createVisibilityQueue(2), planes = new Float32Array([1, 0, 0, 1, -1, 0, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 0, 1,
        1, 0, 0, -1, 1]), centers = new Float32Array([0, 0, 0, 0, 0, 0]), radii = new Float32Array([1, 1]);
    buildWorldVisibilityQueue(queue, planes, centers, radii, 2);
    const before = queue.indices.slice(), count = queue.count;
    radii[1] = Number.NaN;
    assert.throws(() => buildWorldVisibilityQueue(queue, planes, centers, radii, 2), RangeError);
    assert.equal(queue.count, count);
    assert.deepEqual(queue.indices, before);
    radii[1]
        = 1;
    planes[0] = .5;
    assert.throws(() => buildWorldVisibilityQueue(queue, planes, centers, radii, 2), RangeError);
    assert.equal(queue.count, count);
});
test("CUL-005 exactly matches CUL-004 for deterministic affine spheres", () => {
    const count = 256, planes = new Float32Array([1, 0, 0, 1, -1, 0, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 0,
        1,
        1,
        0,
        0, -1, 1]), localCenters = new Float32Array(count * 3), localRadii = new Float32Array(count), matrices = new Float32Array(count * 16),
        nodes = new Uint32Array(count), worldCenters = new Float32Array(count * 3), worldRadii = new Float32Array(count);
    let state = 0x51c0ffee;
    const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
    for (let instance = 0; instance < count; instance += 1) {
        nodes[instance] = instance;
        const matrix = instance * 16, center = instance * 3, sx = .25 + random() * 2, sy = .25 + random() * 2, sz = .25 + random() * 2,
        tx = random() * 6 - 3, ty = random() * 6 - 3, tz = random() * 6 - 3, x = random() * 2 - 1, y = random() * 2 - 1, z = random() * 2 - 1;
        matrices[matrix] = sx;
        matrices[matrix + 5] = sy;
        matrices[matrix + 10] = sz;
        matrices[matrix + 15] = 1;
        matrices[matrix + 12] = tx;
        matrices[matrix + 13] = ty;
        matrices[matrix + 14] = tz;
        localCenters[center] = x;
        localCenters[center + 1] = y;
        localCenters[center + 2] = z;
        localRadii[instance] = random();
        worldCenters[center] = sx * x + tx;
        worldCenters[center + 1] = sy * y + ty;
        worldCenters[center + 2] = sz * z + tz;
        worldRadii[instance] = localRadii[instance]! * Math.max(sx, sy, sz);
    }
    const legacy = createVisibilityQueue(count), world = createVisibilityQueue(count);
    buildVisibilityQueue(legacy, planes, localCenters, localRadii, matrices, nodes, count);
    buildWorldVisibilityQueue(world, planes, worldCenters, worldRadii, count);
    assert.equal(world.count, legacy.count);
    assert.deepEqual(world.indices.slice(0, world.count), legacy.indices.slice(0, legacy.count));
});
