import test from "node:test";
import assert from "node:assert/strict";
import { applySceneStreamingPlan, createSceneStreamingRuntime, destroySceneStreamingRuntime } from "../src/app/scene-streaming-runtime.ts";
const id = (value: number): string => `01890f${value.toString(16).padStart(2, "0")}-7b2c-7cc8-98c4-dc0c0c07398f`;
const plan = (assets: readonly string[]) => Object.freeze({ sceneIds: Object.freeze([id(1)]),
    assetEntryIds: Object.freeze(assets), unresolved: Object.freeze([]) });
test("AX-STR-001..003 acquire-before-publish, release stale assets and tear down", async () => {
    const released: string[] = [], owner = createSceneStreamingRuntime(async (entryId) => Object.freeze({ byteLength: 10,
        release: () => { released.push(entryId); } }));
    assert.deepEqual(await applySceneStreamingPlan(owner, plan(Object.freeze([id(2), id(3)]))), {
        generation: 1, acquired: [id(2), id(3)], released: [], retainedBytes: 20
    });
    assert.deepEqual((await applySceneStreamingPlan(owner, plan(Object.freeze([id(3)])))).released, [id(2)]);
    destroySceneStreamingRuntime(owner);
    assert.deepEqual(released, [id(2), id(3)]);
});
test("AX-STR-002 rolls back partial acquisition on loader failure", async () => {
    const released: string[] = [], owner = createSceneStreamingRuntime(async (entryId) => {
        if (entryId === id(3))
            throw new Error("load failed");
        return Object.freeze({ byteLength: 10, release: () => { released.push(entryId); } });
    });
    await assert.rejects(applySceneStreamingPlan(owner, plan(Object.freeze([id(2), id(3)]))), /load failed/u);
    assert.deepEqual([owner.assetCount, owner.generation, released], [0, 0, [id(2)]]);
    destroySceneStreamingRuntime(owner);
});
