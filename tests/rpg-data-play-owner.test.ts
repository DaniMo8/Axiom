import assert from "node:assert/strict";
import test from "node:test";
import { createRpgDataPlayOwner, destroyRpgDataPlayOwner } from "../src/gameplay/rpg-data-play-owner.ts";
test("AX-PLY-028/029 own typed equipment, stats and HUD snapshot", () => {
    const owner = createRpgDataPlayOwner(Object.freeze([
        "data.equipment", "data.stats", "ui.data-binding", "ui.hud"
    ])), receipt = owner.equipAndRead();
    assert.equal(receipt.equipmentGeneration, 1);
    assert.equal(receipt.health, 100);
    assert.equal(receipt.hudText, "Health 100 · Mana 50");
    destroyRpgDataPlayOwner(owner);
});
