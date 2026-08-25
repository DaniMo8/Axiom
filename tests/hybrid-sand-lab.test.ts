import assert from "node:assert/strict";
import test from "node:test";
import { measureHybridSand } from "../experiments/hybrid-sand-lab.ts";
test("M31 hybrid sand conserves mass profile and measured work", () => {
    const result = measureHybridSand();
    assert.equal(result.massErrorFraction, 0);
    assert.ok(result.maximumSlopeDegrees <= 34);
    assert.ok(Number.isFinite(result.speedup));
});
test("M31 hybrid sand handles no explicit grains and validates limits", () => {
    assert.equal(measureHybridSand(1000, 0).massErrorFraction, 0);
    assert.throws(() => measureHybridSand(0, 0), RangeError);
    assert.throws(() => measureHybridSand(1000, 1001), RangeError);
    assert.throws(() => measureHybridSand(10000, 4097), RangeError);
});
