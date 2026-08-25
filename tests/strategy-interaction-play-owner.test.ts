import assert from "node:assert/strict";
import test from "node:test";
import { createStrategyInteractionPlayOwner, destroyStrategyInteractionPlayOwner } from "../src/gameplay/strategy-interaction-play-owner.ts";
test("AX-PLY-026/027 own camera, semantic action, stable selection and ownership query", () => {
    const entity = "02000000000000000000000000000002",
    owner = createStrategyInteractionPlayOwner(Object.freeze([entity]), "02000000000000000000000000000001"), receipt = owner.interact(entity);
    assert.deepEqual(receipt, Object.freeze({ cameraX: 4, cameraZ: 6, zoom: .8, actionId: "strategy.command", selectedEntityId: entity,
        ownerId: "02000000000000000000000000000001" }));
    destroyStrategyInteractionPlayOwner(owner);
});
