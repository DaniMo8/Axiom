import assert from "node:assert/strict";
import test from "node:test";
import { measureCounterRandomness } from "../experiments/scene-counter-randomness-lab.ts";
test("M28 counter randomness preserves every unaffected durable element", () => {
    const result = measureCounterRandomness(10000);
    assert.equal(result.unaffectedExact, true);
    assert.equal(result.bytesPerElement, 4);
    assert.ok(Number.isFinite(result.slowdown));
});
test("M28 counter randomness handles minimum and rejects invalid limits", () => {
    assert.equal(measureCounterRandomness(2).unaffectedExact, true);
    assert.throws(() => measureCounterRandomness(1), RangeError);
    assert.throws(() => measureCounterRandomness(1000001), RangeError);
    assert.throws(() => measureCounterRandomness(2.5), RangeError);
});
