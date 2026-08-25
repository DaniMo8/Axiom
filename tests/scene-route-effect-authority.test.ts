import assert from "node:assert/strict";
import test from "node:test";
import { createSceneRouteEffectAuthority } from "../src/app/scene-route-effect-authority.ts";
import type { SceneRouteEffect } from "../src/gameplay/scene-route-effect-lane.ts";
test("AX-APP-254 delegates route ownership without hidden state", () => {
    let current: SceneRouteEffect | null = null;
    const read = Object.freeze(() => current);
    const apply = Object.freeze((next: SceneRouteEffect | null) => { current = next; });
    const authority = createSceneRouteEffectAuthority(read, apply);
    const route = Object.freeze({
        sceneId: "00000001-0000-4000-8000-000000000000",
        outcome: "game.success",
        objectiveId: "b".repeat(32)
    });
    authority.apply(route);
    assert.deepEqual(authority.read(), route);
    authority.apply(null);
    assert.equal(authority.read(), null);
});
