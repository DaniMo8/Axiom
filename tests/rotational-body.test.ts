import assert from "node:assert/strict";
import test from "node:test";
import { applyRotationalBodyAngularImpulse, applyRotationalBodyTorque,
createRotationalBody, destroyRotationalBody, readRotationalBodySnapshot, stepRotationalBody } from "../src/physics/rotational-body.ts";
const definition = () => Object.freeze({ orientation: Object.freeze([0, 0, 0, 2]) as readonly [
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
    inertia: Object.freeze([2, 4, 8]) as readonly [
        number,
        number,
        number
    ], damping: 0, sleepThreshold: .01, sleepTicks: 2 });
test("AX-PHY-069–073 normalize, integrate principal torque, settle once, and wake", () => {
    const body = createRotationalBody(definition());
    assert.deepEqual(readRotationalBodySnapshot(body).orientation, [0, 0, 0, 1]);
    applyRotationalBodyTorque(body, 120, 0, 0);
    assert.equal(stepRotationalBody(body).settled, false);
    assert.ok(Math.abs(readRotationalBodySnapshot(body).angularVelocity[0] - 1) < 1e-12);
    const quiet = createRotationalBody(definition());
    assert.equal(stepRotationalBody(quiet).settled, false);
    assert.equal(stepRotationalBody(quiet).settled, true);
    assert.equal(stepRotationalBody(quiet).settled, false);
    applyRotationalBodyTorque(quiet, 1, 0, 0);
    assert.equal(quiet.sleeping, false);
    destroyRotationalBody(body);
    destroyRotationalBody(quiet);
    destroyRotationalBody(quiet);
    assert.equal(quiet.closed, true);
    assert.throws(() => readRotationalBodySnapshot(quiet), /closed/u);
});
test("AX-PHY-081 applies diagonal inverse inertia and wakes atomically", () => {
    const body = createRotationalBody(definition());
    stepRotationalBody(body);
    stepRotationalBody(body);
    const generation = body.generation;
    applyRotationalBodyAngularImpulse(body, 2, 4, 8);
    assert.deepEqual(readRotationalBodySnapshot(body).angularVelocity, [1, 1, 1]);
    assert.equal(body.sleeping, false);
    assert.equal(body.generation, generation + 1);
    assert.throws(() => applyRotationalBodyAngularImpulse(body, Infinity, 0, 0), /impulse/u);
});
test("AX-PHY-069–073 remain deterministic, finite, and unit normalized", () => {
    const left = createRotationalBody(definition()), right = createRotationalBody(definition());
    for (let tick = 0; tick < 10000; tick += 1) {
        applyRotationalBodyTorque(left, 1, 2, 3);
        applyRotationalBodyTorque(right, 1, 2, 3);
        stepRotationalBody(left);
        stepRotationalBody(right);
    }
    const a = readRotationalBodySnapshot(left), b = readRotationalBodySnapshot(right);
    assert.deepEqual(a, b);
    assert.ok(a.orientation.every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...a.orientation) - 1) < 1e-12);
});
test("AX-PHY-069–073 reject malformed ownership, degeneracy, and nonfinite torque", () => {
    assert.throws(() => createRotationalBody({ ...definition() }), /definition/u);
    const invalid = Object.freeze({ ...definition(), orientation: Object.freeze([0, 0, 0, 0]) as readonly [
            number,
            number,
            number,
            number
        ] });
    assert.throws(() => createRotationalBody(invalid), /degenerate/u);
    const body = createRotationalBody(definition());
    assert.throws(() => applyRotationalBodyTorque(body, Number.NaN, 0, 0), /torque/u);
    assert.throws(() => stepRotationalBody(Object.freeze({}) as never), /foreign/u);
});
