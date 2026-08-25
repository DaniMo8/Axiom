import assert from "node:assert/strict";
import test from "node:test";
import { runRenderWorkSortExperiment } from "../experiments/render-work-sort-lab.ts";
test("M23 stable radix render-work ordering exactly matches its comparison control", () => {
    const result = runRenderWorkSortExperiment(100000);
    assert.equal(result.matches, true);
    assert.ok(result.checksum > 0);
    assert.ok(result.radixBytes <= result.itemCount * 12 + 1024);
});
test("M23 render-work ordering covers singleton and invalid capacities", () => {
    assert.equal(runRenderWorkSortExperiment(1).matches, true);
    for (const count of [0, 100001, 1.5, Number.NaN])
        assert.throws(() => runRenderWorkSortExperiment(count), RangeError);
});
