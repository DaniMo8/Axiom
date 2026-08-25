import assert from "node:assert/strict";
import test from "node:test";
import { encodeLinearSrgb, toneMapReinhard, writeDisplayColor } from "../src/render/color-output.ts";
test("AX-DSP-001/002 match display reference boundaries and monotonicity", () => {
    assert.equal(toneMapReinhard(0, 1), 0);
    assert.equal(toneMapReinhard(1, 1), .5);
    assert.ok(Math.abs(encodeLinearSrgb(.0031308) - .040449936) < 1e-12);
    let prior = 0;
    for (let rank = 0; rank <= 10000; rank += 1) {
        const value = encodeLinearSrgb(toneMapReinhard(rank / 100, 1));
        assert.ok(value >= prior && value <= 1);
        prior = value;
    }
    assert.ok(prior > .99);
});
test("AX-DSP-003 publishes exact RGB and exposure metamorphism", () => {
    const linear = new Float32Array([.18, 1, 8]), low = new Float32Array(3), high = new Float32Array(3);
    assert.equal(writeDisplayColor(linear, 1, low), 3);
    writeDisplayColor(linear, 2, high);
    for (let channel = 0; channel < 3; channel += 1)
        assert.ok(high[channel]! > low[channel]!);
    assert.ok(high.every(value => value >= 0 && value <= 1));
});
test("AX-DSP-001–003 reject atomically", () => {
    for (const value of [-1, Number.NaN, 65505])
        assert.throws(() => toneMapReinhard(value, 1), RangeError);
    assert.throws(() => encodeLinearSrgb(1.01), RangeError);
    const output = new Float32Array([7, 7, 7]);
    assert.throws(() => writeDisplayColor(new Float32Array([0, Number.NaN, 1]), 1, output), RangeError);
    assert.deepEqual([...output], [7, 7, 7]);
});
