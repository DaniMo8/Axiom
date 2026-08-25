import assert from "node:assert/strict";
import test from "node:test";
import { createPhysicsCharacterController, destroyPhysicsCharacterController, movePhysicsCharacterController, readPhysicsCharacterControllerSnapshot,
resetPhysicsCharacterController, teleportPhysicsCharacterController } from "../src/physics/character-controller.ts";
const ground = new Float64Array([-100, -1, -100, 100, 0, 100]);
test("AX-PHY-046–051 ground, high-speed wall, sliding, rising, teleport, reset, and lifecycle", () => {
    const owner = createPhysicsCharacterController(0,
    1, 0, .5, .5, .02, .7, .5, .1, 8), output = new Float64Array(12), world = new Float64Array([...ground, 2, -2, -5, 2.05, 5, 5]);
    movePhysicsCharacterController(owner, world, 2, 0, 0, 0, output);
    assert.equal(output[6], 1);
    assert.equal(output[8], 1);
    movePhysicsCharacterController(owner, world, 2, 100, 0, 0, output);
    assert.ok(output[0]! <= 1.481 && output[0]! >= 1.47);
    assert.ok(output[10]! >= 1);
    resetPhysicsCharacterController(owner);
    movePhysicsCharacterController(owner, world, 2, 5, 0, 3, output);
    assert.ok(output[0]! < 1.5);
    assert.ok(output[2]! > 2.9);
    resetPhysicsCharacterController(owner);
    movePhysicsCharacterController(owner, ground, 1, 0, 1, 0, output);
    assert.ok(output[1]! > 1.9);
    assert.equal(output[6], 0);
    assert.throws(() => teleportPhysicsCharacterController(owner, world, 2, 2.01, 0, 0), RangeError);
    teleportPhysicsCharacterController(owner, world, 2, -2, 1, 0);
    assert.equal(readPhysicsCharacterControllerSnapshot(owner).x, -2);
    resetPhysicsCharacterController(owner);
    assert.equal(readPhysicsCharacterControllerSnapshot(owner).x, 0);
    destroyPhysicsCharacterController(owner);
    destroyPhysicsCharacterController(owner);
    assert.equal(owner.closed, true);
    assert.equal(owner.byteLength, 0);
});
test("AX-PHY-047 steps over a grounded obstacle and is obstacle-order invariant", () => {
    const first = createPhysicsCharacterController(0,
    1, 0, .5, .5, .02, .7, .5, .1, 8), second = createPhysicsCharacterController(0, 1, 0, .5, .5, .02, .7, .5, .1, 8), a = new Float64Array([...ground,
        1, 0, -2, 1.5, .3, 2]), b = new Float64Array([1, 0, -2, 1.5, .3, 2, ...ground]), outA = new Float64Array(12), outB = new Float64Array(12);
    movePhysicsCharacterController(first, a, 2, 0, 0, 0, outA);
    movePhysicsCharacterController(second, b, 2, 0, 0, 0, outB);
    movePhysicsCharacterController(first, a, 2, 2.5, 0, 0, outA);
    movePhysicsCharacterController(second, b, 2, 2.5, 0, 0, outB);
    assert.deepEqual(outA, outB);
    assert.ok(outA[0]! > 1.5);
    assert.equal(outA[6], 1);
    destroyPhysicsCharacterController(first);
    destroyPhysicsCharacterController(second);
});
test("AX-PHY-047 is failure-atomic and constructs no typed warm storage", () => {
    const owner = createPhysicsCharacterController(0,
    1, 0, .5, .5, .02, .7, .5, .1, 8), output = new Float64Array(12), invalid = new Float64Array([1, 0, 0, -1, 1, 1]);
    const before = readPhysicsCharacterControllerSnapshot(owner);
    assert.throws(() => movePhysicsCharacterController(owner, invalid, 1, 1, 0, 0, output), RangeError);
    assert.deepEqual(readPhysicsCharacterControllerSnapshot(owner), before);
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true,
        value: new Proxy(original, { construct(target, args, newTarget) { constructions += 1; return Reflect.construct(target, args, newTarget); } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            movePhysicsCharacterController(owner, ground, 1, 0, 0, 0, output);
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    destroyPhysicsCharacterController(owner);
    assert.throws(() => destroyPhysicsCharacterController(Object.freeze({}) as never), TypeError);
});
