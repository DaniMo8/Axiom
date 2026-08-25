import assert from "node:assert/strict";
import test from "node:test";
import { measureOwnerHandoffMatrix, simulateOwnerHandoff } from "../experiments/scene-owner-handoff-lab.ts";
test("M28 closeable owner handoff matrix is exact bounded and generation fenced", async () => {
    const result = await measureOwnerHandoffMatrix();
    assert.equal(result.scenarios, 12);
    assert.equal(result.exact, true);
    assert.equal(result.bounded, true);
    assert.equal(result.duplicateCloseCount, 0);
    assert.equal(result.staleDiscardCount, 2);
    assert.equal(result.migratedTokens, 2);
});
test("M28 owner cleanup failure retains rollback authority and retry closes once", async () => {
    const failed = await simulateOwnerHandoff("cleanupFailure");
    assert.equal(failed.activeScene, 2);
    assert.equal(failed.cleanupPending, true);
    assert.equal(failed.sourceCloseCount, 0);
    const retried = await simulateOwnerHandoff("cleanupRetry");
    assert.equal(retried.cleanupPending, false);
    assert.equal(retried.sourceCloseCount, 1);
});
test("M28 migrated token restores exact bytes and corrupt token fails closed", async () => {
    const migrated = await simulateOwnerHandoff("migratedTokenRollback", 100, 90, 120);
    assert.equal(migrated.tokenMigrated, true);
    assert.equal(migrated.activeScene, 1);
    assert.equal(migrated.activeHash, migrated.sourceHash);
    const corrupt = await simulateOwnerHandoff("corruptToken", 100, 90, 120);
    assert.equal(corrupt.activeScene, 0);
    assert.equal(corrupt.targetCloseCount, 1);
});
test("M28 shutdown and device loss close or restore owners at exact boundaries", async () => {
    const shutdown = await simulateOwnerHandoff("shutdownDuringLoad");
    assert.equal(shutdown.shutdown, true);
    assert.equal(shutdown.activeScene, 0);
    assert.equal(shutdown.sourceCloseCount, 1);
    assert.equal(shutdown.targetCloseCount, 1);
    const before = await simulateOwnerHandoff("deviceLossBeforeCommit");
    assert.equal(before.activeScene, 1);
    assert.equal(before.deviceAvailable, false);
    const after = await simulateOwnerHandoff("deviceLossAfterCommit");
    assert.equal(after.activeScene, 1);
    assert.equal(after.targetCloseCount, 1);
});
