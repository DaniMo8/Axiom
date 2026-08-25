import assert from "node:assert/strict";
import test from "node:test";
import { measureParticleLocalResolution } from "../experiments/particle-local-resolution-lab.ts";
test("M30 effect-local resolution cuts fill while preserving soft frequency", () => {
    const result = measureParticleLocalResolution();
    assert.ok(result.fillReduction >= .4);
    assert.ok(result.softRmsError <= .02);
    assert.equal(result.targetChurnCount, 0);
});
test("M30 effect-local resolution handles minimum and validates sample limits", () => {
    assert.equal(measureParticleLocalResolution(256).targetChurnCount, 0);
    assert.throws(() => measureParticleLocalResolution(255), RangeError);
    assert.throws(() => measureParticleLocalResolution(257), RangeError);
    assert.throws(() => measureParticleLocalResolution(4194306), RangeError);
});
