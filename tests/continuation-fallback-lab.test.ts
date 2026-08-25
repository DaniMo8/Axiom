import assert from "node:assert/strict";
import test from "node:test";
import { measureContinuationFallback } from "../experiments/continuation-fallback-lab.ts";
test("M35 continuation fallback is exact bounded and compact", () => {
    const result = measureContinuationFallback();
    assert.equal(result.outputExact, true);
    assert.ok(Number.isFinite(result.maximumSliceMilliseconds));
    assert.ok(result.stateOverhead <= .1);
    assert.equal(result.adopted, result.outputExact && result.maximumSliceMilliseconds <= 2 && result.stateOverhead <= .1);
});
test("M35 continuation covers one unit and validates limits", () => {
    assert.equal(measureContinuationFallback(1, 1).outputExact, true);
    assert.throws(() => measureContinuationFallback(0, 1), RangeError);
    assert.throws(() => measureContinuationFallback(10, 0), RangeError);
    assert.throws(() => measureContinuationFallback(10, 11), RangeError);
});
