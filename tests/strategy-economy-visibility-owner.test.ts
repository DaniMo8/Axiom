import assert from "node:assert/strict";
import test from "node:test";
import { createStrategyEconomyVisibilityOwner, destroyStrategyEconomyVisibilityOwner } from "../src/gameplay/strategy-economy-visibility-owner.ts";
test("AX-PLY-015/016 own resource production, fog, minimap and HUD state", () => {
    const owner = createStrategyEconomyVisibilityOwner(Object.freeze([
        "game-data.resource-owner", "strategy.production", "ui.fog-map", "ui.hud", "ui.minimap"
    ])), accepted = owner.enqueue(Object.freeze({
        id: "83000000000000000000000000000001", outputAssetId: "83000000000000000000000000000002", durationTicks: 2,
        costs: Object.freeze([Object.freeze({ resourceId: "81000000000000000000000000000001", amount: 100 })])
    }), "83000000000000000000000000000003", "83000000000000000000000000000004", 0), frame = owner.frame(2);
    const snapshot = owner.snapshot();
    assert.equal(accepted, true);
    assert.equal(snapshot.resourceAmount, 900);
    assert.ok(frame.fog.visibleCount > 0);
    assert.equal(snapshot.minimap.length, 1);
    assert.equal(snapshot.visibleCells, frame.fog.visibleCount);
    assert.deepEqual(owner.capabilities, ["strategy.production", "strategy.resources", "ui.fog-of-war", "ui.hud", "ui.minimap"]);
    destroyStrategyEconomyVisibilityOwner(owner);
    assert.equal(owner.closed, true);
});
