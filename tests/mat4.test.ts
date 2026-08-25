import test from "node:test";
import assert from "node:assert/strict";
import { mat4Identity, mat4Multiply, mat4Perspective } from "../src/math/mat4.ts";
function identity(): Float32Array {
    return mat4Identity(new Float32Array(16));
}
test("MAT-001 writes identity into caller storage", () => {
    const output = new Float32Array(20).fill(7);
    assert.equal(mat4Identity(output), output);
    assert.deepEqual(Array.from(output.slice(0, 16)), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    assert.deepEqual(Array.from(output.slice(16)), [7, 7, 7, 7]);
    assert.throws(() => mat4Identity(new Float32Array(15)), RangeError);
});
test("MAT-002 maps near and far planes to WebGL clip depth", () => {
    const near = 0.1;
    const far = 100;
    const output = mat4Perspective(new Float32Array(16), Math.PI / 2, 2, near, far);
    const nearClipZ = output[10] * -near + output[14];
    const nearClipW = near;
    const farClipZ = output[10] * -far + output[14];
    const farClipW = far;
    assert.ok(Math.abs(nearClipZ / nearClipW + 1) < 1e-5);
    assert.ok(Math.abs(farClipZ / farClipW - 1) < 1e-5);
    assert.equal(output[0], 0.5);
    assert.equal(output[5], 1);
});
test("MAT-002 validates before changing output", () => {
    const invalidSets = [
        [0, 1, 0.1, 100], [Math.PI, 1, 0.1, 100],
        [1, 0, 0.1, 100], [1, 1, 0, 100], [1, 1, 1, 1], [1, 1, 2, 1],
        [NaN, 1, 0.1, 100],
    ];
    for (const values of invalidSets) {
        const output = new Float32Array(16).fill(9);
        assert.throws(() => mat4Perspective(output, values[0], values[1], values[2], values[3]), RangeError);
        assert.deepEqual(Array.from(output), new Array(16).fill(9));
    }
});
test("MAT-003 multiplies matrices and permits all documented aliases", () => {
    const matrix = new Float32Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    const expected = Array.from(matrix);
    assert.deepEqual(Array.from(mat4Multiply(new Float32Array(16), identity(), matrix)), expected);
    assert.deepEqual(Array.from(mat4Multiply(new Float32Array(16), matrix, identity())), expected);
    const leftAlias = matrix.slice();
    mat4Multiply(leftAlias, leftAlias, identity());
    assert.deepEqual(Array.from(leftAlias), expected);
    const rightAlias = matrix.slice();
    mat4Multiply(rightAlias, identity(), rightAlias);
    assert.deepEqual(Array.from(rightAlias), expected);
    const both = identity();
    mat4Multiply(both, both, both);
    assert.deepEqual(Array.from(both), Array.from(identity()));
});
test("MAT-003 rejects every short buffer", () => {
    const full = new Float32Array(16);
    assert.throws(() => mat4Multiply(new Float32Array(15), full, full), RangeError);
    assert.throws(() => mat4Multiply(full, new Float32Array(15), full), RangeError);
    assert.throws(() => mat4Multiply(full, full, new Float32Array(15)), RangeError);
});
