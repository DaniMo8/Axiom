import assert from "node:assert/strict";
import test from "node:test";
import { allocatePhysicsBody, createPhysicsShapeCatalog, createPhysicsWorld, destroyPhysicsShapeCatalog,
destroyPhysicsWorld, readPhysicsBodyState, resolvePhysicsBodyHandle, stepPhysicsWorld } from "../src/physics/physics-world.ts";
import { bindPhysicsSceneEntity, createPhysicsSceneBinding, destroyPhysicsSceneBinding, readPhysicsSceneBindingSnapshot,
stagePhysicsKinematicTransforms, unbindPhysicsSceneEntity, writePhysicsDynamicTransforms } from "../src/physics/scene-physics-binding.ts";
const id = (value: number) => value.toString(16).padStart(32, "0");
function fixture() {
    const catalog
    = createPhysicsShapeCatalog(Object.freeze([Object.freeze({ id: id(1), kind: "sphere", radius: .5 })])), world = createPhysicsWorld(catalog,
    8, 32, 32, 0, -9.81, 0, 8, 3, .03, 20), definition = (bodyId: string, type: "dynamic" | "kinematic", x: number) => Object.freeze({
        id: bodyId, shapeId: id(1), type, positionX: x, positionY: 2, positionZ: 0, velocityX: 0, velocityY: 0, velocityZ: 0, mass: type === "dynamic" ? 1 : 0,
        friction: .5, restitution: 0, bullet: false, sensor: false
    });
    allocatePhysicsBody(world, definition(id(11), "dynamic", 0));
    allocatePhysicsBody(world, definition(id(12), "dynamic", 2));
    allocatePhysicsBody(world, definition(id(13), "kinematic", 4));
    return { catalog, world };
}
function close(value: ReturnType<typeof fixture>) { destroyPhysicsWorld(value.world); destroyPhysicsShapeCatalog(value.catalog); }
test("AX-PHY-061–068 stage kinematics before tick and publish dynamics after tick", () => {
    const value = fixture(), binding = createPhysicsSceneBinding(8);
    bindPhysicsSceneEntity(binding, value.world, id(101), id(11));
    bindPhysicsSceneEntity(binding, value.world, id(102), id(12));
    bindPhysicsSceneEntity(binding, value.world, id(103), id(13));
    stagePhysicsKinematicTransforms(binding, value.world, [id(103)], new Float64Array([5, 3, 1]), 1);
    const state = new Float64Array(7);
    readPhysicsBodyState(value.world, resolvePhysicsBodyHandle(value.world, id(13)), state);
    assert.deepEqual(Array.from(state.slice(1, 4)), [5, 3, 1]);
    stepPhysicsWorld(value.world, 1);
    const output = new Float64Array(6);
    assert.equal(writePhysicsDynamicTransforms(binding, value.world, [id(102), id(101)], output, 2), 2);
    assert.equal(output[0], 2);
    assert.equal(output[3], 0);
    assert.ok(output[1]! < 2 && output[4]! < 2);
    assert.equal(readPhysicsSceneBindingSnapshot(binding).count, 3);
    assert.equal(unbindPhysicsSceneEntity(binding, id(102)), true);
    assert.equal(unbindPhysicsSceneEntity(binding, id(102)), false);
    destroyPhysicsSceneBinding(binding);
    destroyPhysicsSceneBinding(binding);
    assert.equal(binding.closed, true);
    close(value);
});
test("AX-PHY-064/065 reject duplicate, wrong-type, missing, and undersized publication atomically", () => {
    const value = fixture(), binding = createPhysicsSceneBinding(4), output = new Float64Array([9, 8, 7]);
    bindPhysicsSceneEntity(binding, value.world, id(101), id(11));
    bindPhysicsSceneEntity(binding, value.world, id(103), id(13));
    assert.throws(() => stagePhysicsKinematicTransforms(binding, value.world, [id(101)], new Float64Array(3), 1), /not kinematic/u);
    assert.throws(() => writePhysicsDynamicTransforms(binding, value.world, [id(103)], output, 1), /not dynamic/u);
    assert.deepEqual(output, new Float64Array([9, 8, 7]));
    assert.throws(() => writePhysicsDynamicTransforms(binding, value.world, [id(101), id(101)], new Float64Array(6), 2), /duplicate/u);
    assert.throws(() => bindPhysicsSceneEntity(binding, value.world, id(102), id(11)), /duplicate/u);
    assert.throws(() => bindPhysicsSceneEntity(binding, value.world, id(102), id(99)), /missing/u);
    destroyPhysicsSceneBinding(binding);
    close(value);
});
test("AX-PHY-064/065 construct no typed storage in warm synchronization", () => {
    const value
    = fixture(), binding = createPhysicsSceneBinding(4), entities = [id(101)], positions = new Float64Array([4, 2, 0]), output = new Float64Array(3);
    bindPhysicsSceneEntity(binding, value.world, id(101), id(11));
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true,
        value: new Proxy(original, { construct(target, args, newTarget) { constructions += 1; return Reflect.construct(target, args, newTarget); } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            writePhysicsDynamicTransforms(binding, value.world, entities, output, 1);
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    destroyPhysicsSceneBinding(binding);
    close(value);
    assert.throws(() => destroyPhysicsSceneBinding(Object.freeze({}) as never), TypeError);
});
