import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createSceneNavigationBakePlannerV2 } from "../src/scene/scene-navigation-bake-plan.v2.ts";
const frozen = Object.freeze, digest = value => createHash("sha256").update(value).digest("hex");
const id = suffix => `0198e999-5c00-7000-8000-${suffix.toString(16).padStart(12, "0")}`;
const point = (x, y, z) => frozen({ x, y, z }), box = x => frozen({ min: point(x, 0, 0), max: point(x + 1, 1, 1) });
const input = () => frozen({ sceneId: id(1), sceneRevision: 1, geometryHash: "a".repeat(64), physicsHash: "b".repeat(64),
    agentProfile: frozen({ id: id(2), hash: "c".repeat(64), radius: .4, height: 1.8, maxSlopeDegrees: 45,
        maxStepHeight: .3, abilities: frozen(["a-a", "a.a", "a0"]) }), areaCosts: frozen({ id: id(3), revision: 1,
        hash: "d".repeat(64), costs: frozen([frozen({ areaKey: "a.a", cost: 2 }), frozen({ areaKey: "a-a", cost: 1 })]) }),
    intents: frozen([frozen({ id: id(4), kind: "surface", enabled: true, bounds: box(0), inclusion: "include" })]) });
function accessorArray(value) { let calls = 0; const array = []; Object.defineProperty(array, "0", { enumerable: true,
    configurable: false, get: () => { calls++; return value; } }); Object.defineProperty(array, "length", { writable: false });
    return { array: Object.freeze(array), calls: () => calls }; }

test("attempt 0004 rejects every hostile array accessor without invoking it", async () => {
    const planner = createSceneNavigationBakePlannerV2(digest), base = input();
    for (const target of ["intents", "abilities", "costs"]) {
        const hostile = accessorArray(target === "intents" ? base.intents[0] : target === "abilities" ? "walk" : base.areaCosts.costs[0]);
        const changed = target === "intents" ? frozen({ ...base, intents: hostile.array }) : target === "abilities"
            ? frozen({ ...base, agentProfile: frozen({ ...base.agentProfile, abilities: hostile.array }) })
            : frozen({ ...base, areaCosts: frozen({ ...base.areaCosts, costs: hostile.array }) });
        await assert.rejects(planner.plan(changed), /data propert|canonical indices/u); assert.equal(hostile.calls(), 0);
    }
});

test("attempt 0004 rejects extra keys and symbols and row accessors without invoking getters", async () => {
    const planner = createSceneNavigationBakePlannerV2(digest), base = input(), extra = [...base.intents];
    await assert.rejects(planner.plan(frozen({ ...base, extraAuthority: "forged" })), /exact fields/u);
    Object.defineProperty(extra, "extra", { value: 1, enumerable: true }); Object.freeze(extra);
    await assert.rejects(planner.plan(frozen({ ...base, intents: extra })), /exact dense/u);
    const symbolic = [...base.agentProfile.abilities]; Object.defineProperty(symbolic, Symbol("hidden"), { value: 1 }); Object.freeze(symbolic);
    await assert.rejects(planner.plan(frozen({ ...base, agentProfile: frozen({ ...base.agentProfile, abilities: symbolic }) })), /exact dense/u);
    let calls = 0; const row = { areaKey: "road" }; Object.defineProperty(row, "cost", { enumerable: true,
        get: () => { calls++; return 1; } }); Object.freeze(row);
    await assert.rejects(planner.plan(frozen({ ...base, areaCosts: frozen({ ...base.areaCosts, costs: frozen([row]) }) })), /data propert/u);
    assert.equal(calls, 0);
});

test("attempt 0004 uses explicit code-unit ordering for canonical keys", async () => {
    const planner = createSceneNavigationBakePlannerV2(digest), base = input(), reversed = frozen({ ...base,
        agentProfile: frozen({ ...base.agentProfile, abilities: frozen([...base.agentProfile.abilities].reverse()) }),
        areaCosts: frozen({ ...base.areaCosts, costs: frozen([...base.areaCosts.costs].reverse()) }) }),
        first = await planner.plan(base), second = await planner.plan(reversed);
    assert.equal(first.productKey, second.productKey); assert.deepEqual(first.agentProfile.abilities, ["a-a", "a.a", "a0"]);
    assert.deepEqual(first.areaCosts.costs.map(value => value.areaKey), ["a-a", "a.a"]);
});
