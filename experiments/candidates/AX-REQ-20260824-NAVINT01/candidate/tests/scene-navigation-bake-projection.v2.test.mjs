import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createSceneNavigationBakeProjectionAuthority } from "../src/scene/scene-navigation-bake-projection.v2.ts";

const frozen = Object.freeze;
const digest = value => createHash("sha256").update(value).digest("hex");
const id = suffix => `0198e999-5c00-7000-8000-${suffix.toString(16).padStart(12, "0")}`;
const point = (x, y, z) => frozen({ x, y, z });
const box = x => frozen({ min: point(x, 0, 0), max: point(x + 1, 1, 1) });
const input = (sceneRevision = 1) => frozen({ sceneId: id(1), sceneRevision, geometryHash: "a".repeat(64),
    physicsHash: "b".repeat(64), agentProfile: frozen({ id: id(2), hash: "c".repeat(64), radius: .4,
        height: 1.8, maxSlopeDegrees: 45, maxStepHeight: .3, abilities: frozen(["walk"]) }), areaCosts: null,
    intents: frozen([frozen({ id: id(3), kind: "surface", enabled: true, bounds: box(0), inclusion: "include" })]) });

test("attempt 0003 recomputes the plan before current, stale, or unbaked projection", async () => {
    const authority = createSceneNavigationBakeProjectionAuthority(digest), projection = await authority.project(input());
    assert.equal((await authority.assess(projection.productKey, input())).status, "current");
    assert.equal((await authority.assess(projection.productKey, input(2))).status, "stale");
    assert.equal((await authority.assess(null, input())).status, "unbaked");
});

test("a shape-valid frozen forged plan and arbitrary valid key cannot become current", async () => {
    const authority = createSceneNavigationBakeProjectionAuthority(digest), arbitraryKey = "f".repeat(64);
    const forgedPlan = frozen({ format: "AXNAVBAKEPLAN1", plannerVersion: 1, sceneId: id(1), sceneRevision: 1,
        geometryHash: "a".repeat(64), physicsHash: "b".repeat(64), agentProfile: frozen({ id: id(2), hash: "c".repeat(64),
            radius: .4, height: 1.8, maxSlopeDegrees: 45, maxStepHeight: .3, abilities: frozen(["walk"]) }), areaCosts: null,
        intents: frozen([]), intentCount: 0, productKey: arbitraryKey });
    await assert.rejects(authority.assess(arbitraryKey, forgedPlan), /unknown field/u);
    const real = await authority.assess(arbitraryKey, input());
    assert.equal(real.status, "stale");
    assert.notEqual(real.plannedProductKey, arbitraryKey);
});

test("UI and agent callers share recomputed byte-identical projections without plan registration", async () => {
    const authority = createSceneNavigationBakeProjectionAuthority(digest);
    const ui = await authority.project(input()), agent = await authority.project(input());
    assert.equal(JSON.stringify(ui), JSON.stringify(agent));
    assert.deepEqual(Object.keys(authority), ["project", "assess"]);
    assert.ok(Object.isFrozen(authority) && Object.isFrozen(ui));
});
