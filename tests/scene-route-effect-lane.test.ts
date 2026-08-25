import assert from "node:assert/strict";
import test from "node:test";
import { prepareSceneRouteEffectLane, type SceneRouteEffect } from "../src/gameplay/scene-route-effect-lane.ts";
const route = Object.freeze({
    sceneId: "00000001-0000-4000-8000-000000000000",
    outcome: "game.win",
    objectiveId: "a".repeat(32)
});
test("AX-EVT-033 commits and restores Scene route token", () => {
    let current: SceneRouteEffect | null = null;
    const authority = Object.freeze({
        read: () => current,
        apply: (next: SceneRouteEffect | null) => { current = next; }
    });
    const command = Object.freeze({
        lane: "scene" as const,
        typeId: "scene.route",
        payload: route
    });
    const candidate = prepareSceneRouteEffectLane(authority, Object.freeze([command]));
    candidate.commit();
    assert.deepEqual(current, route);
    candidate.rollback();
    assert.equal(current, null);
    assert.throws(() => candidate.commit(), /closed/u);
});
test("AX-EVT-033 rejects malformed and mutable route commands", () => {
    const authority = Object.freeze({ read: () => null, apply: () => undefined });
    assert.throws(() => prepareSceneRouteEffectLane(authority, [Object.freeze({
            lane: "scene" as const,
            typeId: "scene.route",
            payload: route
        })]), /input/u);
    assert.throws(() => prepareSceneRouteEffectLane(authority, Object.freeze([
        Object.freeze({
            lane: "scene" as const,
            typeId: "scene.route",
            payload: Object.freeze({ ...route, sceneId: "invalid" })
        })
    ])), /command/u);
});
test("AX-EVT-033 restores prior route after a partial authority failure", () => {
    const prior = Object.freeze({ ...route, outcome: "scene.active" });
    let current: SceneRouteEffect | null = prior;
    const authority = Object.freeze({
        read: () => current,
        apply: (next: SceneRouteEffect | null) => {
            current = next;
            if (next?.outcome === "game.win")
                throw new Error("publication failed");
        }
    });
    const candidate = prepareSceneRouteEffectLane(authority, Object.freeze([
        Object.freeze({ lane: "scene" as const, typeId: "scene.route", payload: route })
    ]));
    assert.throws(() => candidate.commit(), /publication/u);
    candidate.rollback();
    assert.deepEqual(current, prior);
});
