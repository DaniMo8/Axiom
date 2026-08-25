import assert from "node:assert/strict";
import test from "node:test";
import { measurePortalSubmission } from "../experiments/portal-submission-lab.ts";
test("M28 portal traversal is exact, reorder-invariant, and clears reference gates", () => {
    const result = measurePortalSubmission();
    assert.equal(result.falseCullCount, 0);
    assert.equal(result.reorderedExact, true);
    assert.ok(result.reduction >= 0.4);
    assert.ok(result.p95Milliseconds < 0.5);
});
test("M28 portal traversal degenerates safely and validates dimensions", () => {
    const corridor = measurePortalSubmission(2, 1);
    assert.equal(corridor.reduction, 0);
    assert.equal(corridor.falseCullCount, 0);
    assert.equal(corridor.adopted, false);
    assert.throws(() => measurePortalSubmission(1, 1), RangeError);
    assert.throws(() => measurePortalSubmission(129, 1), RangeError);
    assert.throws(() => measurePortalSubmission(2, 129), RangeError);
});
