import assert from "node:assert/strict";
import test from "node:test";
import { measureShaderPrecision } from "../experiments/shader-precision-lab.ts";
test("M32 precision lab proves bounded normalized math but requires mobile timing", () => {
    const result = measureShaderPrecision();
    assert.ok(result.maximumNormalizedError <= .001);
    assert.ok(result.maximumWorldPositionError > result.maximumNormalizedError);
    assert.equal(result.qualifyingExpressionCount, 3);
    assert.equal(result.measuredMobileGpuImprovement, null);
    assert.equal(result.adopted, false);
});
test("M32 precision lab handles minimum and rejects invalid sample limits", () => {
    assert.equal(measureShaderPrecision(1).sampleCount, 1);
    assert.throws(() => measureShaderPrecision(0), RangeError);
    assert.throws(() => measureShaderPrecision(1000001), RangeError);
    assert.throws(() => measureShaderPrecision(1.5), RangeError);
});
