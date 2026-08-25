import assert from "node:assert/strict";
import test from "node:test";
import { allocatePhysicsDistanceJoint, clearPhysicsJointLambdas, createPhysicsJointWorld, destroyPhysicsJointWorld,
readPhysicsJointWorldSnapshot, releasePhysicsDistanceJoint, solvePhysicsDistanceJoints } from "../src/physics/joint-world.ts";
const id = (value: number) => value.toString(16).padStart(32, "0");
test("AX-PHY-039–045 solve rigid and compliant distance joints with retained lambda", () => {
    const owner = createPhysicsJointWorld(8,
    8, .25), positions = new Float64Array([0, 0, 0, 2, 0, 0]), masses = new Float64Array([1, 1]), output = new Float64Array(4);
    const handle = allocatePhysicsDistanceJoint(owner, id(2), 0, 1, 1, 0, 0);
    solvePhysicsDistanceJoints(owner, positions, masses, 2, 1 / 60, 8, output);
    assert.ok(Math.abs(positions[3]! - positions[0]! - 1) < 1e-12);
    assert.equal(output[0], 1);
    let snapshot = readPhysicsJointWorldSnapshot(owner);
    assert.equal(snapshot.joints[0]!.id, id(2));
    assert.ok(snapshot.joints[0]!.lambda !== 0);
    clearPhysicsJointLambdas(owner);
    snapshot = readPhysicsJointWorldSnapshot(owner);
    assert.equal(snapshot.joints[0]!.lambda, 0);
    releasePhysicsDistanceJoint(owner, handle);
    assert.throws(() => releasePhysicsDistanceJoint(owner, handle), TypeError);
    destroyPhysicsJointWorld(owner);
    destroyPhysicsJointWorld(owner);
    assert.equal(owner.closed, true);
    assert.equal(owner.byteLength, 0);
});
test("AX-PHY-042 is definition-order invariant and converges a 64-link chain", () => {
    const run = (reverse: boolean) => {
        const owner = createPhysicsJointWorld(64,
        65, .1), positions = new Float64Array(65 * 3), inverse = new Float64Array(65).fill(1), output = new Float64Array(4);
        inverse[0] = 0;
        for (let body = 0; body < 65; body += 1)
            positions[body * 3] = body * 1.25;
        for (let rank = 0; rank < 64; rank += 1) {
            const joint = reverse ? 63 - rank : rank;
            allocatePhysicsDistanceJoint(owner, id(joint + 1), joint, joint + 1, 1, 0, 0);
        }
        for (let step = 0; step < 300; step += 1)
            solvePhysicsDistanceJoints(owner, positions, inverse, 65, 1 / 60, 16, output);
        const snapshot = readPhysicsJointWorldSnapshot(owner);
        destroyPhysicsJointWorld(owner);
        return { positions, snapshot };
    };
    const first = run(false), second = run(true);
    assert.deepEqual(first.positions, second.positions);
    const canonical = (snapshot: typeof first.snapshot) => snapshot.joints.map(({ handle, ...joint }) => joint);
    assert.deepEqual(canonical(first.snapshot), canonical(second.snapshot));
    for (let body = 1; body < 65; body += 1)
        assert.ok(Math.abs(first.positions[body * 3]! - first.positions[(body - 1) * 3]! - 1) < .05);
});
test("AX-PHY-042 preserves caller authority on validation failure and constructs no typed hot storage", () => {
    const owner = createPhysicsJointWorld(4,
    4, .1), positions = new Float64Array([0, 0, 0, 2, 0, 0]), inverse = new Float64Array([1, 1]), output = new Float64Array(4);
    allocatePhysicsDistanceJoint(owner, id(1), 0, 1, 1, 1e-5, 1000);
    const before = new Float64Array(positions);
    assert.throws(() => solvePhysicsDistanceJoints(owner, positions, inverse, 1, 1 / 60, 4, output), RangeError);
    assert.deepEqual(positions, before);
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true,
        value: new Proxy(original, { construct(target, args, newTarget) { constructions += 1; return Reflect.construct(target, args, newTarget); } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            solvePhysicsDistanceJoints(owner, positions, inverse, 2, 1 / 60, 4, output);
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    destroyPhysicsJointWorld(owner);
    assert.throws(() => destroyPhysicsJointWorld(Object.freeze({}) as never), TypeError);
});
test("AX-PHY-042 compliance, force clamp, static pairs, and correction cap remain finite", () => {
    const owner = createPhysicsJointWorld(4,
    4, .01), positions = new Float64Array([0, 0, 0, 10, 0, 0, 0, 2, 0]), inverse = new Float64Array([1, 1, 0]), output = new Float64Array(4);
    allocatePhysicsDistanceJoint(owner, id(1), 0, 1, 1, .01, 2);
    allocatePhysicsDistanceJoint(owner, id(2), 1, 2, 1, 0, 0);
    solvePhysicsDistanceJoints(owner, positions, inverse, 3, 1 / 60, 32, output);
    assert.ok(positions.every(Number.isFinite));
    assert.ok(Math.abs(readPhysicsJointWorldSnapshot(owner).joints[0]!.lambda) <= 2 / 3600 + 1e-12);
    assert.ok(Math.abs(positions[0]!) <= .32 + 1e-12);
    destroyPhysicsJointWorld(owner);
});
