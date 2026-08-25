import assert from "node:assert/strict";
import test from "node:test";
import { measureGameDataSparsePools } from "../experiments/game-data-sparse-pools-lab.ts";
test("M24 sparse typed pools meet Safe workload byte and timing gates", () => {
    const result = measureGameDataSparsePools();
    assert.equal(result.inventoryEntries, 20000);
    assert.equal(result.modifierEntries, 80000);
    assert.equal(result.blackboardCells, 160000);
    assert.ok(result.byteReduction >= .6);
    assert.ok(Number.isFinite(result.checksum));
    assert.equal(result.adopted, result.writeMilliseconds <= 100 && result.readMilliseconds <= 100);
});
test("M24 sparse typed pools cover empty domains and reject products", () => {
    const empty = measureGameDataSparsePools(1, 0, 0, 0, 1);
    assert.equal(empty.inventoryEntries, 0);
    assert.equal(empty.modifierEntries, 0);
    assert.equal(empty.blackboardCells, 0);
    assert.throws(() => measureGameDataSparsePools(0), RangeError);
    assert.throws(() => measureGameDataSparsePools(100000, 1, 1, 65535), RangeError);
});
