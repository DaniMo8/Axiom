import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createSceneNavigationBakePlanner } from "../src/scene/scene-navigation-bake-plan.ts";
import { assessSceneNavigationProductFreshness,
    projectSceneNavigationBakePlan } from "../src/scene/scene-navigation-bake-projection.ts";

const frozen = Object.freeze;
const digest = value => createHash("sha256").update(value).digest("hex");
const id = suffix => `0198e999-5c00-7000-8000-${suffix.toString(16).padStart(12, "0")}`;
const point = (x, y, z) => frozen({ x, y, z });
const box = x => frozen({ min: point(x, 0, 0), max: point(x + 1, 1, 1) });
const input = (sceneRevision = 1) => frozen({ sceneId: id(1), sceneRevision, geometryHash: "a".repeat(64),
    physicsHash: "b".repeat(64), agentProfile: frozen({ id: id(2), hash: "c".repeat(64), radius: .4,
        height: 1.8, maxSlopeDegrees: 45, maxStepHeight: .3, abilities: frozen(["walk"]) }), areaCosts: null,
    intents: frozen([frozen({ id: id(3), kind: "surface", enabled: true, bounds: box(0), inclusion: "include" })]) });

test("candidate marks an exact key current and every revised plan stale", async () => {
    const planner = createSceneNavigationBakePlanner(digest), current = await planner.plan(input()), revised = await planner.plan(input(2));
    assert.deepEqual(assessSceneNavigationProductFreshness(current.productKey, current), frozen({ format: "AXNAVFRESH1",
        status: "current", activeProductKey: current.productKey, plannedProductKey: current.productKey, reason: "product-key-match" }));
    const stale = assessSceneNavigationProductFreshness(current.productKey, revised);
    assert.equal(stale.status, "stale");
    assert.equal(stale.reason, "product-key-mismatch");
    assert.equal(assessSceneNavigationProductFreshness(null, revised).status, "unbaked");
    assert.throws(() => assessSceneNavigationProductFreshness("not-a-key", revised), /invalid/u);
});

test("candidate UI and agent adapters receive byte-identical shared projections", async () => {
    const plan = await createSceneNavigationBakePlanner(digest).plan(input());
    const uiAdapter = value => projectSceneNavigationBakePlan(value);
    const agentAdapter = value => projectSceneNavigationBakePlan(value);
    const ui = uiAdapter(plan), agent = agentAdapter(plan);
    assert.deepEqual(ui, agent);
    assert.equal(JSON.stringify(ui), JSON.stringify(agent));
    assert.ok(Object.isFrozen(ui));
    assert.deepEqual(Object.keys(ui), ["format", "sceneId", "sceneRevision", "agentProfileId", "areaCostTableId", "intentCount", "productKey"]);
});

test("candidate projection rejects mutable or forged plans", () => {
    assert.throws(() => projectSceneNavigationBakePlan({ format: "AXNAVBAKEPLAN1", plannerVersion: 1 }), /invalid/u);
    assert.throws(() => projectSceneNavigationBakePlan(frozen({ format: "AXNAVBAKEPLAN1", plannerVersion: 1,
        sceneId: id(1), sceneRevision: 1, agentProfile: frozen({ id: id(2) }), intentCount: 0, productKey: "x".repeat(64) })), /invalid/u);
});
