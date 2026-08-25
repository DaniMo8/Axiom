import assert from "node:assert/strict";
import test from "node:test";
import { rpgAcceptanceManifest as rpgDemoManifest } from "../src/conformance/rpg-bowling-project-fixtures.ts";
import { createRpgFlowPlayOwner, destroyRpgFlowPlayOwner } from "../src/gameplay/rpg-flow-play-owner.ts";
test("AX-PLY-030/031 own RPG narrative, quest, encounter, cinematic, flags and ending", () => {
    const owner = createRpgFlowPlayOwner(Object.freeze([
        "event.dialogue", "event.quest"
    ]), rpgDemoManifest.flowNodes), receipt = owner.advance();
    assert.equal(receipt.questActive, true);
    assert.equal(receipt.endingNodeId, "53000000000000000000000000000003");
    destroyRpgFlowPlayOwner(owner);
});
