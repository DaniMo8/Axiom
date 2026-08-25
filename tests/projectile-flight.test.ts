import assert from "node:assert/strict";
import test from "node:test";
import { createProjectileFlight, destroyProjectileFlight, stepProjectileFlight } from "../src/gameplay/projectile-flight.ts";
test("AX-CBT-003..005 sweep, hit, expire and release deterministically", () => {
    const owner = createProjectileFlight(new Float64Array([0,
        0, 0]), new Float64Array([0, 0, 20]), 0, .05, 2), receipt = stepProjectileFlight(owner, .05, new Float64Array([0, 0, 1, .1]), 1);
    assert.equal(receipt.hitTargetIndex, 0);
    assert.ok(receipt.hitDistance <= 1);
    assert.equal(receipt.expired, true);
    destroyProjectileFlight(owner);
    assert.equal(owner.closed, true);
});
test("AX-CBT-004 applies gravity and lifetime without false hits", () => {
    const owner = createProjectileFlight(new Float64Array(3),
    new Float64Array([1, 1, 0]), 10, .1, .1), receipt = stepProjectileFlight(owner, .1, new Float64Array(0), 0);
    assert.equal(receipt.x, .1);
    assert.equal(receipt.y, 0);
    assert.equal(receipt.hitTargetIndex, -1);
    assert.equal(receipt.expired, true);
    destroyProjectileFlight(owner);
});
