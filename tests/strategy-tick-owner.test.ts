import assert from "node:assert/strict";
import test from "node:test";
import { createStrategyEconomyVisibilityOwner, destroyStrategyEconomyVisibilityOwner } from "../src/gameplay/strategy-economy-visibility-owner.ts";
import { createStrategyTickOwner, destroyStrategyTickOwner, stepStrategyTickOwner } from "../src/gameplay/strategy-tick-owner.ts";
test("AX-PLY-019–021 own recurring and deterministic manual strategy frames", () => {
    const runtime = createStrategyEconomyVisibilityOwner(Object.freeze([
        "game-data.resource-owner", "strategy.production", "ui.fog-map", "ui.hud", "ui.minimap"
    ])), owner = createStrategyTickOwner(runtime, 1000), receipt = stepStrategyTickOwner(owner);
    assert.equal(owner.tick, 2);
    assert.equal(owner.latest, receipt);
    assert.ok(receipt.fog.visibleCount > 0);
    destroyStrategyTickOwner(owner);
    destroyStrategyEconomyVisibilityOwner(runtime);
    assert.equal(owner.closed, true);
});
