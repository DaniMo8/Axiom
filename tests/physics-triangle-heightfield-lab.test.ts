import assert from "node:assert/strict";
import test from "node:test";
import { measureTriangleHeightfield, querySphereTriangleMesh, sphereTriangleContact } from "../experiments/physics-triangle-heightfield-lab.ts";
test("M27 triangle and heightfield contacts match sampled and reorder controls", () => {
    const result = measureTriangleHeightfield();
    assert.equal(result.sampledOraclePasses, result.randomizedCases);
    assert.equal(result.reorderedMeshExact, true);
    assert.equal(result.heightfieldSeamExact, true);
    assert.equal(result.degenerateExplicit, true);
});
test("M27 triangle mesh contact validates malformed geometry atomically", () => {
    assert.equal(sphereTriangleContact(0.25, 0.25, 0.1, 0.2, [0, 0, 0], [1, 0, 0], [0, 1, 0]).status, "contact");
    assert.throws(() => querySphereTriangleMesh(new Float64Array(9), new Uint32Array([0, 1, 4]), 0, 0, 0, 1), RangeError);
    assert.throws(() => sphereTriangleContact(0, 0, 0, 0, [0, 0, 0], [1, 0, 0], [0, 1, 0]), RangeError);
});
