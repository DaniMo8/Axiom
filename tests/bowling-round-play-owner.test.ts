import assert from "node:assert/strict";
import test from "node:test";
import { createBowlingRoundPlayOwner, destroyBowlingRoundPlayOwner } from "../src/gameplay/bowling-round-play-owner.ts";
test("AX-PLY-034/035 own ball input, angular step, scoring, round and scorecard", () => {
    const owner = createBowlingRoundPlayOwner(Object.freeze([
        "input.ball-controller", "physics.rigid-body", "ui.data-binding", "ui.hud"
    ])), first = owner.roll();
    assert.equal(first.inputReleased, true);
    assert.equal(first.score, 10);
    assert.equal(first.complete, false);
    assert.ok(first.angularSpeed > 0);
    let receipt = first;
    for (let roll = 1; roll < 12; roll += 1)
        receipt = owner.roll();
    assert.equal(receipt.rollCount, 12);
    assert.equal(receipt.complete, true);
    assert.equal(receipt.score, 300);
    assert.equal(receipt.scorecard, "Score 300");
    assert.equal(receipt.rackPrefabId, "prefab.ten-pin.standard");
    assert.equal(receipt.pinInstanceIds.split(",").length, 10);
    assert.equal(receipt.compoundBodyIds.split(",").length, 10);
    assert.equal(receipt.contactingPairs.split(",").length, 10);
    assert.equal(receipt.replayId, "replay.bowling.round");
    assert.equal(receipt.replayFrame, 12);
    assert.ok(receipt.replayBytes > 0);
    destroyBowlingRoundPlayOwner(owner);
});
