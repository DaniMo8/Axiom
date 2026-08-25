import assert from "node:assert/strict";
import test from "node:test";
import { measureFramegraphAliasing } from "../experiments/framegraph-alias-lab.ts";
test("M32 framegraph aliasing reduces bytes without overlapping owners", () => {
    const result = measureFramegraphAliasing();
    assert.ok(result.memoryReduction >= .2);
    assert.equal(result.overlapConflicts, 0);
    assert.equal(result.recoveryExact, true);
    assert.ok(result.compileComparisons <= result.resourceCount ** 2);
});
test("M32 framegraph aliasing safely retains a single owner and validates limits", () => {
    const single = measureFramegraphAliasing(1);
    assert.equal(single.memoryReduction, 0);
    assert.equal(single.adopted, false);
    assert.throws(() => measureFramegraphAliasing(0), RangeError);
    assert.throws(() => measureFramegraphAliasing(1025), RangeError);
});
