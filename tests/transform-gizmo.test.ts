import assert from "node:assert/strict";
import test from "node:test";
import { constantScreenWorldSize, writeRayAxisClosestParameters, writeWorldPointViewport } from "../src/interaction/transform-gizmo.ts";
test("GIZ-001 solves perpendicular, skew, negative-axis, and behind-ray cases", () => {
    const out = new Float64Array(2), axisOrigin = new Float32Array([0, 0, 0]), axis = new Float32Array([1, 0, 0]);
    assert.equal(writeRayAxisClosestParameters(new Float32Array([2, 3, 0]), new Float32Array([0, -1, 0]), axisOrigin, axis, 1e-6, out), true);
    assert.deepEqual(Array.from(out), [3, 2]);
    assert.equal(writeRayAxisClosestParameters(new Float32Array([-2, 3, 1]), new Float32Array([0, -1, 0]), axisOrigin, axis, 1e-6, out), true);
    assert.deepEqual(Array.from(out), [3, -2]);
    assert.equal(writeRayAxisClosestParameters(new Float32Array([2, 3, 0]), new Float32Array([0, 1, 0]), axisOrigin, axis, 1e-6, out), true);
    assert.deepEqual(Array.from(out), [0, 2]);
});
test("GIZ-001 rejects near parallel without publishing and validates atomically", () => {
    const out = new Float64Array([12, 13]), origin = new Float32Array(3), axisOrigin = new Float32Array(3);
    assert.equal(writeRayAxisClosestParameters(origin, new Float32Array([1, 0, 0]), axisOrigin, new Float32Array([1, 0, 0]), 1e-6, out), false);
    assert.deepEqual(Array.from(out), [12, 13]);
    assert.throws(() => writeRayAxisClosestParameters(origin, new Float32Array([2, 0, 0]), axisOrigin, new Float32Array([1, 0, 0]), 1e-6, out), RangeError);
    assert.deepEqual(Array.from(out), [12, 13]);
});
test("GIZ-002 produces monotonic constant-screen world lengths and validates limits", () => {
    const base = constantScreenWorldSize(10, Math.PI / 3, 1000, 100);
    assert.ok(Math.abs(base - 2 / Math.sqrt(3)) < 1e-12);
    assert.equal(constantScreenWorldSize(20, Math.PI / 3, 1000, 100), base * 2);
    assert.equal(constantScreenWorldSize(10, Math.PI / 3, 500, 100), base * 2);
    assert.throws(() => constantScreenWorldSize(0, 1, 100, 10), RangeError);
    assert.throws(() => constantScreenWorldSize(1, Math.PI, 100, 10), RangeError);
});
test("GIZ-003 projects identity clip space and preserves output behind camera", () => {
    const matrix = new Float32Array(16);
    matrix[0] = matrix[5] = matrix[10] = matrix[15] = 1;
    const out = new Float64Array(3);
    assert.equal(writeWorldPointViewport(out, matrix, 0, 0, 0, 800, 600), true);
    assert.deepEqual(Array.from(out), [400, 300, 0]);
    assert.equal(writeWorldPointViewport(out, matrix, 1, 1, .5, 800, 600), true);
    assert.deepEqual(Array.from(out), [800, 0, .5]);
    matrix[15] = -1;
    out.set([12, 13, 14]);
    assert.equal(writeWorldPointViewport(out, matrix, 0, 0, 0, 800, 600), false);
    assert.deepEqual(Array.from(out), [12, 13, 14]);
    matrix[15] = 1;
    matrix[2] = Number.NaN;
    assert.throws(() => writeWorldPointViewport(out, matrix, 0, 0, 0, 800, 600), RangeError);
});
