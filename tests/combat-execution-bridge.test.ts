import assert from "node:assert/strict";
import test from "node:test";
import { createGameDataSchema, destroyGameDataSchema } from "../src/game-data/game-data-schema.ts";
import { allocateGameDataOwner,
createGameDataStore, destroyGameDataStore, readGameDataNumericByKey, resolveGameDataNumericKey } from "../src/game-data/game-data-store.ts";
import { compileAuthoredEventProgram, destroyAuthoredEventProgram } from "../src/gameplay/authored-event-program.ts";
import { executeCombatHitEffects } from "../src/gameplay/combat-execution-bridge.ts";
import { composeCombatHitEffects } from "../src/gameplay/combat-hit-effects.ts";
const healthId = "10000000000000000000000000000001", maximumId = "10000000000000000000000000000002", attacker = "20000000000000000000000000000001",
targetId = "20000000000000000000000000000002", damagedNode = "30000000000000000000000000000001", defeatedNode = "30000000000000000000000000000002";
function fixture() {
    const schema = createGameDataSchema(Object.freeze([
        Object.freeze({ id: healthId, kind: "f64" as const, scope: "entity" as const, minimum: 0, maximum: 100,
            defaultValue: 100, rounding: "truncate" as const }),
        Object.freeze({ id: maximumId, kind: "f64" as const, scope: "entity" as const, minimum: 1, maximum: 100,
            defaultValue: 100, rounding: "truncate" as const }),
    ]), Object.freeze([]), Object.freeze([])), store
    = createGameDataStore(schema, 1, 0, 0, 4, 4), owner = allocateGameDataOwner(store, targetId), program = compileAuthoredEventProgram(Object.freeze([
        Object.freeze({ id: damagedNode, typeId: "combat.target-damaged", targetEntityId: null,
            nextIds: Object.freeze([defeatedNode]) }),
        Object.freeze({ id: defeatedNode, typeId: "combat.target-defeated", targetEntityId: null, nextIds: Object.freeze([]) }),
    ]));
    return { schema, store, owner, program };
}
function combat(health: number, damage: number) {
    return composeCombatHitEffects(Object.freeze({ id: "40000000000000000000000000000001", attackerEntityId: attacker,
        targetEntityId:
        targetId, distance: 1 }), Object.freeze({ damage, damageType: "test.damage", attackerTeam: null }), Object.freeze({ entityId: targetId, health,
        maximumHealth: 100, invulnerable: false, team: null }), Object.freeze({ maximumRange: 10, allowFriendlyFire: true, damageMultiplier: 1 }));
}
function close(value: ReturnType<typeof fixture>): void {
    destroyAuthoredEventProgram(value.program);
    destroyGameDataStore(value.store);
    destroyGameDataSchema(value.schema);
}
test("AX-CBT-002 commits health, routes damage event and publishes HUD values", () => {
    const value = fixture(), receipt = executeCombatHitEffects(value.store, value
        .owner, healthId, maximumId, value.program, Object.freeze({ damagedNodeId: damagedNode, defeatedNodeId: defeatedNode }), combat(100, 25), 1, 7);
    assert.equal(readGameDataNumericByKey(value.store, value.owner, resolveGameDataNumericKey(value.store, healthId)), 75);
    assert.deepEqual(receipt.hud, { entityId: targetId, health: 75, maximumHealth: 100, healthRatio: .75, defeated: false });
    assert.equal(receipt.events[0]!.typeId, "combat.target-damaged");
    assert.equal(receipt.events[0]!.sequence, 7);
    assert.ok(Object.isFrozen(receipt) && Object.isFrozen(receipt.events) && Object.isFrozen(receipt.hud));
    close(value);
});
test("AX-CBT-002 routes damage and defeat signals in canonical sequence", () => {
    const value = fixture(), routes = Object.freeze({ damagedNodeId: damagedNode, defeatedNodeId: defeatedNode });
    executeCombatHitEffects(value.store, value.owner, healthId, maximumId, value.program, routes, combat(100, 90), 1, 1);
    const receipt = executeCombatHitEffects(value.store, value.owner, healthId, maximumId, value.program, routes, combat(10, 25), 2, 9);
    assert.deepEqual(receipt.events.map(event => [event.typeId, event.sequence]), [["combat.target-damaged", 9], ["combat.target-defeated", 10]]);
    assert.equal(receipt.hud.defeated, true);
    assert.equal(receipt.hud.healthRatio, 0);
    close(value);
});
test("AX-CBT-002 rejects missing routes and rejected effects before data mutation", () => {
    const value = fixture(),
    defeat = combat(100, 200), before = readGameDataNumericByKey(value.store, value.owner, resolveGameDataNumericKey(value.store, healthId));
    assert.throws(() => executeCombatHitEffects(value.store,
    value.owner, healthId, maximumId, value.program, Object.freeze({ damagedNodeId: damagedNode, defeatedNodeId: null }), defeat, 1, 1), /route/u);
    const miss = composeCombatHitEffects(Object.freeze({ id: "40000000000000000000000000000001", attackerEntityId: attacker,
        targetEntityId: null, distance: 1 }), Object.freeze({ damage:
        1, damageType: "test.damage", attackerTeam: null }), null, Object.freeze({ maximumRange: 10, allowFriendlyFire: true, damageMultiplier: 1 }));
    assert.throws(() => executeCombatHitEffects(value.store, value
        .owner, healthId, maximumId, value.program, Object.freeze({ damagedNodeId: damagedNode, defeatedNodeId: defeatedNode }), miss, 1, 1), RangeError);
    assert.equal(readGameDataNumericByKey(value.store, value.owner, resolveGameDataNumericKey(value.store, healthId)), before);
    close(value);
});
