import assert from "node:assert/strict";
import test from "node:test";
import { runSkeletonRebaseExperiment } from "../experiments/skeleton-rebase-lab.ts";
test("M22 skeleton rebase corpus accepts safe mappings and rejects missing or ambiguous rigs", () => {
    assert.deepEqual(runSkeletonRebaseExperiment(), { renamedCompatible: true, changedRestDetected: true,
        reorderedCompatible: true, missingRejected: true, ambiguousRejected: true, acceptedCases: 3, rejectedCases: 2 });
});
