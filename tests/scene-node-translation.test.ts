import assert from "node:assert/strict";
import test from "node:test";
import { pickSceneNode, setSceneNodeTranslation, setSceneSelectedNode, type SceneEngine } from "../src/app/scene-engine.ts";
import { createTriangleBvh, destroyTriangleBvh } from "../src/interaction/triangle-bvh.ts";
test("APP-032 publishes finite Float32 node translation through pose generation", () => {
    const assetMatrix = new Float32Array(16), local = new Float32Array(32);
    local[15] = 1;
    local[31] = 1;
    const engine = { destroyed: false, contextLost: false, poseGeneration: 4,
        preparedPoseGeneration: 4, asset: { nodes: [{ localMatrix: assetMatrix }, { localMatrix: assetMatrix }] },
        graph: { localMatrices: local } } as unknown as SceneEngine;
    setSceneNodeTranslation(engine, 1, 1 / 3, -0, 9);
    assert.deepEqual([...local.subarray(28, 31)], [Math.fround(1 / 3), 0, 9]);
    assert.equal(Object.is(local[29], -0), false);
    assert.equal(engine.poseGeneration, 5);
    assert.deepEqual([...assetMatrix], new Array(16).fill(0));
    setSceneNodeTranslation(engine, 1, Math.fround(1 / 3), 0, 9);
    assert.equal(engine.poseGeneration, 5);
});
test("APP-032 rejects unavailable owners, nodes, and values atomically", () => {
    const local = new Float32Array(16), engine = { destroyed: false, contextLost: false, poseGeneration: 1,
        asset: { nodes: [{}] }, graph: { localMatrices: local } } as unknown as SceneEngine;
    for (const operation of [() => setSceneNodeTranslation(engine, -1, 0, 0, 0),
        () => setSceneNodeTranslation(engine, 0, Number.NaN, 0, 0)])
        assert.throws(operation, RangeError);
    assert.deepEqual([...local], new Array(16).fill(0));
    engine.contextLost = true;
    assert.throws(() => setSceneNodeTranslation(engine, 0, 0, 0, 0), Error);
    engine.contextLost = false;
    engine.destroyed = true;
    assert.throws(() => setSceneNodeTranslation(engine, 0, 0, 0, 0), Error);
});
test("APP-033 maps a prepared camera ray to the nearest source node", () => {
    const engine = { destroyed: false, contextLost: false, poseGeneration: 3, preparedPoseGeneration: 3,
        cameraGeneration: 4, preparedCameraGeneration: 4, verticalFov: Math.PI / 3, canvas: { width: 800, height: 400 },
        cameraPosition: new Float32Array([0, 0, 5]), cameraTarget: new Float32Array([0, 0, 0]),
        up: new Float32Array([0, 1, 0]), worldCenters: new Float32Array([0, 0, 0]),
        worldRadii: new Float32Array([1]), instanceNodes: new Uint32Array([7]), instancePrimitives: new Uint32Array([0]),
        instanceEntityOrders: new Uint32Array([0]), primitiveResources: [{ source: { skinAttributes: {} } }] } as unknown as SceneEngine;
    const origin = new Float32Array(3), direction = new Float32Array(3), out = new Float64Array(2);
    assert.equal(pickSceneNode(engine, 0, 0, origin, direction, out), 7);
    assert.deepEqual(Array.from(origin), [0, 0, 5]);
    assert.deepEqual(Array.from(direction), [0, 0, -1]);
    assert.deepEqual(Array.from(out), [4, 0]);
    assert.equal(pickSceneNode(engine, 1, 1, origin, direction, out), -1);
});
test("APP-033 refines rigid transformed spheres to exact primitive hits", () => {
    const vertices = new Float32Array([0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0,
        0, 1, 0, 0, 0, 1, 0, 1]), indices = new Uint16Array([0, 1, 2]), bvh = createTriangleBvh(vertices, indices, 8, 0, 8);
    const world = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1]);
    const engine = { destroyed: false, contextLost: false, poseGeneration: 1, preparedPoseGeneration: 1,
        cameraGeneration: 1, preparedCameraGeneration: 1, verticalFov: Math.PI / 3, canvas: { width: 400, height: 400 },
        cameraPosition: new Float32Array([1.25, .25, 5]), cameraTarget: new Float32Array([1.25, .25, 0]), up: new Float32Array([0, 1, 0]),
        worldCenters: new Float32Array([1.5, .5, 0]), worldRadii: new Float32Array([1]), instanceNodes: new Uint32Array([0]),
        instancePrimitives: new Uint32Array([0]), instanceEntityOrders: new Uint32Array([0]), graph: { worldMatrices: world },
        primitiveResources: [{ source: { vertices, indices }, pickingBvh: bvh }], pickWorldMatrix: new Float32Array(16),
        pickInverseMatrix: new Float32Array(16), pickLocalOrigin: new Float32Array(3), pickLocalDirection: new Float32Array(3),
        pickTriangleHit: new Float64Array(5) } as unknown as SceneEngine;
    const origin = new Float32Array(3), direction = new Float32Array(3), output = new Float64Array(2);
    assert.equal(pickSceneNode(engine, 0, 0, origin, direction, output), 0);
    assert.deepEqual(Array.from(output), [5, 0]);
    engine.cameraPosition.set([1.8, .8, 5]);
    engine.cameraTarget.set([1.8, .8, 0]);
    assert.equal(pickSceneNode(engine, 0, 0, origin, direction, output), -1);
    destroyTriangleBvh(bvh);
});
test("APP-033 rejects stale, unavailable, and malformed picking state", () => {
    const engine = { destroyed: false, contextLost: false, poseGeneration: 2, preparedPoseGeneration: 1,
        cameraGeneration: 1, preparedCameraGeneration: 1, verticalFov: Math.PI / 3, canvas: { width: 1, height: 1 },
        cameraPosition: new Float32Array([0, 0, 5]), cameraTarget: new Float32Array(3), up: new Float32Array([0, 1, 0]),
        worldCenters: new Float32Array(), worldRadii: new Float32Array(), instanceNodes: new Uint32Array() } as unknown as SceneEngine;
    const origin = new Float32Array(3), direction = new Float32Array(3), out = new Float64Array([12, 13]);
    assert.throws(() => pickSceneNode(engine, 0, 0, origin, direction, out), /stale/);
    assert.deepEqual(Array.from(out), [12, 13]);
    engine.preparedPoseGeneration = 2;
    assert.throws(() => pickSceneNode(engine, 2, 0, origin, direction, out), RangeError);
    engine.contextLost = true;
    assert.throws(() => pickSceneNode(engine, 0, 0, origin, direction, out), /live prepared/);
});
test("APP-058 publishes only a valid source-node selection", () => {
    const engine = { destroyed: false, graph: { nodeCount: 3 }, selectedNode: -1 } as unknown as SceneEngine;
    setSceneSelectedNode(engine, 2);
    assert.equal(engine.selectedNode, 2);
    setSceneSelectedNode(engine, -1);
    assert.equal(engine.selectedNode, -1);
    assert.throws(() => setSceneSelectedNode(engine, 3), RangeError);
    assert.equal(engine.selectedNode, -1);
    engine.destroyed = true;
    assert.throws(() => setSceneSelectedNode(engine, 0), /destroyed/);
    assert.equal(engine.selectedNode, -1);
});
