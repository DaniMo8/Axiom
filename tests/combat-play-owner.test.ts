import assert from "node:assert/strict";
import test from "node:test";
import { createCombatPlayOwner, destroyCombatPlayOwner } from "../src/gameplay/combat-play-owner.ts";
import { createCoreRuntimeComponentFactories } from "../src/gameplay/core-runtime-component-factories.ts";
import { materializeTemplateComponents } from "../src/project/template-component-materializer.ts";
test("AX-PLY-009/010 own multi-entity weapon, damage, signal and HUD projection", () => {
    const factories = createCoreRuntimeComponentFactories(),
    player = materializeTemplateComponents("a".repeat(32), Object.freeze(["combat.damageable", "combat.weapon"]), factories), enemy
    = materializeTemplateComponents("b".repeat(32), Object.freeze(["combat.damageable"]), factories), owner = createCombatPlayOwner(Object.freeze([
        Object.freeze({ entityId: "a".repeat(32), components: player.components }),
        Object.freeze({ entityId: "b".repeat(32), components: enemy.components })
    ]));
    const receipt = owner.hit("a".repeat(32), "b".repeat(32), 4);
    assert.equal(receipt.result.accepted, true);
    assert.equal(receipt.health, 90);
    assert.equal(receipt.healthRatio, .9);
    assert.equal(receipt.result.signals[0]!.typeId, "combat.target-damaged");
    destroyCombatPlayOwner(owner);
    assert.equal(owner.closed, true);
    assert.throws(() => owner.hit("a".repeat(32), null, 1), /closed/u);
});
