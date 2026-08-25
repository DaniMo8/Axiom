import assert from "node:assert/strict";
import test from "node:test";
import { measureAccessibleMirrorDiff } from "../experiments/accessible-mirror-diff-lab.ts";
test("M34 accessible mirror updates one percent while retaining durable focus", () => {
    const result = measureAccessibleMirrorDiff();
    assert.equal(result.updatedExactly, true);
    assert.equal(result.focusRetained, true);
    assert.ok(result.updateMilliseconds <= .5);
});
test("M34 accessible mirror handles zero changes and validates limits", () => {
    assert.equal(measureAccessibleMirrorDiff(1, 0).updatedExactly, true);
    assert.throws(() => measureAccessibleMirrorDiff(0, 0), RangeError);
    assert.throws(() => measureAccessibleMirrorDiff(10, 11), RangeError);
    assert.throws(() => measureAccessibleMirrorDiff(10, -1), RangeError);
});
