import assert from "node:assert/strict";
import test from "node:test";
import { runNestedPrefabIdentityExperiment } from "../experiments/nested-prefab-identity-lab.ts";
test("M23 tuple nested-prefab provenance exactly matches materialized path ordering", () => {
    const result = runNestedPrefabIdentityExperiment(7, 3);
    assert.equal(result.entityCount, 4372);
    assert.equal(result.matches, true);
    assert.ok(result.checksum > 0);
    assert.ok(result.tupleBytes < result.pathBytes);
});
test("M23 nested-prefab identity control bounds inputs", () => {
    assert.equal(runNestedPrefabIdentityExperiment(1, 1).entityCount, 4);
    for (const input of [[0, 1], [9, 1], [1, 0], [1, 5]])
        assert.throws(() => runNestedPrefabIdentityExperiment(input[0]!, input[1]!), RangeError);
});
