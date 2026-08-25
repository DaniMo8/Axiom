import assert from "node:assert/strict";
import test from "node:test";
import { measureNavigationFunnel, stringPullPortals } from "../experiments/navigation-funnel-lab.ts";
test("M26 funnel returns exact straight/corner paths deterministically", () => {
    const result = measureNavigationFunnel();
    assert.equal(result.straightExact, true);
    assert.equal(result.cornerExact, true);
    assert.equal(result.reorderedExact, true);
    assert.ok(result.maximumPoints <= 4);
});
test("M26 funnel validates dense finite portal pairs", () => {
    assert.throws(() => stringPullPortals(new Float64Array(4)), RangeError);
    const invalid = new Float64Array(8);
    invalid[3] = NaN;
    assert.throws(() => stringPullPortals(invalid), RangeError);
});
