import assert from "node:assert/strict";
import test from "node:test";
import { createAccumulatedContactCoordinator,
destroyAccumulatedContactCoordinator, solveAccumulatedContact, } from "../src/physics/accumulated-contact-coordinator.ts";
import { createRigidComBody } from "../src/physics/rigid-com-body.ts";
import { createRotationalBody } from "../src/physics/rotational-body.ts";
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
    ],
    damping: 0,
    sleepThreshold: 0,
    sleepTicks: 10,
}));
const body = (x: number, velocity: number) => createRigidComBody(new Float64Array([x, 0, 0]), new Float64Array([velocity, 0, 0]), 1, rotation(), true);
test("AX-PHY-084 accumulates, clamps and warm-starts feature impulses", () => {
    const owner = createAccumulatedContactCoordinator(2);
    const a = body(-1, 1);
    const b = body(1, -1);
    const contact = new Float64Array([1, 0, 0, 0, 0, 0, 0, 16]);
    const key = "a0000000000000000000000000000001b0000000000000000000000000000002:16";
    const first = solveAccumulatedContact(owner, 1, key, a, b, contact, 0, .5, .2);
    const second = solveAccumulatedContact(owner, 2, key, a, b, contact, 0, .5, .2);
    assert.ok(first.normalLambda > 0);
    assert.equal(first.warmStarted, false);
    assert.equal(second.warmStarted, true);
    assert.ok(second.normalLambda >= 0);
    assert.ok(Math.abs(second.tangentLambda) <= .5 * second.normalLambda);
    destroyAccumulatedContactCoordinator(owner);
});
