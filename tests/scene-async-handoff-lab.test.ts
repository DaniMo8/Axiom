import assert from "node:assert/strict";
import test from "node:test";
import { measureAsyncHandoffMatrix, simulateAsyncSceneHandoff } from "../experiments/scene-async-handoff-lab.ts";
test("M28 async handoff matrix is exact bounded and generation fenced", async () => {
    const result = await measureAsyncHandoffMatrix();
    assert.equal(result.scenarios, 9);
    assert.equal(result.exact, true);
    assert.equal(result.bounded, true);
    assert.equal(result.staleResultsDiscarded, 3);
    assert.equal(result.duplicateReleases, 0);
});
test("M28 cleanup failure retains authority and retry releases source once", async () => {
    const failed = await simulateAsyncSceneHandoff("cleanupFailure");
    assert.equal(failed.cleanupPending, true);
    assert.equal(failed.sourceAlive, true);
    assert.equal(failed.targetAlive, true);
    const retried = await simulateAsyncSceneHandoff("cleanupRetry");
    assert.equal(retried.cleanupPending, false);
    assert.equal(retried.sourceAlive, false);
    assert.equal(retried.targetAlive, true);
    assert.equal(retried.duplicateReleases, 0);
});
test("M28 low-memory rollback recreates source from its token exactly", async () => {
    const result = await simulateAsyncSceneHandoff("lowMemoryFailure", 100, 90, 120);
    assert.equal(result.publishedScene, 1);
    assert.equal(result.sourceAlive, true);
    assert.equal(result.targetAlive, false);
    assert.equal(result.reloadTokenAlive, false);
    assert.equal(result.restoredHash, result.sourceHash);
    assert.ok(result.peakBytes <= result.budgetBytes);
});
test("M28 async handoff validates scenarios and budgets", async () => {
    await assert.rejects(() => simulateAsyncSceneHandoff("bad" as never), RangeError);
    await assert.rejects(() => simulateAsyncSceneHandoff("success", 0, 1, 2), RangeError);
});
