import test from "node:test";
import assert from "node:assert/strict";
import { findAnimationInterval } from "../src/animation/sampling.ts";
import { mat4FromTrs, mat4InvertAffine, mat4Multiply } from "../src/math/mat4.ts";
import { quatSlerp } from "../src/math/quat.ts";
const close = (actual: number, expected: number, tolerance = 1e-5) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
test("QUA-001 performs normalized shortest-path slerp and permits aliases", () => {
    const identity = new Float32Array([0, 0, 0, 1]), halfTurn = new Float32Array([0, 0, 1, 0]), out = new Float32Array(4);
    assert.equal(quatSlerp(out, identity, halfTurn, .5), out);
    close(out[2]!, Math.SQRT1_2);
    close(out[3]!, Math.SQRT1_2);
    close(Math.hypot(...out), 1);
    const antipodal = new Float32Array([0, 0, 0, -1]);
    quatSlerp(identity, identity, antipodal, .5);
    close(identity[3]!, 1);
    const near = new Float32Array([0, 0, .00001, 1]);
    quatSlerp(near, near, new Float32Array([0, 0, .00002, 1]), .5);
    close(Math.hypot(...near), 1);
});
test("QUA-001 rejects invalid input before output mutation", () => {
    const out = new Float32Array([1, 2, 3, 4]), before = out.slice();
    assert.throws(() => quatSlerp(out, new Float32Array(4), new Float32Array([0, 0, 0, 1]), .5), RangeError);
    assert.deepEqual(out, before);
    assert.throws(() => quatSlerp(out, new Float32Array([0, 0, 0, 1]), new Float32Array([0, 0, 0, 1]), Infinity), RangeError);
    assert.deepEqual(out, before);
});
test("MAT-006 composes normalized TRS including negative scale", () => {
    const out = new Float32Array(16);
    mat4FromTrs(out, new Float32Array([3, 4, 5]), new Float32Array([0, 0, Math.SQRT1_2, Math.SQRT1_2]), new Float32Array([2, -3, 4]));
    close(out[0]!, 0);
    close(out[1]!, 2);
    close(out[4]!, 3);
    close(out[5]!, 0);
    assert.deepEqual(Array.from(out.slice(12, 16)), [3, 4, 5, 1]);
    const zeroScale = new Float32Array(16);
    mat4FromTrs(zeroScale, new Float32Array(3), new Float32Array([0, 0, 0, 2]), new Float32Array([0, 1, 1]));
    assert.equal(zeroScale[0], 0);
});
test("MAT-006 and MAT-007 are failure atomic and inverse permits aliasing", () => {
    const matrix = new Float32Array(16);
    mat4FromTrs(matrix, new Float32Array([3, -2, 5]), new Float32Array([0, .3, 0, .95]), new Float32Array([2, 3, 4]));
    const original = matrix.slice();
    mat4InvertAffine(matrix, matrix);
    const product = new Float32Array(16);
    mat4Multiply(product, original, matrix);
    for (let index = 0; index < 16; index += 1)
        close(product[index]!, index % 5 === 0 ? 1 : 0);
    const out = new Float32Array(16).fill(7), before = out.slice(), singular = new Float32Array(16);
    singular[15] = 1;
    assert.throws(() => mat4InvertAffine(out, singular), RangeError);
    assert.deepEqual(out, before);
    const nonAffine = original.slice();
    nonAffine[3] = .1;
    assert.throws(() => mat4InvertAffine(out, nonAffine), RangeError);
    assert.deepEqual(out, before);
    assert.throws(() => mat4FromTrs(out, new Float32Array(3), new Float32Array(4), new Float32Array([1, 1, 1])), RangeError);
    assert.deepEqual(out, before);
});
test("ANI-001 finds, interpolates, and clamps animation intervals", () => {
    const times = new Float32Array([.5, 1, 3, 7]), interval = new Uint32Array(2);
    assert.equal(findAnimationInterval(times, 0, interval), 0);
    assert.deepEqual(Array.from(interval), [0, 0]);
    close(findAnimationInterval(times, 2, interval), .5);
    assert.deepEqual(Array.from(interval), [1, 2]);
    assert.equal(findAnimationInterval(times, 8, interval), 0);
    assert.deepEqual(Array.from(interval), [3, 3]);
    assert.equal(findAnimationInterval(new Float32Array([2]), 2, interval), 0);
    assert.deepEqual(Array.from(interval), [0, 0]);
});
test("ANI-001 rejects malformed tracks without output mutation", () => {
    const interval = new Uint32Array([7, 8]), before = interval.slice();
    for (const times of [new Float32Array(), new Float32Array([0, 0]), new Float32Array([1, .5]), new Float32Array([Number.NaN])]) {
        assert.throws(() => findAnimationInterval(times, 1, interval), RangeError);
        assert.deepEqual(interval, before);
    }
    assert.throws(() => findAnimationInterval(new Float32Array([0, 1]), -1, interval), RangeError);
    assert.deepEqual(interval, before);
});
