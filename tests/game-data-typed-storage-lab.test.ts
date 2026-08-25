import assert from "node:assert/strict";
import test from "node:test";
import { measureTypedGameDataStorage } from "../experiments/game-data-typed-storage-lab.ts";
test("M24 typed storage meets the Safe workload memory gate with exact finite reads", () => {
    const result = measureTypedGameDataStorage();
    assert.equal(result.owners, 10000);
    assert.equal(result.definitions, 32);
    assert.equal(result.updates, 100000);
    assert.ok(result.byteReduction >= .7);
    assert.ok(Number.isFinite(result.checksum));
    assert.equal(result.typedBytes, 5170000);
    assert.equal(result.adopted, result.writeMilliseconds <= 50 && result.readMilliseconds <= 50);
});
test("M24 typed storage enforces product and workload ceilings", () => {
    assert.throws(() => measureTypedGameDataStorage(0), RangeError);
    assert.throws(() => measureTypedGameDataStorage(100000, 65535), /ceiling/);
    assert.throws(() => measureTypedGameDataStorage(1, 1, 1000001), RangeError);
});
