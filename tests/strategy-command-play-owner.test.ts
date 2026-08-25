import assert from "node:assert/strict";
import test from "node:test";
import { createStrategyCommandPlayOwner, destroyStrategyCommandPlayOwner } from "../src/gameplay/strategy-command-play-owner.ts";
test("AX-PLY-017/018 own strategy selection, command and formation dispatch", () => {
    const owner = createStrategyCommandPlayOwner(Object.freeze([
        "ai.formation-member", "ai.navigation-agent", "camera.strategy", "input.strategy-controller", "strategy.owner", "strategy.selection"
    ]), "02000000000000000000000000000002"), receipt = owner.command(10, 20);
    assert.equal(receipt.pendingCount, 1);
    assert.equal(receipt.entries[0]!.destination[0], 10);
    destroyStrategyCommandPlayOwner(owner);
    assert.equal(owner.closed, true);
});
