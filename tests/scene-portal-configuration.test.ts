import assert from "node:assert/strict";
import test from "node:test";
import { clearScenePortalVisibility, configureScenePortalVisibility, setScenePortalRoom, } from "../src/app/scene-portal-configuration.ts";
import type { SceneEngine } from "../src/app/scene-runtime.ts";
const firstId = "00000000-0000-8000-8000-000000000001";
const secondId = "00000000-0000-8000-8000-000000000002";
function createEngine(): SceneEngine {
    return {
        destroyed: false,
        contextLost: false,
        cameraGeneration: 7,
        instanceEntityIds: Object.freeze([firstId, secondId, firstId]),
        portalVisibilityGraph: null,
        portalVisibilityWorkspace: null,
        portalInstanceRooms: null,
        portalVisibleRooms: null,
        portalCamera: null,
        portalCurrentRoom: -1,
    } as unknown as SceneEngine;
}
const portals = Object.freeze([{ from: 0, to: 1, open: true, vertices: Object.freeze([
            Object.freeze([1, -1, -1] as const), Object.freeze([1, 1, -1] as const),
            Object.freeze([1, 1, 1] as const), Object.freeze([1, -1, 1] as const),
        ]) }]);
const assignments = Object.freeze([
    Object.freeze({ entityId: firstId, room: 0 }),
    Object.freeze({ entityId: secondId, room: 1 }),
]);
test("AX-APP-039 atomically installs and replaces complete portal ownership", () => {
    const engine = createEngine();
    configureScenePortalVisibility(engine, 2, portals, assignments, 0, 8, 16, 16);
    assert.equal(engine.cameraGeneration, 8);
    assert.equal(engine.portalVisibilityGraph?.roomCount, 2);
    assert.deepEqual(Array.from(engine.portalInstanceRooms!), [0, 1, 0]);
    assert.equal(engine.portalVisibilityWorkspace?.roomCapacity, 2);
    assert.equal(engine.portalVisibleRooms?.length, 2);
    assert.deepEqual(Array.from(engine.portalCamera!), [0, 0, 0]);
    assert.equal(engine.portalCurrentRoom, 0);
    const prior = {
        graph: engine.portalVisibilityGraph,
        workspace: engine.portalVisibilityWorkspace,
        rooms: engine.portalInstanceRooms,
        output: engine.portalVisibleRooms,
        camera: engine.portalCamera,
        generation: engine.cameraGeneration,
    };
    assert.throws(() => configureScenePortalVisibility(engine, 2, portals, Object.freeze([assignments[0]!]), 0, 8, 16, 16), RangeError);
    assert.equal(engine.portalVisibilityGraph, prior.graph);
    assert.equal(engine.portalVisibilityWorkspace, prior.workspace);
    assert.equal(engine.portalInstanceRooms, prior.rooms);
    assert.equal(engine.portalVisibleRooms, prior.output);
    assert.equal(engine.portalCamera, prior.camera);
    assert.equal(engine.cameraGeneration, prior.generation);
});
test("AX-APP-040 publishes only real authoritative room transitions", () => {
    const engine = createEngine();
    configureScenePortalVisibility(engine, 2, portals, assignments, 0, 8, 16, 16);
    assert.equal(setScenePortalRoom(engine, 0), false);
    assert.equal(engine.cameraGeneration, 8);
    assert.equal(setScenePortalRoom(engine, 1), true);
    assert.equal(engine.portalCurrentRoom, 1);
    assert.equal(engine.cameraGeneration, 9);
    assert.throws(() => setScenePortalRoom(engine, 2), RangeError);
    assert.equal(engine.cameraGeneration, 9);
});
test("AX-APP-041 releases all portal references once and preserves legacy fallback", () => {
    const engine = createEngine();
    configureScenePortalVisibility(engine, 2, portals, assignments, 0, 8, 16, 16);
    assert.equal(clearScenePortalVisibility(engine), true);
    assert.equal(engine.portalVisibilityGraph, null);
    assert.equal(engine.portalVisibilityWorkspace, null);
    assert.equal(engine.portalInstanceRooms, null);
    assert.equal(engine.portalVisibleRooms, null);
    assert.equal(engine.portalCamera, null);
    assert.equal(engine.portalCurrentRoom, -1);
    assert.equal(engine.cameraGeneration, 9);
    assert.equal(clearScenePortalVisibility(engine), false);
    assert.equal(engine.cameraGeneration, 9);
});
test("AX-APP-039–041 reject unavailable engines and exhausted generations atomically", () => {
    const unavailable = createEngine();
    unavailable.contextLost = true;
    assert.throws(() => configureScenePortalVisibility(unavailable, 2, portals, assignments, 0, 8, 16, 16));
    const exhausted = createEngine();
    exhausted.cameraGeneration = Number.MAX_SAFE_INTEGER;
    assert.throws(() => configureScenePortalVisibility(exhausted, 2, portals, assignments, 0, 8, 16, 16), /exhausted/);
    assert.equal(exhausted.portalVisibilityGraph, null);
});
