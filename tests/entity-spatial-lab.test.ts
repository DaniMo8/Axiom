import assert from "node:assert/strict";
import test from "node:test";
import { runEntitySpatialExperiment } from "../experiments/entity-spatial-lab.ts";
test("M23 entity/spatial controls preserve checksums and exact query results", () => {
    const result = runEntitySpatialExperiment(100000, 10, 5);
    assert.equal(result.dynamicCount, 10000);
    assert.equal(result.matches, true);
    assert.ok(result.gridVisits < result.bruteVisits * .2);
    assert.ok(Number.isFinite(result.checksum));
    assert.ok(result.typedBytes > result.packedBytes);
});
test("M23 entity/spatial experiment covers empty-dynamic, small, and invalid boundaries", () => {
    assert.equal(runEntitySpatialExperiment(1, 0, 5).matches, true);
    assert.equal(runEntitySpatialExperiment(1000, 100, 5).dynamicCount, 1000);
    for (const input of [[0, 10, 5], [100001, 10, 5], [100, -1, 5], [100, 101, 5], [100, 10, 4]])
        assert.throws(() => runEntitySpatialExperiment(input[0]!, input[1]!, input[2]!), RangeError);
});
