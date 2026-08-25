import assert from "node:assert/strict";
import test from "node:test";
import { measurePriorityReservoir } from "../experiments/particle-priority-reservoir-lab.ts";
test("M30 priority reservoir is reorder-identical but misses adoption gates", () => {
    const result = measurePriorityReservoir();
    assert.equal(result.reorderedExact, true);
    assert.ok(result.perceptualImprovement > 0);
    assert.ok(Number.isFinite(result.milliseconds));
    assert.equal(result.adopted, false);
});
test("M30 priority reservoir handles full capacity and validates limits", () => {
    assert.equal(measurePriorityReservoir(10, 10).reorderedExact, true);
    assert.throws(() => measurePriorityReservoir(0, 1), RangeError);
    assert.throws(() => measurePriorityReservoir(10, 0), RangeError);
    assert.throws(() => measurePriorityReservoir(10, 11), RangeError);
});
