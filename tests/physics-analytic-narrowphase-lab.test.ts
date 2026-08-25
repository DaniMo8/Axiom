import assert from "node:assert/strict";
import test from "node:test";
import { aabbContact, capsuleCapsuleContact,
measureAnalyticNarrowphase, sphereAabbContact, sphereCapsuleContact, sphereSphereContact } from "../experiments/physics-analytic-narrowphase-lab.ts";
test("M27 analytic narrow phase is symmetric finite and catches tangential separation", () => {
    const result = measureAnalyticNarrowphase();
    assert.equal(result.sphereSymmetryExact, true);
    assert.equal(result.aabbTangentialSeparationDetected, true);
    assert.ok(result.capsuleSymmetryError < 1e-9);
    assert.ok(result.capsuleSampleUpperError < 1e-9);
    assert.equal(result.finite, true);
    assert.equal(result.crossShapeSamplePasses, 100);
});
test("M27 sphere cross-shape contacts handle segments and inside-box depth", () => {
    assert.equal(sphereCapsuleContact(0, 2, 0, 0.5, [-1, 0, 0, 1, 0, 0], 0.5).status, "separated");
    assert.equal(sphereCapsuleContact(0, 0.75, 0, 0.5, [-1, 0, 0, 1, 0, 0], 0.5).status, "contact");
    const outside = sphereAabbContact(2, 0, 0, 0.5, [-1, -1, -1, 1, 1, 1]);
    assert.equal(outside.status, "separated");
    assert.equal(outside.separation, 0.5);
    const inside = sphereAabbContact(0.75, 0, 0, 0.5, [-1, -1, -1, 1, 1, 1]);
    assert.equal(inside.status, "contact");
    assert.equal(inside.separation, -0.75);
    assert.deepEqual([inside.normalX, inside.normalY, inside.normalZ], [1, 0, 0]);
    assert.equal(sphereAabbContact(1.25, 0, 0, 0.5, [-1, -1, -1, 1, 1, 1]).status, "contact");
    assert.throws(() => sphereCapsuleContact(0, 0, 0, 0, [0, 0, 0, 1, 0, 0], 1), RangeError);
});
test("M27 analytic contacts cover touching, penetration, separation, and degeneracy", () => {
    assert.equal(sphereSphereContact(0, 0, 0, 1, 2, 0, 0, 1).status, "contact");
    assert.equal(aabbContact([0, 0, 0, 1, 1, 1], [2, 0, 0, 3, 1, 1]).status, "separated");
    assert.equal(capsuleCapsuleContact([0, 0, 0, 0, 0, 0], 1, [1, 0, 0, 1, 0, 0], 1).status, "contact");
    assert.throws(() => sphereSphereContact(0, 0, 0, 0, 0, 0, 0, 1), RangeError);
    assert.throws(() => aabbContact([1, 0, 0, 0, 1, 1], [0, 0, 0, 1, 1, 1]), RangeError);
});
