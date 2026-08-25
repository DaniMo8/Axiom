import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createSceneNavigationBakePlanner } from "../src/scene/scene-navigation-bake-plan.ts";

const digest = value => createHash("sha256").update(value).digest("hex");
const frozen = value => Object.freeze(value);
const id = n => `0198e999-5c00-7${String(n).padStart(3, "0")}-8000-00000000000${n}`;
const point = (x, y, z) => frozen({ x, y, z });
const box = (x = 0) => frozen({ min: point(x, 0, 0), max: point(x + 4, 2, 4) });
const profile = () => frozen({ id: id(2), hash: "a".repeat(64), radius: 0.4, height: 1.8, maxSlopeDegrees: 45,
    maxStepHeight: 0.3, abilities: frozen(["jump", "walk"]) });
const costs = () => frozen({ id: id(3), revision: 7, hash: "b".repeat(64), costs: frozen([
    frozen({ areaKey: "mud", cost: 3 }), frozen({ areaKey: "road", cost: 1 })]) });
const intents = () => frozen([
    frozen({ id: id(7), kind: "link", enabled: true, start: point(0, 0, 0), end: point(2, 1, 0), direction: "one-way", areaKey: "road", traversalCost: 3 }),
    frozen({ id: id(4), kind: "bounds", enabled: true, bounds: box() }),
    frozen({ id: id(5), kind: "modifier", enabled: true, bounds: box(1), areaKey: "mud" }),
    frozen({ id: id(6), kind: "obstacle", enabled: false, bounds: box(2), blocking: true })]);
const input = () => frozen({ sceneId: id(1), sceneRevision: 9, geometryHash: "c".repeat(64), physicsHash: "d".repeat(64),
    agentProfile: profile(), areaCosts: costs(), intents: intents() });

test("candidate canonicalizes Scene intent and owns a complete frozen bake key", async () => {
    const result = await createSceneNavigationBakePlanner(digest).plan(input());
    assert.equal(result.format, "AXNAVBAKEPLAN1");
    assert.deepEqual(result.intents.map(value => value.id), [...result.intents.map(value => value.id)].sort());
    assert.equal(result.intentCount, 4);
    assert.match(result.productKey, /^[a-f0-9]{64}$/u);
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.intents) && Object.isFrozen(result.agentProfile.abilities));
});

test("candidate is order-independent and every cross-owner fence changes the product key", async () => {
    const planner = createSceneNavigationBakePlanner(digest), base = input();
    const reversed = frozen({ ...base, intents: frozen([...base.intents].reverse()),
        agentProfile: frozen({ ...base.agentProfile, abilities: frozen([...base.agentProfile.abilities].reverse()) }),
        areaCosts: frozen({ ...base.areaCosts, costs: frozen([...base.areaCosts.costs].reverse()) }) });
    assert.equal((await planner.plan(base)).productKey, (await planner.plan(reversed)).productKey);
    for (const changed of [
        frozen({ ...base, sceneRevision: 10 }), frozen({ ...base, geometryHash: "e".repeat(64) }), frozen({ ...base, physicsHash: "e".repeat(64) }),
        frozen({ ...base, agentProfile: frozen({ ...base.agentProfile, hash: "e".repeat(64) }) }),
        frozen({ ...base, areaCosts: frozen({ ...base.areaCosts, revision: 8 }) })])
        assert.notEqual((await planner.plan(base)).productKey, (await planner.plan(changed)).productKey);
});

test("candidate rejects hostile, duplicate, kind-incoherent and invalid geometric authority", async () => {
    const planner = createSceneNavigationBakePlanner(digest), base = input();
    await assert.rejects(planner.plan({ ...base }), /frozen plain record/u);
    await assert.rejects(planner.plan(frozen({ ...base, intents: frozen([base.intents[0], base.intents[0]]) })), /unique/u);
    await assert.rejects(planner.plan(frozen({ ...base, intents: frozen([frozen({ ...base.intents[0], bounds: box() })]) })), /invalid for link/u);
    await assert.rejects(planner.plan(frozen({ ...base, intents: frozen([frozen({ id: id(8), kind: "bounds", enabled: true,
        bounds: frozen({ min: point(1, 0, 0), max: point(1, 2, 3) }) })]) })), /positive volume/u);
});

test("digest failure produces no partial result and the planner has no mutation authority", async () => {
    let calls = 0;
    const planner = createSceneNavigationBakePlanner(() => { calls += 1; throw new Error("digest unavailable"); }), base = input();
    await assert.rejects(planner.plan(base), /digest unavailable/u);
    assert.equal(calls, 1);
    assert.equal(JSON.stringify(base), JSON.stringify(input()));
    assert.deepEqual(Object.keys(planner), ["plan"]);
});
