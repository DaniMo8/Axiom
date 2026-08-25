import assert from "node:assert/strict";
import test from "node:test";
import { createRotationalBody, writeRotationalBodyInverseInertiaWorld } from "../src/physics/rotational-body.ts";
import { solveRotationalContactImpulse } from "../src/physics/rotational-contact-solver.ts";
const body = () => createRotationalBody(Object.freeze({ orientation: Object.freeze([0, 0, 0, 1]) as readonly [
        number,
        number,
        number,
        number
    ], angularVelocity: Object.freeze([0, 0, 0]) as readonly [
        number,
        number,
        number
    ], inertia: Object.freeze([1, 1, 1]) as readonly [
        number,
        number,
        number
    ], damping: 0, sleepThreshold: .01, sleepTicks: 10 }));
test("AX-PHY-082–083 resolve normal impact with restitution", () => {
    const a = body(), b = body(), av = new Float64Array([1, 0, 0]), bv = new Float64Array([-1, 0, 0]), contact = new Float64Array([1, 0, 0, 0, 0, 0, 0, 16]);
    const receipt = solveRotationalContactImpulse(a, b, new Float64Array([-1, 0, 0]), new Float64Array([1, 0, 0]), av, bv, 1, 1, contact, 1, .5, .2);
    assert.ok(Math.abs(receipt.normalImpulse - 2) < 1e-12);
    assert.deepEqual([...av], [-1, 0, 0]);
    assert.deepEqual([...bv], [1, 0, 0]);
});
test("AX-PHY-082 writes identity inverse inertia and solver adds friction/angular response", () => {
    const a = body(), b = body(), matrix = new Float64Array(9);
    writeRotationalBodyInverseInertiaWorld(a, matrix);
    assert.deepEqual([...matrix], [1, 0, 0, 0, 1, 0, 0, 0, 1]);
    const av = new Float64Array([1, 1, 0]), bv = new Float64Array([-1, 0, 0]), contact = new Float64Array([1, 0, 0, .01, 0, 1, 0, 1]);
    const receipt = solveRotationalContactImpulse(a, b, new Float64Array([-1, 0, 0]), new Float64Array([1, 0, 0]), av, bv, 1, 1, contact, 0, 1, .2);
    assert.ok(receipt.normalImpulse > 0);
    assert.ok(Math.abs(receipt.frictionImpulse) > 0);
});
