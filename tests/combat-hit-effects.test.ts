import assert from "node:assert/strict";
import test from "node:test";
import { composeCombatHitEffects } from "../src/gameplay/combat-hit-effects.ts";
const attacker = "10000000000000000000000000000001", targetId = "10000000000000000000000000000002", query = Object
    .freeze({ id: "20000000000000000000000000000001", attackerEntityId: attacker, targetEntityId: targetId, distance: 12 }), request = Object.freeze({
    damage: 25, damageType: "ballistic.standard", attackerTeam: "player"
}), target = Object.freeze({ entityId: targetId, health: 100, maximumHealth:
100, invulnerable: false, team: "enemy" }), policy = Object.freeze({ maximumRange: 100, allowFriendlyFire: false, damageMultiplier: 1 });
test("AX-CBT-001 composes generic damage and damaged objective signal", () => {
    const result = composeCombatHitEffects(query, request, target, policy);
    assert.equal(result.accepted, true);
    assert.deepEqual(result.damageEffect, { typeId: "combat.apply-damage", queryId: query.id, attackerEntityId: attacker,
        targetEntityId: targetId, damageType: "ballistic.standard", priorHealth: 100, appliedDamage: 25, remainingHealth: 75 });
    assert.deepEqual(result.signals.map(value => value.typeId), ["combat.target-damaged"]);
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.damageEffect) && Object.isFrozen(result.signals));
});
test("AX-CBT-001 clamps overkill and emits defeat only on positive-to-zero crossing", () => {
    const weak = Object.freeze({ ...target, health: 10 });
    const result = composeCombatHitEffects(query, request, weak, policy);
    assert.equal(result.damageEffect!.appliedDamage, 10);
    assert.equal(result.damageEffect!.remainingHealth, 0);
    assert.deepEqual(result.signals.map(value => value.typeId), ["combat.target-damaged", "combat.target-defeated"]);
});
test("AX-CBT-001 contains expected combat rejection without effects", () => {
    const cases = [
        [Object.freeze({ ...query, targetEntityId: null }), request, null, policy, "miss"],
        [Object.freeze({ ...query, distance: 101 }), request, target, policy, "out-of-range"],
        [query, request, null, policy, "unknown-target"],
        [query, request, Object.freeze({ ...target, invulnerable: true }), policy, "invulnerable"],
        [query, request, Object.freeze({ ...target, team: "player" }), policy, "friendly-fire"],
        [query, request, target, Object.freeze({ ...policy, damageMultiplier: 0 }), "zero-effective-damage"],
    ] as const;
    for (const [candidateQuery, candidateRequest, candidateTarget, candidatePolicy, diagnostic] of cases) {
        const result = composeCombatHitEffects(candidateQuery, candidateRequest, candidateTarget, candidatePolicy);
        assert.deepEqual(result, { accepted: false, diagnostic, damageEffect: null, signals: [] });
    }
});
test("AX-CBT-001 is deterministic, independently owned and non-mutating", () => {
    const before = JSON.stringify([query, request, target,
        policy]), first = composeCombatHitEffects(query, request, target, policy), second = composeCombatHitEffects(query, request, target, policy);
    assert.deepEqual(first, second);
    assert.notEqual(first, second);
    assert.equal(JSON.stringify([query, request, target, policy]), before);
});
test("AX-CBT-001 rejects malformed ownership, identities and numeric bounds", () => {
    assert.throws(() => composeCombatHitEffects(structuredClone(query), request, target, policy), TypeError);
    assert.throws(() => composeCombatHitEffects(Object.freeze({ ...query, id: "bad" }), request, target, policy), RangeError);
    assert.throws(() => composeCombatHitEffects(query, Object.freeze({ ...request, damage: 0 }), target, policy), RangeError);
    assert.throws(() => composeCombatHitEffects(query, request, Object.freeze({ ...target, health: 101 }), policy), RangeError);
    assert.throws(() => composeCombatHitEffects(query, request, target, Object.freeze({ ...policy, damageMultiplier: Infinity })), RangeError);
});
