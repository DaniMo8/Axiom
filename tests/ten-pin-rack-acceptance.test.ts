import assert from "node:assert/strict";
import test from "node:test";
import { createAccumulatedContactCoordinator, solveAccumulatedContact, } from "../src/physics/accumulated-contact-coordinator.ts";
import { createRigidComBody, readRigidComBodySnapshot, stepRigidComBody, } from "../src/physics/rigid-com-body.ts";
import { createRotationalBody } from "../src/physics/rotational-body.ts";
import { createTenPinScoringRuleAsset, scoreTenPinGame, } from "../src/gameplay/ten-pin-scoring-rule.ts";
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
    inertia: Object.freeze([.08, .08, .02]) as readonly [
        number,
        number,
        number
    ],
    damping: .2,
    sleepThreshold: .01,
    sleepTicks: 20,
}));
test("ordinary accumulated rigid bodies produce a deterministic ten-pin rack response", () => {
    const coordinator = createAccumulatedContactCoordinator(32);
    const ball = createRigidComBody(new Float64Array([0, 0, -1]), new Float64Array([0, 0, 8]), .14, rotation(), true);
    const pins = Array.from({ length: 10 },
    (_, index) => createRigidComBody(new Float64Array([(index % 4) * .3, 0, Math.floor(index / 4) * .3]), new Float64Array(3), 1, rotation(), true));
    const point = new Float64Array([0, .2, 0]);
    const contact = new Float64Array([0, 0, 1, .02, ...point, 16]);
    for (let index = 0; index < pins.length; index += 1) {
        const left = index.toString(16).padStart(32, "0");
        const right = (index + 16).toString(16).padStart(32, "0");
        solveAccumulatedContact(coordinator, 1, `${left}${right}:16`, ball, pins[index]!, contact, .2, .4, .1);
        stepRigidComBody(pins[index]!);
    }
    const moved = pins.filter(pin => {
        const snapshot = readRigidComBodySnapshot(pin);
        return Math.hypot(...snapshot.position) > 0 || Math.hypot(...snapshot.linearVelocity) > 0;
    }).length;
    assert.equal(moved, 10);
    const rolls = Object.freeze([10, ...Array(18).fill(0)]);
    assert.equal(scoreTenPinGame(createTenPinScoringRuleAsset(), rolls).total, 10);
});
