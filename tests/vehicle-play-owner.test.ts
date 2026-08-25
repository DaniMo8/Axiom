import assert from "node:assert/strict";
import test from "node:test";
import { commitVehiclePlayOwner,
createVehiclePlayOwner, destroyVehiclePlayOwner, driveVehiclePlayOwner, rollbackVehiclePlayOwner } from "../src/gameplay/vehicle-play-owner.ts";
test("AX-PLY-036..040 candidate-swap vehicle drive commits and rolls back exactly", () => {
    const owner = createVehiclePlayOwner(), receipt = driveVehiclePlayOwner(owner, 1, .5);
    assert.equal(receipt.rollbackAvailable, true);
    assert.notDeepEqual(receipt.after, receipt.before);
    assert.deepEqual(rollbackVehiclePlayOwner(owner), receipt.before);
    assert.equal(owner.rollbackAvailable, false);
    const next = driveVehiclePlayOwner(owner, .5, 0);
    assert.deepEqual(commitVehiclePlayOwner(owner), next.after);
    assert.equal(owner.rollbackAvailable, false);
    assert.throws(() => rollbackVehiclePlayOwner(owner), /unavailable/u);
    destroyVehiclePlayOwner(owner);
    destroyVehiclePlayOwner(owner);
    assert.equal(owner.closed, true);
});
test("vehicle input rejection preserves rollback state", () => {
    const owner = createVehiclePlayOwner();
    assert.throws(() => driveVehiclePlayOwner(owner, 2, 0), /input/u);
    assert.equal(owner.rollbackAvailable, false);
    destroyVehiclePlayOwner(owner);
});
