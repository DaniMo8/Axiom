import assert from "node:assert/strict";
import test from "node:test";
import { createSceneTransitionPlayOwner, destroySceneTransitionPlayOwner } from "../src/gameplay/scene-transition-play-owner.ts";
test("AX-PLY-013/014 validate and candidate-publish a changed active scene", async () => {
    const first = "019b86c7-4100-7000-8000-000000000001", second = "019b86c7-4100-7000-8000-000000000002";
    let world = first, renderer = first;
    const owner = createSceneTransitionPlayOwner(Object.freeze([first, second]), first, Object.freeze({
        prepareWorld: Object.freeze(async (id: string) => id), prepareRenderer: Object.freeze(async (id: string) => id),
        publishWorld: Object.freeze((id: string) => { world = id; }), publishRenderer: Object.freeze((id: string) => { renderer = id; }),
        rollbackWorld: Object.freeze(() => { world = first; })
    })), receipt = await owner.transition(second);
    assert.deepEqual(receipt, Object.freeze({ priorSceneId: first, activeSceneId: second }));
    assert.equal(world, second);
    assert.equal(renderer, second);
    assert.equal(owner.activeSceneId, second);
    destroySceneTransitionPlayOwner(owner);
    assert.equal(owner.closed, true);
});
