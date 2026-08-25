import assert from "node:assert/strict";
import test from "node:test";
import { measureInventoryBlackboardOracle } from "../experiments/game-data-inventory-blackboard-lab.ts";
test("M24 inventory and blackboard transactions are canonical and failure-atomic", () => {
    const result = measureInventoryBlackboardOracle(20000, 1000);
    assert.equal(result.inventoryExact, true);
    assert.equal(result.inventoryRollbackExact, true);
    assert.equal(result.inventoryOrderExact, true);
    assert.equal(result.blackboardExact, true);
    assert.equal(result.blackboardRollbackExact, true);
    assert.equal(result.blackboardOrderExact, true);
    assert.equal(result.inventoryStacks, 20000);
    assert.equal(result.blackboardOwners, 1000);
    assert.ok(result.encodedBytes > 0 && result.encodedBytes < 2000000);
});
test("M24 inventory and blackboard experiment enforces workload limits", () => {
    assert.throws(() => measureInventoryBlackboardOracle(0, 1), RangeError);
    assert.throws(() => measureInventoryBlackboardOracle(1, 10001), RangeError);
});
