import assert from "node:assert/strict";
import test from "node:test";
import { createRotationalBody } from "../src/physics/rotational-body.ts";
import { applyRigidComImpulse, applyRigidComPointImpulse, createRigidComBody, destroyRigidComBody, readRigidComBodySnapshot,
resolveRigidComBodyRotation, setRigidComBodyLinearVelocity, stepRigidComBody, writeRigidComBodyState } from "../src/physics/rigid-com-body.ts";
const rotation = () => createRotationalBody(Object.freeze({
    orientation: Object.freeze([0, 0, 0, 1]) as readonly [
        number,
        number,
        number,
        number
    ],
    angularVelocity: Object.freeze([0, 0, 0]) as readonly [
        number,
        number,
        number
    ],
    inertia: Object.freeze([1, 1, 1]) as readonly [
        number,
        number,
        number
    ], damping: 0, sleepThreshold: 0, sleepTicks: 10
}));
test("AX-PHY-085–089 own, impulse, integrate, snapshot and destroy COM state", () => {
    const owner = createRigidComBody(new Float64Array(3), new Float64Array(3), .5, rotation(), true);
    applyRigidComImpulse(owner, 120, 0, 0);
    stepRigidComBody(owner);
    const snapshot = readRigidComBodySnapshot(owner);
    assert.deepEqual(snapshot.linearVelocity, [60, 0, 0]);
    assert.deepEqual(snapshot.position, [1, 0, 0]);
    assert.equal(snapshot.tick, 1);
    destroyRigidComBody(owner);
    destroyRigidComBody(owner);
    assert.equal(owner.closed, true);
});
test("AX-PHY-090–093 expose copied state and atomic point impulses", () => {
    const owner = createRigidComBody(new Float64Array(3), new Float64Array(3), 1, rotation(), false), p = new Float64Array(3), v = new Float64Array(3);
    setRigidComBodyLinearVelocity(owner, new Float64Array([1, 2, 3]));
    writeRigidComBodyState(owner, p, v);
    assert.deepEqual([...v], [1, 2, 3]);
    applyRigidComPointImpulse(owner, new Float64Array([0, 1, 0]), new Float64Array([1, 0, 0]));
    assert.equal(resolveRigidComBodyRotation(owner).generation, 1);
});
